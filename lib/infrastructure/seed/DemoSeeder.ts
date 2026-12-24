import crypto from "crypto";
import type { IUserRepository } from "../../application/ports/repositories/IUserRepository";
import type { ITestRepository } from "../../application/ports/repositories/ITestRepository";
import type { IQuestionRepository } from "../../application/ports/repositories/IQuestionRepository";
import type { IAttemptRepository } from "../../application/ports/repositories/IAttemptRepository";
import type { IErrorLogRepository } from "../../application/ports/repositories/IErrorLogRepository";
import type { PasswordHasher } from "../../application/ports/PasswordHasher";
import { ProdSampleImporter } from "./ProdSampleImporter";
import { FullLengthScoringStrategy } from "../../domain/scoring/FullLengthScoringStrategy";
import { SectionalScoringStrategy } from "../../domain/scoring/SectionalScoringStrategy";
import type { ScoringStrategy } from "../../domain/scoring/ScoringStrategy";
import { Attempt } from "../../domain/attempt/Attempt";
import { AnswerRecord } from "../../domain/attempt/AnswerRecord";
import { MultipleChoiceQuestion } from "../../domain/question/MultipleChoiceQuestion";
import { StudentProducedResponseQuestion } from "../../domain/question/StudentProducedResponseQuestion";
import type { Question } from "../../domain/question/Question";
import { Admin, Student, Email } from "../../domain/user";
import { ErrorLogEntry } from "../../domain/errorlog/ErrorLogEntry";
import type { MistakeReason } from "../../domain/errorlog/MistakeReason";
import type { Test } from "../../domain/test/Test";

export const DEMO_ADMIN = {
    name: "Demo Admin",
    email: "admin@ronansat.com",
    password: "AdminPassword123!",
    role: "admin" as const,
};

export const DEMO_STUDENT = {
    name: "Demo Student",
    email: "student@ronansat.com",
    password: "StudentPassword123!",
    role: "student" as const,
};

export interface DemoSeederDeps {
    userRepository: IUserRepository;
    testRepository: ITestRepository;
    questionRepository: IQuestionRepository;
    attemptRepository: IAttemptRepository;
    errorLogRepository: IErrorLogRepository;
    passwordHasher: PasswordHasher;
}

export interface DemoSeedSummary {
    users: number;
    tests: number;
    questions: number;
    attempts: number;
    errorLogs: number;
}

/**
 * Seeds the demo dataset (admin + student, the 2 production sample tests,
 * 8 past attempts spread over ~6 weeks, and tagged error-log entries)
 * through the repository ports — persistence-agnostic (Supabase now).
 *
 * Re-running is *relatively* idempotent: before seeding it deletes the demo
 * users (and their attempts/error logs) found by email, plus any sample
 * tests found by title (and their questions via the question repository).
 * Anything the ports cannot reach (e.g. orphan rows in join tables owned by
 * other aggregates) may be left behind — acceptable at demo-seed level.
 * No vocab data is seeded.
 */
export class DemoSeeder {
    private readonly fullLengthStrategy = new FullLengthScoringStrategy();
    private readonly sectionalStrategy = new SectionalScoringStrategy();

    public constructor(private readonly deps: DemoSeederDeps) {}

    public async seed(): Promise<DemoSeedSummary> {
        const { userRepository, testRepository, questionRepository, attemptRepository, errorLogRepository, passwordHasher } =
            this.deps;

        const importer = new ProdSampleImporter(testRepository, questionRepository);
        const sampleTitles = importer.loadRawData().map((t) => t.title);

        // --- Clean slate for demo-owned data (idempotency) ---
        console.log("[DemoSeeder] Cleaning previous demo data (users by email, sample tests by title)...");
        await this.cleanPreviousDemoData(sampleTitles);

        // 1. Create Admin and Student accounts
        console.log("[DemoSeeder] Creating admin & student accounts...");
        const [adminPasswordHash, studentPasswordHash] = await Promise.all([
            passwordHasher.hash(DEMO_ADMIN.password),
            passwordHasher.hash(DEMO_STUDENT.password),
        ]);

        await userRepository.save(
            new Admin({
                id: crypto.randomUUID(),
                email: new Email(DEMO_ADMIN.email),
                name: DEMO_ADMIN.name,
                passwordHash: adminPasswordHash,
            })
        );

        const student = new Student({
            id: crypto.randomUUID(),
            email: new Email(DEMO_STUDENT.email),
            name: DEMO_STUDENT.name,
            passwordHash: studentPasswordHash,
            highestScore: 1540,
            lastTestDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        });
        await userRepository.save(student);

        // 2. Import tests & questions via ProdSampleImporter
        console.log("[DemoSeeder] Importing full test suite with all SPR questions...");
        const summary = await importer.importAll();
        console.log(
            `[DemoSeeder] Imported ${summary.tests.length} tests and ${summary.totalQuestions} questions.`
        );

        const [test1, test2] = summary.tests;
        const test1Questions = await questionRepository.findByTestId(test1.id);
        const test2Questions = await questionRepository.findByTestId(test2.id);

        // 3. Seed 5 Full-Length + 3 Sectional past attempts spread over the last 6 weeks
        // Progression: ~1050 -> 1150 -> 1230 -> 1300 -> 1360
        console.log("[DemoSeeder] Generating 5 full-length (1050->1360) and 3 sectional past attempts...");
        const nowMs = Date.now();
        const DAY = 24 * 60 * 60 * 1000;

        const missedQuestionIds: string[] = [];

        const createAnswers = (
            questions: Question[],
            correctCount: number,
            date: Date
        ): AnswerRecord[] => {
            const total = questions.length;
            const missCount = Math.max(0, total - correctCount);
            const missIndices = new Set<number>();
            if (missCount > 0) {
                const step = total / missCount;
                for (let i = 0; i < missCount; i++) {
                    missIndices.add(Math.floor(i * step));
                }
            }
            return questions.map((q, idx) => {
                const isMissed = missIndices.has(idx);
                if (isMissed) {
                    missedQuestionIds.push(q.id);
                }

                let userAnswer = "";
                if (q instanceof MultipleChoiceQuestion) {
                    if (isMissed) {
                        const wrongChoices = q.choices.filter((c) => !q.isCorrect(c));
                        userAnswer =
                            wrongChoices.length > 0
                                ? wrongChoices[idx % wrongChoices.length]
                                : "Incorrect Answer";
                    } else {
                        userAnswer = q.correctAnswer;
                    }
                } else if (q instanceof StudentProducedResponseQuestion) {
                    if (isMissed) {
                        userAnswer = q.isCorrect("0") ? "999" : "0";
                    } else {
                        userAnswer = q.acceptedAnswers[0] || "1";
                    }
                } else {
                    userAnswer = isMissed ? "Incorrect Answer" : "Correct Answer";
                }

                return new AnswerRecord(q.id, userAnswer, !isMissed, date);
            });
        };

        const bySection = (questions: Question[], keyword: string) =>
            questions.filter(
                (q) =>
                    q.section.toLowerCase().includes(keyword) ||
                    (keyword === "reading" && q.section.toLowerCase().includes("verbal"))
            );

        /**
         * Builds one submitted attempt through the domain (answers + scoring
         * strategy) and persists it via the attempt repository.
         */
        const createAttempt = async (params: {
            test: Test;
            scoringQuestions: Question[];
            answers: AnswerRecord[];
            mode: "full_length" | "sectional";
            sectionalSubject?: string;
            sectionalModule?: number;
            strategy: ScoringStrategy;
            date: Date;
        }): Promise<Attempt> => {
            const domainAttempt = new Attempt({
                id: crypto.randomUUID(),
                userId: student.id,
                testId: params.test.id,
                mode: params.mode,
                sectionalSubject: params.sectionalSubject,
                sectionalModule: params.sectionalModule,
                status: "in_progress",
                answers: params.answers,
                startedAt: params.date,
            });
            domainAttempt.submit(params.strategy, params.scoringQuestions, params.date);
            return attemptRepository.save(domainAttempt);
        };

        const t1RwQs = bySection(test1Questions, "reading");
        const t1MathQs = bySection(test1Questions, "math");
        const t2RwQs = bySection(test2Questions, "reading");
        const t2MathQs = bySection(test2Questions, "math");

        // --- Attempt 1: 42 days ago - Full-Length Test 1 (Score: 1050) ---
        // R&W 29/54 (520) + Math 24/44 (530) = 1050
        const fl1Date = new Date(nowMs - 42 * DAY);
        await createAttempt({
            test: test1,
            scoringQuestions: test1Questions,
            answers: [
                ...createAnswers(t1RwQs, 29, fl1Date),
                ...createAnswers(t1MathQs, 24, fl1Date),
            ],
            mode: "full_length",
            strategy: this.fullLengthStrategy,
            date: fl1Date,
        });

        // --- Attempt 2: 37 days ago - Sectional Test 1 (R&W Module 1, Score: 560) ---
        // R&W Module 1: 16/27 (560)
        const sec1Date = new Date(nowMs - 37 * DAY);
        const t1RwM1 = t1RwQs.filter((q) => q.module === 1);
        await createAttempt({
            test: test1,
            scoringQuestions: t1RwM1,
            answers: createAnswers(t1RwM1, 16, sec1Date),
            mode: "sectional",
            sectionalSubject: "Reading and Writing",
            sectionalModule: 1,
            strategy: this.sectionalStrategy,
            date: sec1Date,
        });

        // --- Attempt 3: 32 days ago - Full-Length Test 2 (Score: 1150) ---
        // R&W 33/54 (570) + Math 28/44 (580) = 1150
        const fl2Date = new Date(nowMs - 32 * DAY);
        await createAttempt({
            test: test2,
            scoringQuestions: test2Questions,
            answers: [
                ...createAnswers(t2RwQs, 33, fl2Date),
                ...createAnswers(t2MathQs, 28, fl2Date),
            ],
            mode: "full_length",
            strategy: this.fullLengthStrategy,
            date: fl2Date,
        });

        // --- Attempt 4: 27 days ago - Sectional Test 1 (Math Module 1, Score: 610) ---
        // Math Module 1: 15/22 (610)
        const sec2Date = new Date(nowMs - 27 * DAY);
        const t1MathM1 = t1MathQs.filter((q) => q.module === 1);
        await createAttempt({
            test: test1,
            scoringQuestions: t1MathM1,
            answers: createAnswers(t1MathM1, 15, sec2Date),
            mode: "sectional",
            sectionalSubject: "Math",
            sectionalModule: 1,
            strategy: this.sectionalStrategy,
            date: sec2Date,
        });

        // --- Attempt 5: 22 days ago - Full-Length Test 1 (Score: 1230) ---
        // R&W 37/54 (610) + Math 31/44 (620) = 1230
        const fl3Date = new Date(nowMs - 22 * DAY);
        await createAttempt({
            test: test1,
            scoringQuestions: test1Questions,
            answers: [
                ...createAnswers(t1RwQs, 37, fl3Date),
                ...createAnswers(t1MathQs, 31, fl3Date),
            ],
            mode: "full_length",
            strategy: this.fullLengthStrategy,
            date: fl3Date,
        });

        // --- Attempt 6: 17 days ago - Sectional Test 2 (Math Module 2, Score: 660) ---
        // Math Module 2: 17/22 (660)
        const sec3Date = new Date(nowMs - 17 * DAY);
        const t2MathM2 = t2MathQs.filter((q) => q.module === 2);
        await createAttempt({
            test: test2,
            scoringQuestions: t2MathM2,
            answers: createAnswers(t2MathM2, 17, sec3Date),
            mode: "sectional",
            sectionalSubject: "Math",
            sectionalModule: 2,
            strategy: this.sectionalStrategy,
            date: sec3Date,
        });

        // --- Attempt 7: 12 days ago - Full-Length Test 2 (Score: 1300) ---
        // R&W 40/54 (640) + Math 34/44 (660) = 1300
        const fl4Date = new Date(nowMs - 12 * DAY);
        await createAttempt({
            test: test2,
            scoringQuestions: test2Questions,
            answers: [
                ...createAnswers(t2RwQs, 40, fl4Date),
                ...createAnswers(t2MathQs, 34, fl4Date),
            ],
            mode: "full_length",
            strategy: this.fullLengthStrategy,
            date: fl4Date,
        });

        // --- Attempt 8: 2 days ago - Full-Length Test 1 (Score: 1360) ---
        // R&W 43/54 (680) + Math 35/44 (680) = 1360
        const fl5Date = new Date(nowMs - 2 * DAY);
        const fl5Attempt = await createAttempt({
            test: test1,
            scoringQuestions: test1Questions,
            answers: [
                ...createAnswers(t1RwQs, 43, fl5Date),
                ...createAnswers(t1MathQs, 35, fl5Date),
            ],
            mode: "full_length",
            strategy: this.fullLengthStrategy,
            date: fl5Date,
        });

        // Update student user stats
        student.recordTestCompletion(test1.id, fl5Attempt.score?.total ?? 1360, fl5Date);
        if (!test2 || !student.testsTaken.includes(test2.id)) {
            student.recordTestCompletion(test2.id, 0, fl5Date);
        }
        await userRepository.save(student);

        // 4. Populate deduplicated error log with tagged reasons and notes
        console.log("[DemoSeeder] Seeding error log entries with realistic student tags & notes...");
        const uniqueMissedIds = Array.from(new Set(missedQuestionIds)).slice(0, 15);
        const reasons: MistakeReason[] = [
            "Careless",
            "Concept gap",
            "Misread question",
            "Time pressure",
            "Guessed",
        ];

        for (let i = 0; i < uniqueMissedIds.length; i++) {
            const qId = uniqueMissedIds[i];
            const reason = reasons[i % reasons.length];
            const isResolved = i % 3 === 0;

            await errorLogRepository.save(
                new ErrorLogEntry({
                    id: crypto.randomUUID(),
                    userId: student.id,
                    questionId: qId,
                    latestAttemptId: fl5Attempt.id,
                    timesMissed: (i % 3) + 1,
                    reason,
                    note: `Need to re-read carefully and watch out for ${reason.toLowerCase()} error on SAT ${
                        reason === "Concept gap" ? "algebra" : "reading"
                    }.`,
                    status: isResolved ? "resolved" : "open",
                    lastAttemptedAt: new Date(nowMs - (i + 1) * DAY),
                    resolvedAt: isResolved ? new Date(nowMs - i * DAY) : undefined,
                })
            );
        }

        console.log("[DemoSeeder] Database seeding completed successfully!");
        return {
            users: 2,
            tests: summary.tests.length,
            questions: summary.totalQuestions,
            attempts: 8,
            errorLogs: uniqueMissedIds.length,
        };
    }

    /**
     * Deletes demo-owned rows reachable through the repository ports:
     * demo student attempts + error logs, demo users by email, then sample
     * tests (matched by title) together with their questions. Deletion order
     * matters for FKs: attempts/error logs before users and tests.
     * Failures on individual rows are logged and skipped so a partially
     * cleanable database still seeds.
     */
    private async cleanPreviousDemoData(sampleTitles: string[]): Promise<void> {
        const { userRepository, testRepository, questionRepository, attemptRepository, errorLogRepository } =
            this.deps;

        for (const email of [DEMO_STUDENT.email, DEMO_ADMIN.email]) {
            const existing = await userRepository.findByEmail(email);
            if (!existing) continue;

            const attempts = await attemptRepository.findByUserId(existing.id);
            for (const attempt of attempts) {
                await attemptRepository.delete(attempt.id).catch((err) => {
                    console.warn(`[DemoSeeder] Could not delete old attempt ${attempt.id}: ${err?.message ?? err}`);
                });
            }

            const errorLogs = await errorLogRepository.findByUserId(existing.id);
            for (const entry of errorLogs) {
                await errorLogRepository.delete(entry.id).catch((err) => {
                    console.warn(`[DemoSeeder] Could not delete old error log ${entry.id}: ${err?.message ?? err}`);
                });
            }

            await userRepository.delete(existing.id).catch((err) => {
                console.warn(`[DemoSeeder] Could not delete old user ${email}: ${err?.message ?? err}`);
            });
        }

        const existingTests = await testRepository.findAll();
        for (const test of existingTests.filter((t) => sampleTitles.includes(t.title))) {
            const questions = await questionRepository.findByTestId(test.id).catch(() => []);
            for (const question of questions) {
                // Orphan link rows owned by other aggregates may remain; the
                // question row itself is removed so re-runs do not pile up.
                await questionRepository.delete(question.id).catch((err) => {
                    console.warn(`[DemoSeeder] Could not delete old question ${question.id}: ${err?.message ?? err}`);
                });
            }
            await testRepository.delete(test.id).catch((err) => {
                console.warn(`[DemoSeeder] Could not delete old test "${test.title}": ${err?.message ?? err}`);
            });
        }
    }
}
