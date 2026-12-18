import { describe, it, expect, beforeEach } from "vitest";
import {
    InMemoryUserRepository,
    InMemoryTestRepository,
    InMemoryQuestionRepository,
    InMemoryAttemptRepository,
} from "@/lib/infrastructure/persistence/inmemory/InMemoryRepositories";
import { StatisticsService } from "@/lib/application/services/StatisticsService";
import { ResultService } from "@/lib/application/services/ResultService";
import { Attempt } from "@/lib/domain/attempt";
import { Test, Section } from "@/lib/domain/test";
import { MultipleChoiceQuestion } from "@/lib/domain/question/MultipleChoiceQuestion";
import { Student } from "@/lib/domain/user/Student";
import { Email } from "@/lib/domain/user/Email";
import { FullLengthScoringStrategy } from "@/lib/domain/scoring/FullLengthScoringStrategy";
import { SectionalScoringStrategy } from "@/lib/domain/scoring/SectionalScoringStrategy";
import { ForbiddenError } from "@/lib/domain/shared/DomainError";

describe("StatisticsService and ResultService insights (in-memory)", () => {
    let userRepo: InMemoryUserRepository;
    let testRepo: InMemoryTestRepository;
    let questionRepo: InMemoryQuestionRepository;
    let attemptRepo: InMemoryAttemptRepository;
    let statisticsService: StatisticsService;
    let resultService: ResultService;
    let questions: MultipleChoiceQuestion[];

    beforeEach(async () => {
        userRepo = new InMemoryUserRepository();
        testRepo = new InMemoryTestRepository();
        questionRepo = new InMemoryQuestionRepository();
        attemptRepo = new InMemoryAttemptRepository();
        statisticsService = new StatisticsService(
            attemptRepo,
            questionRepo,
            testRepo,
            userRepo
        );
        resultService = new ResultService(attemptRepo, testRepo, questionRepo);

        await userRepo.save(
            new Student({
                id: "student_1",
                email: new Email("student_1@example.com"),
                name: "Student One",
                passwordHash: "hash",
            })
        );

        await testRepo.save(
            new Test({
                id: "t_1",
                title: "Practice Test 1",
                timeLimit: 134,
                difficulty: "medium",
                sections: [
                    new Section({ name: "Reading and Writing", module: 1, questionsCount: 1, timeLimit: 32 }),
                    new Section({ name: "Math", module: 1, questionsCount: 2, timeLimit: 35 }),
                    new Section({ name: "Math", module: 2, questionsCount: 1, timeLimit: 35 }),
                ],
                questionIds: ["q_1", "q_2", "q_3", "q_4"],
            })
        );

        questions = [
            new MultipleChoiceQuestion({
                id: "q_1",
                testId: "t_1",
                section: "Math",
                module: 1,
                questionText: "Easy algebra",
                choices: ["A", "B", "C", "D"],
                correctAnswer: "A",
                explanation: "A",
                difficulty: "easy",
                points: 10,
                domain: "Algebra",
                skill: "Linear equations",
            }),
            new MultipleChoiceQuestion({
                id: "q_2",
                testId: "t_1",
                section: "Math",
                module: 1,
                questionText: "Hard algebra",
                choices: ["A", "B", "C", "D"],
                correctAnswer: "A",
                explanation: "A",
                difficulty: "hard",
                points: 10,
                domain: "Algebra",
                skill: "Linear equations",
            }),
            new MultipleChoiceQuestion({
                id: "q_3",
                testId: "t_1",
                section: "Reading and Writing",
                module: 1,
                questionText: "Medium reading",
                choices: ["A", "B", "C", "D"],
                correctAnswer: "A",
                explanation: "A",
                difficulty: "medium",
                points: 10,
                domain: "Information and Ideas",
                skill: "Main ideas",
            }),
            new MultipleChoiceQuestion({
                id: "q_4",
                testId: "t_1",
                section: "Math",
                module: 2,
                questionText: "Medium advanced math",
                choices: ["A", "B", "C", "D"],
                correctAnswer: "A",
                explanation: "A",
                difficulty: "medium",
                points: 10,
                domain: "Advanced Math",
                skill: "Quadratics",
            }),
        ];

        for (const question of questions) {
            await questionRepo.save(question);
        }
    });

    async function seedFullLengthAttempt(): Promise<Attempt> {
        const attempt = new Attempt({
            id: "att_1",
            userId: "student_1",
            testId: "t_1",
            mode: "full_length",
            startedAt: new Date("2026-01-05T10:00:00Z"),
        });

        // 2026-01-04T18:30Z is Sunday 18 UTC but Monday 01:30 in GMT+7.
        attempt.recordAnswer("q_1", "A", true, new Date("2026-01-04T18:30:00Z"));
        attempt.recordAnswer("q_2", "B", false, new Date("2026-01-04T19:00:00Z"));
        attempt.recordAnswer("q_3", "", false, new Date("2026-01-05T17:30:00Z"));
        // q_4 has no answer row: scope-unanswered omitted.

        attempt.submit(
            new FullLengthScoringStrategy(),
            questions,
            new Date("2026-01-05T18:00:00Z")
        );
        return attemptRepo.save(attempt);
    }

    it("computes totals, category breakdowns, heatmap, weekly trend, distribution, and mastery", async () => {
        const attempt = await seedFullLengthAttempt();
        expect(attempt.score?.total).toBe(600);

        const stats = await statisticsService.getStatistics("student_1");

        expect(stats.totals).toEqual({
            answered: 2,
            correct: 1,
            wrong: 1,
            omitted: 2,
            totalQuestions: 4,
            accuracy: 25,
        });

        expect(stats.byDifficulty.map((row) => row.label)).toEqual([
            "easy",
            "medium",
            "hard",
        ]);
        const easy = stats.byDifficulty.find((row) => row.label === "easy")!;
        expect(easy.correct).toBe(1);
        expect(easy.total).toBe(1);
        expect(easy.accuracy).toBe(100);
        expect(easy.section).toBeUndefined();
        const medium = stats.byDifficulty.find((row) => row.label === "medium")!;
        expect(medium.omitted).toBe(2);
        expect(medium.total).toBe(2);
        expect(medium.accuracy).toBe(0);
        const hard = stats.byDifficulty.find((row) => row.label === "hard")!;
        expect(hard.wrong).toBe(1);
        expect(hard.total).toBe(1);

        const algebra = stats.byDomain.find((row) => row.label === "Algebra")!;
        expect(algebra.section).toBe("Math");
        expect(algebra.correct).toBe(1);
        expect(algebra.wrong).toBe(1);
        expect(algebra.omitted).toBe(0);
        expect(algebra.total).toBe(2);
        expect(algebra.accuracy).toBe(50);
        expect(stats.byDomain.reduce((sum, row) => sum + row.total, 0)).toBe(4);
        expect(
            stats.byDomain.find((row) => row.label === "Information and Ideas")?.omitted
        ).toBe(1);

        const linear = stats.bySkill.find((row) => row.label === "Linear equations")!;
        expect(linear.section).toBe("Math");
        expect(linear.domain).toBe("Algebra");
        expect(linear.total).toBe(2);
        expect(linear.correct).toBe(1);
        expect(linear.wrong).toBe(1);
        expect(stats.bySkill.reduce((sum, row) => sum + row.total, 0)).toBe(4);

        expect(stats.weakSkills).toHaveLength(3);
        expect(stats.weakSkills[0]).toMatchObject({
            section: "Math",
            domain: "Algebra",
            skill: "Linear equations",
            total: 2,
            correct: 1,
            wrong: 1,
            omitted: 0,
        });
        expect(stats.weakSkills[1].wrong).toBe(0);
        expect(stats.weakSkills[2].wrong).toBe(0);

        expect(stats.difficultyMisses.map((row) => row.difficulty)).toEqual([
            "easy",
            "medium",
            "hard",
        ]);
        expect(stats.difficultyMisses[0]).toEqual({
            difficulty: "easy",
            total: 1,
            wrong: 0,
            omitted: 0,
        });
        expect(stats.difficultyMisses[1]).toEqual({
            difficulty: "medium",
            total: 2,
            wrong: 0,
            omitted: 2,
        });
        expect(stats.difficultyMisses[2]).toEqual({
            difficulty: "hard",
            total: 1,
            wrong: 1,
            omitted: 0,
        });

        expect(stats.studyHeatmap).toEqual(
            expect.arrayContaining([
                { dow: 1, hour: 1, count: 1 },
                { dow: 1, hour: 2, count: 1 },
                { dow: 2, hour: 0, count: 1 },
            ])
        );
        expect(stats.studyHeatmap).toHaveLength(3);
        expect(stats.studyHeatmap.find((c) => c.dow === 0 && c.hour === 18)).toBeUndefined();
        expect(stats.avgPerDay).toBeCloseTo(1.5, 5);

        expect(stats.weeklyTrend).toHaveLength(1);
        expect(stats.weeklyTrend[0]).toEqual({
            week: "2026-01-05",
            total: 3,
            correct: 1,
            wrong: 1,
            omitted: 1,
            accuracy: 33,
        });

        expect(stats.scoreDistribution).toHaveLength(12);
        expect(stats.scoreDistribution.find((b) => b.label === "600-699")?.count).toBe(1);
        expect(stats.scoreDistribution.find((b) => b.label === "400-499")?.count).toBe(0);
        expect(stats.scoreDistribution.reduce((sum, b) => sum + b.count, 0)).toBe(1);

        expect(stats.mastery.hasData).toBe(true);
        expect(stats.mastery.projection).toEqual({
            projectedTotal: 810,
            readingAndWriting: 200,
            math: 610,
        });
        expect(stats.mastery.skills).toHaveLength(1);
        expect(stats.mastery.skills[0]).toMatchObject({
            section: "Math",
            domain: "Algebra",
            skill: "Linear equations",
            correct: 1,
            total: 2,
            weight: 1.45,
            pointGain: 0,
        });
        expect(stats.mastery.skills[0].mastery).toBeCloseTo(1 / 1.45, 5);
        expect(stats.mastery.skills[0].rawAccuracy).toBe(0.5);
    });

    it("computes ResultService insights with scope-aware groups and ownership checks", async () => {
        await seedFullLengthAttempt();

        const insights = await resultService.getResultInsights("att_1", "student_1");
        expect(insights.groups.map((g) => `${g.section}|${g.module}`)).toEqual([
            "Reading and Writing|1",
            "Math|1",
            "Math|2",
        ]);
        expect(insights.groups[0]).toEqual({
            section: "Reading and Writing",
            module: 1,
            total: 1,
            correct: 0,
            wrong: 0,
            omitted: 1,
            accuracy: 0,
        });
        expect(insights.groups[1]).toEqual({
            section: "Math",
            module: 1,
            total: 2,
            correct: 1,
            wrong: 1,
            omitted: 0,
            accuracy: 50,
        });
        expect(insights.groups[2]).toEqual({
            section: "Math",
            module: 2,
            total: 1,
            correct: 0,
            wrong: 0,
            omitted: 1,
            accuracy: 0,
        });

        const linear = insights.skillPerformance.find(
            (row) => row.skill === "Linear equations"
        )!;
        expect(linear).toEqual({
            domain: "Algebra",
            skill: "Linear equations",
            correct: 1,
            wrong: 1,
            omitted: 0,
            total: 2,
            accuracy: 50,
        });
        expect(insights.skillPerformance).toHaveLength(3);

        expect(insights.difficultyBreakdown).toEqual([
            { difficulty: "easy", correct: 1, wrong: 0, omitted: 0, total: 1 },
            { difficulty: "medium", correct: 0, wrong: 0, omitted: 2, total: 2 },
            { difficulty: "hard", correct: 0, wrong: 1, omitted: 0, total: 1 },
        ]);

        await expect(
            resultService.getResultInsights("att_1", "other_student")
        ).rejects.toThrow(ForbiddenError);

        const adminView = await resultService.getResultInsights(
            "att_1",
            "other_student",
            true
        );
        expect(adminView.groups).toHaveLength(3);
    });

    it("limits sectional scope to the matching section and module", async () => {
        const attempt = new Attempt({
            id: "att_sec",
            userId: "student_1",
            testId: "t_1",
            mode: "sectional",
            sectionalSubject: "Math",
            sectionalModule: 1,
            startedAt: new Date("2026-02-02T10:00:00Z"),
        });
        attempt.recordAnswer("q_1", "A", true, new Date("2026-02-02T10:05:00Z"));
        attempt.recordAnswer("q_2", "B", false, new Date("2026-02-02T10:06:00Z"));
        // Answered outside the sectional module: must not count in scope.
        attempt.recordAnswer("q_4", "A", true, new Date("2026-02-02T10:07:00Z"));
        attempt.submit(
            new SectionalScoringStrategy(),
            questions,
            new Date("2026-02-02T11:00:00Z")
        );
        await attemptRepo.save(attempt);

        const stats = await statisticsService.getStatistics("student_1");
        expect(stats.totals).toEqual({
            answered: 2,
            correct: 1,
            wrong: 1,
            omitted: 0,
            totalQuestions: 2,
            accuracy: 50,
        });
        expect(stats.byDomain).toHaveLength(1);
        expect(stats.byDomain[0]).toMatchObject({
            label: "Algebra",
            section: "Math",
            total: 2,
        });

        const insights = await resultService.getResultInsights("att_sec", "student_1");
        expect(insights.groups).toEqual([
            {
                section: "Math",
                module: 1,
                total: 2,
                correct: 1,
                wrong: 1,
                omitted: 0,
                accuracy: 50,
            },
        ]);
    });
});
