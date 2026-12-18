import { IAttemptRepository, ITestRepository, IQuestionRepository } from "../ports";
import { Attempt } from "../../domain/attempt";
import { Test } from "../../domain/test";
import { Question } from "../../domain/question";
import { NotFoundError, ForbiddenError } from "../../domain/shared";

export interface ResultDetailView {
    attempt: Attempt;
    test: Test;
    questions: Question[];
}

export interface UserResultSummary {
    attempt: Attempt;
    testTitle: string;
}

export interface ResultGroupStat {
    section: string;
    module: number;
    total: number;
    correct: number;
    wrong: number;
    omitted: number;
    accuracy: number;
}

export interface ResultSkillStat {
    domain: string;
    skill: string;
    correct: number;
    wrong: number;
    omitted: number;
    total: number;
    accuracy: number;
}

export interface ResultDifficultyStat {
    difficulty: string;
    correct: number;
    wrong: number;
    omitted: number;
    total: number;
}

export interface ResultInsights {
    groups: ResultGroupStat[];
    skillPerformance: ResultSkillStat[];
    difficultyBreakdown: ResultDifficultyStat[];
}

interface OutcomeCounts {
    correct: number;
    wrong: number;
    omitted: number;
}

/**
 * Service for retrieving test results and detailed review breakdowns.
 */
export class ResultService {
    private static readonly DIFFICULTY_ORDER: Record<string, number> = {
        easy: 0,
        medium: 1,
        hard: 2,
    };

    public constructor(
        private readonly attemptRepo: IAttemptRepository,
        private readonly testRepo: ITestRepository,
        private readonly questionRepo: IQuestionRepository
    ) {}

    public async getResultById(attemptId: string, userId: string, isAdmin = false): Promise<ResultDetailView> {
        const attempt = await this.attemptRepo.findById(attemptId);
        if (!attempt) {
            throw new NotFoundError(`Result/Attempt with id "${attemptId}" not found`);
        }
        if (!isAdmin && attempt.userId !== userId) {
            throw new ForbiddenError("Cannot view another user's result");
        }

        const test = await this.testRepo.findById(attempt.testId);
        if (!test) {
            throw new NotFoundError(`Associated test with id "${attempt.testId}" not found`);
        }

        const questions = await this.questionRepo.findByTestId(attempt.testId);

        return {
            attempt,
            test,
            questions,
        };
    }

    public async getResultInsights(
        attemptId: string,
        userId: string,
        isAdmin = false
    ): Promise<ResultInsights> {
        const detail = await this.getResultById(attemptId, userId, isAdmin);
        const attempt = detail.attempt;
        const scopeQuestions = ResultService.scopeQuestions(attempt, detail.questions);
        const answerByQuestionId = new Map(
            attempt.answers.map((answer) => [answer.questionId, answer])
        );

        const groupMap = new Map<
            string,
            { section: string; module: number; counts: OutcomeCounts }
        >();
        const skillMap = new Map<
            string,
            { domain: string; skill: string; counts: OutcomeCounts }
        >();
        const difficultyMap = new Map<string, { difficulty: string; counts: OutcomeCounts }>();

        for (const question of scopeQuestions) {
            const answer = answerByQuestionId.get(question.id);
            let outcome: keyof OutcomeCounts;
            if (!answer || answer.userAnswer.trim() === "") {
                outcome = "omitted";
            } else if (answer.isCorrect) {
                outcome = "correct";
            } else {
                outcome = "wrong";
            }

            const section = ResultService.normalizeSection(question.section);
            const groupKey = `${section}|${question.module}`;
            let group = groupMap.get(groupKey);
            if (!group) {
                group = {
                    section,
                    module: question.module,
                    counts: { correct: 0, wrong: 0, omitted: 0 },
                };
                groupMap.set(groupKey, group);
            }
            group.counts[outcome]++;

            const domain = question.domain || "General";
            const skill = question.skill || "General";
            const skillKey = `${domain}|${skill}`;
            let skillGroup = skillMap.get(skillKey);
            if (!skillGroup) {
                skillGroup = { domain, skill, counts: { correct: 0, wrong: 0, omitted: 0 } };
                skillMap.set(skillKey, skillGroup);
            }
            skillGroup.counts[outcome]++;

            let difficultyGroup = difficultyMap.get(question.difficulty);
            if (!difficultyGroup) {
                difficultyGroup = {
                    difficulty: question.difficulty,
                    counts: { correct: 0, wrong: 0, omitted: 0 },
                };
                difficultyMap.set(question.difficulty, difficultyGroup);
            }
            difficultyGroup.counts[outcome]++;
        }

        const groups: ResultGroupStat[] = Array.from(groupMap.values())
            .map((group) => {
                const total =
                    group.counts.correct + group.counts.wrong + group.counts.omitted;
                return {
                    section: group.section,
                    module: group.module,
                    total,
                    correct: group.counts.correct,
                    wrong: group.counts.wrong,
                    omitted: group.counts.omitted,
                    accuracy:
                        total > 0 ? Math.round((group.counts.correct / total) * 100) : 0,
                };
            })
            .sort((a, b) => {
                const rankDiff =
                    ResultService.sectionRank(a.section) - ResultService.sectionRank(b.section);
                if (rankDiff !== 0) return rankDiff;
                return a.module - b.module;
            });

        const skillPerformance: ResultSkillStat[] = Array.from(skillMap.values())
            .map((group) => {
                const total =
                    group.counts.correct + group.counts.wrong + group.counts.omitted;
                return {
                    domain: group.domain,
                    skill: group.skill,
                    correct: group.counts.correct,
                    wrong: group.counts.wrong,
                    omitted: group.counts.omitted,
                    total,
                    accuracy:
                        total > 0 ? Math.round((group.counts.correct / total) * 100) : 0,
                };
            })
            .sort(
                (a, b) =>
                    b.total - a.total ||
                    a.domain.localeCompare(b.domain) ||
                    a.skill.localeCompare(b.skill)
            );

        const difficultyBreakdown: ResultDifficultyStat[] = Array.from(
            difficultyMap.values()
        )
            .map((group) => ({
                difficulty: group.difficulty,
                correct: group.counts.correct,
                wrong: group.counts.wrong,
                omitted: group.counts.omitted,
                total: group.counts.correct + group.counts.wrong + group.counts.omitted,
            }))
            .sort(
                (a, b) =>
                    (ResultService.DIFFICULTY_ORDER[a.difficulty] ?? 99) -
                        (ResultService.DIFFICULTY_ORDER[b.difficulty] ?? 99) ||
                    a.difficulty.localeCompare(b.difficulty)
            );

        return {
            groups,
            skillPerformance,
            difficultyBreakdown,
        };
    }

    public async getUserResults(userId: string): Promise<Attempt[]> {
        const attempts = await this.attemptRepo.findByUserId(userId);
        return attempts.filter((a) => a.isSubmitted());
    }

    public async getUserResultSummaries(userId: string): Promise<UserResultSummary[]> {
        const attempts = await this.attemptRepo.findByUserId(userId);
        const submittedAttempts = attempts.filter((a) => a.isSubmitted());

        const testIds = Array.from(new Set(submittedAttempts.map((a) => a.testId)));
        const tests = await Promise.all(testIds.map((id) => this.testRepo.findById(id)));
        const testMap = new Map<string, string>();
        for (let i = 0; i < testIds.length; i++) {
            if (tests[i]) {
                testMap.set(testIds[i], tests[i]!.title);
            }
        }

        return submittedAttempts.map((attempt) => ({
            attempt,
            testTitle: testMap.get(attempt.testId) || "Official SAT Practice Test",
        }));
    }

    private static normalizeSection(section: string): string {
        return section.toLowerCase().includes("math") ? "Math" : "Reading and Writing";
    }

    private static sectionRank(section: string): number {
        return section.toLowerCase().includes("math") ? 1 : 0;
    }

    private static scopeQuestions(attempt: Attempt, questions: Question[]): Question[] {
        if (attempt.mode !== "sectional") {
            return questions;
        }
        const targetSection = ResultService.normalizeSection(attempt.sectionalSubject ?? "");
        return questions.filter(
            (q) =>
                ResultService.normalizeSection(q.section) === targetSection &&
                (attempt.sectionalModule === undefined ||
                    q.module === attempt.sectionalModule)
        );
    }
}
