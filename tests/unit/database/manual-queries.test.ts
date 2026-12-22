import { describe, expect, it } from "vitest";
import {
    accuracyByDomainSkill,
    computeStreaks,
    leaderboard,
    mistakeCountsBySkill,
    moveQuestionPosition,
    questionsInSectionOrder,
    scoreAttempt,
    submittedDaysByUser,
} from "@/lib/database/manualQueries";
import type {
    AnswerRow,
    AttemptRow,
    QuestionRow,
    TestQuestionRow,
    UserRow,
} from "@/lib/database/manualQueries";

const questions: QuestionRow[] = [
    { id: "q1", section: "Math", module: 1, domain: "Algebra", skill: "Linear equations in one variable", difficulty: "easy", correctAnswer: "A" },
    { id: "q2", section: "Math", module: 1, domain: "Algebra", skill: "Linear equations in one variable", difficulty: "medium", correctAnswer: "B" },
    { id: "q3", section: "Math", module: 1, domain: "Geometry and Trigonometry", skill: "Circles", difficulty: "hard", correctAnswer: "C" },
    { id: "q4", section: "Reading and Writing", module: 1, domain: "Craft and Structure", skill: "Words in Context", difficulty: "easy", correctAnswer: "D" },
];

const testQuestions: TestQuestionRow[] = [
    { testId: "t1", sectionId: "s-math-1", questionId: "q3", position: 3 },
    { testId: "t1", sectionId: "s-math-1", questionId: "q1", position: 1 },
    { testId: "t1", sectionId: "s-math-1", questionId: "q2", position: 2 },
    { testId: "t1", sectionId: "s-rw-1", questionId: "q4", position: 1 },
];

function attempt(partial: Partial<AttemptRow> & Pick<AttemptRow, "id" | "userId">): AttemptRow {
    return { status: "in_progress", scoreTotal: null, submittedAt: null, ...partial };
}

describe("R1 questionsInSectionOrder / moveQuestionPosition", () => {
    it("orders questions by position inside the section only", () => {
        const ordered = questionsInSectionOrder(testQuestions, questions, "s-math-1");
        expect(ordered.map((q) => q.id)).toEqual(["q1", "q2", "q3"]);
    });

    it("swaps exactly two positions without adding tests or questions", () => {
        const moved = moveQuestionPosition(testQuestions, "s-math-1", "q1", 3);

        // Same rows, same count: only positions 1 and 3 exchanged.
        expect(moved).toHaveLength(testQuestions.length);
        expect(new Set(moved.map((r) => r.questionId)).size).toBe(testQuestions.length);
        expect(new Set(moved.map((r) => r.testId)).size).toBe(1);
        const byQuestion = new Map(moved.map((r) => [r.questionId, r.position]));
        expect(byQuestion.get("q1")).toBe(3);
        expect(byQuestion.get("q2")).toBe(2);
        expect(byQuestion.get("q3")).toBe(1);
        // Other section untouched even though it also holds position 1.
        expect(byQuestion.get("q4")).toBe(1);

        // Pure function: input not mutated.
        expect(testQuestions.find((r) => r.questionId === "q1")?.position).toBe(1);

        // New order read back through the join is the swapped order.
        const ordered = questionsInSectionOrder(moved, questions, "s-math-1");
        expect(ordered.map((q) => q.id)).toEqual(["q3", "q2", "q1"]);
    });

    it("moving to the current position is a no-op copy", () => {
        const moved = moveQuestionPosition(testQuestions, "s-math-1", "q2", 2);
        expect(moved).toEqual(testQuestions);
        expect(moved).not.toBe(testQuestions);
    });

    it("throws when the target position does not exist in the section", () => {
        expect(() => moveQuestionPosition(testQuestions, "s-math-1", "q1", 99)).toThrow(/nothing to swap/);
    });

    it("throws when the question is not in the section", () => {
        expect(() => moveQuestionPosition(testQuestions, "s-math-1", "q4", 2)).toThrow(/not in section/);
    });

    it("throws on duplicate positions instead of swapping into a conflict", () => {
        const conflicted: TestQuestionRow[] = [
            { sectionId: "s1", questionId: "q1", position: 1 },
            { sectionId: "s1", questionId: "q2", position: 1 },
        ];
        expect(() => moveQuestionPosition(conflicted, "s1", "q1", 2)).toThrow(/Duplicate position 1/);
    });

    it("throws when the same question appears twice in the same section", () => {
        const duplicated: TestQuestionRow[] = [
            { sectionId: "s1", questionId: "q1", position: 1 },
            { sectionId: "s1", questionId: "q1", position: 2 },
            { sectionId: "s1", questionId: "q2", position: 3 },
        ];
        expect(() => moveQuestionPosition(duplicated, "s1", "q1", 3)).toThrow(/Duplicate question "q1"/);
        // Same question id in a *different* section is not a conflict.
        const acrossSections: TestQuestionRow[] = [
            { sectionId: "s1", questionId: "q1", position: 1 },
            { sectionId: "s1", questionId: "q2", position: 2 },
            { sectionId: "s2", questionId: "q1", position: 1 },
        ];
        expect(() => moveQuestionPosition(acrossSections, "s1", "q1", 2)).not.toThrow();
    });

    it("throws when newPosition is not a positive integer", () => {
        for (const bad of [0, -1, 1.5, Number.NaN]) {
            expect(() => moveQuestionPosition(testQuestions, "s-math-1", "q1", bad)).toThrow(
                /positive integer/,
            );
        }
    });
});

describe("R2 scoreAttempt / submittedDaysByUser", () => {
    it("scores correct/total per section", () => {
        const byId = new Map(questions.map((q) => [q.id, q]));
        const answers: AnswerRow[] = [
            { attemptId: "a1", questionId: "q1", userAnswer: "A", isCorrect: true },
            { attemptId: "a1", questionId: "q2", userAnswer: "X", isCorrect: false },
            { attemptId: "a1", questionId: "q4", userAnswer: "D", isCorrect: true },
        ];
        const score = scoreAttempt(answers, byId);
        expect(score.correct).toBe(2);
        expect(score.total).toBe(3);
        expect(score.bySection["Math"]).toEqual({ section: "Math", correct: 1, total: 2 });
        expect(score.bySection["Reading and Writing"]).toEqual({
            section: "Reading and Writing",
            correct: 1,
            total: 1,
        });
    });

    it("derives correctness from correctAnswer when isCorrect is absent", () => {
        const byId = new Map(questions.map((q) => [q.id, q]));
        const score = scoreAttempt([{ questionId: "q3", userAnswer: " c " }], byId);
        expect(score).toMatchObject({ correct: 1, total: 1 });
    });

    it("only submitted attempts contribute days, same day collapses (UTC)", () => {
        const attempts: AttemptRow[] = [
            attempt({ id: "a1", userId: "u1", submittedAt: "2026-01-01T08:00:00.000Z" }),
            attempt({ id: "a2", userId: "u1", submittedAt: "2026-01-01T20:30:00.000Z" }),
            attempt({ id: "a3", userId: "u1", submittedAt: "2026-01-02T01:00:00.000Z" }),
            attempt({ id: "a4", userId: "u1", submittedAt: null }),
            attempt({ id: "a5", userId: "u2", submittedAt: "2026-01-03T23:59:59.000Z" }),
        ];
        const days = submittedDaysByUser(attempts);
        expect(Array.from(days.get("u1") ?? [])).toEqual(["2026-01-01", "2026-01-02"]);
        expect(Array.from(days.get("u2") ?? [])).toEqual(["2026-01-03"]);
    });

    it("buckets offset timestamps by UTC day, not by their local offset day", () => {
        // 2026-01-01T01:00 at +07:00 is 2025-12-31T18:00Z in UTC.
        const attempts: AttemptRow[] = [
            attempt({ id: "a1", userId: "u1", submittedAt: "2026-01-01T01:00:00+07:00" }),
            // 2026-01-01T23:00 at -02:00 is 2026-01-02T01:00Z in UTC.
            attempt({ id: "a2", userId: "u1", submittedAt: "2026-01-01T23:00:00-02:00" }),
        ];
        const days = submittedDaysByUser(attempts);
        expect(Array.from(days.get("u1") ?? [])).toEqual(["2025-12-31", "2026-01-02"]);
    });
});

describe("R4 computeStreaks", () => {
    it("counts a consecutive run and keeps the longest run", () => {
        const streaks = computeStreaks(["2026-01-05", "2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"]);
        expect(streaks).toEqual({ current: 5, longest: 5, lastActivity: "2026-01-05" });
    });

    it("a gap of more than one day resets the current streak", () => {
        const streaks = computeStreaks(["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-10", "2026-01-11"]);
        expect(streaks).toEqual({ current: 2, longest: 3, lastActivity: "2026-01-11" });
    });

    it("multiple attempts on the same day count once", () => {
        const streaks = computeStreaks(["2026-01-01", "2026-01-01", "2026-01-02", "2026-01-02"]);
        expect(streaks).toEqual({ current: 2, longest: 2, lastActivity: "2026-01-02" });
    });

    it("empty input yields zero streaks", () => {
        expect(computeStreaks([])).toEqual({ current: 0, longest: 0, lastActivity: null });
    });

    it("with asOf: a stale last activity zeroes current but keeps longest/lastActivity", () => {
        // Last activity 2026-01-03 is before asOf-1 (2026-01-09).
        const streaks = computeStreaks(["2026-01-01", "2026-01-02", "2026-01-03"], "2026-01-10");
        expect(streaks).toEqual({ current: 0, longest: 3, lastActivity: "2026-01-03" });
        // Without asOf the legacy behaviour keeps the trailing run.
        expect(computeStreaks(["2026-01-01", "2026-01-02", "2026-01-03"]).current).toBe(3);
    });

    it("with asOf: lastActivity equal to asOf keeps the trailing run", () => {
        const streaks = computeStreaks(["2026-01-08", "2026-01-09", "2026-01-10"], "2026-01-10");
        expect(streaks).toEqual({ current: 3, longest: 3, lastActivity: "2026-01-10" });
    });

    it("with asOf: lastActivity equal to asOf-1 keeps the trailing run", () => {
        const streaks = computeStreaks(["2026-01-08", "2026-01-09"], "2026-01-10");
        expect(streaks).toEqual({ current: 2, longest: 2, lastActivity: "2026-01-09" });
        // Boundary just past it: asOf-2 is stale.
        expect(computeStreaks(["2026-01-08"], "2026-01-10").current).toBe(0);
        // Empty input stays zero even with a valid asOf.
        expect(computeStreaks([], "2026-01-10")).toEqual({ current: 0, longest: 0, lastActivity: null });
    });

    it("with asOf before lastActivity: future activity is not stale, trailing run kept", () => {
        // Documented choice (mirrors the SQL `>= CURRENT_DATE - 1`
        // check): days after asOf cannot make the streak stale, so
        // the full trailing run is kept. Callers must not treat this
        // as a projection/expectation for a past asOf.
        const streaks = computeStreaks(["2026-01-01", "2026-01-02", "2026-01-03"], "2026-01-01");
        expect(streaks).toEqual({ current: 3, longest: 3, lastActivity: "2026-01-03" });
    });

    it("rejects a malformed asOf day key", () => {
        expect(() => computeStreaks(["2026-01-01"], "10/01/2026")).toThrow(/Invalid/);
        expect(() => computeStreaks([], "2026-02-30")).toThrow(/Invalid/);
    });

    it("rejects malformed day keys", () => {
        expect(() => computeStreaks(["2026-02-30"])).toThrow(/Invalid/);
        expect(() => computeStreaks(["01/01/2026"])).toThrow(/Invalid/);
    });

    it("streaks from unsubmitted attempts are ignored end-to-end", () => {
        const attempts: AttemptRow[] = [
            attempt({ id: "a1", userId: "u1", submittedAt: "2026-01-01T10:00:00.000Z" }),
            attempt({ id: "a2", userId: "u1", submittedAt: null }),
            attempt({ id: "a3", userId: "u1", submittedAt: null }),
        ];
        const days = submittedDaysByUser(attempts).get("u1") ?? new Set<string>();
        expect(computeStreaks(Array.from(days))).toEqual({
            current: 1,
            longest: 1,
            lastActivity: "2026-01-01",
        });
    });
});

describe("R4 leaderboard (dense rank)", () => {
    const users: UserRow[] = [
        { id: "u-top", displayName: "Top" },
        { id: "u-tie-a", displayName: "Tie A" },
        { id: "u-tie-b", displayName: "Tie B" },
        { id: "u-zero", displayName: "Zero attempts" },
    ];

    function submitted(id: string, userId: string, scoreTotal: number, day: string): AttemptRow {
        return attempt({ id, userId, status: "submitted", scoreTotal, submittedAt: `${day}T10:00:00.000Z` });
    }

    it("ranks by bestScore, currentStreak, completedAttempts with dense ties", () => {
        const attempts: AttemptRow[] = [
            submitted("a1", "u-top", 1500, "2026-01-01"),
            submitted("a2", "u-top", 1200, "2026-01-02"),
            submitted("a3", "u-tie-a", 1000, "2026-01-01"),
            submitted("a4", "u-tie-a", 900, "2026-01-02"),
            submitted("a5", "u-tie-b", 1000, "2026-01-01"),
            submitted("a6", "u-tie-b", 800, "2026-01-02"),
            // Unsubmitted attempt must not raise best score or counts.
            attempt({ id: "a7", userId: "u-zero", scoreTotal: 1600, submittedAt: null }),
        ];

        const board = leaderboard(users, attempts);
        expect(board.map((r) => r.userId)).toEqual(["u-top", "u-tie-a", "u-tie-b", "u-zero"]);
        // Dense: 1, 2, 2, 3 (tied pair shares rank 2, no gap afterwards).
        expect(board.map((r) => r.rank)).toEqual([1, 2, 2, 3]);

        const top = board[0];
        expect(top).toMatchObject({ bestScore: 1500, currentStreak: 2, completedAttempts: 2 });
        // User with 0 submitted attempts is still listed, last, rank 3.
        expect(board[3]).toEqual({
            userId: "u-zero",
            rank: 3,
            bestScore: 0,
            currentStreak: 0,
            longestStreak: 0,
            completedAttempts: 0,
            lastActivity: null,
        });
    });

    it("forwards asOf: stale user gets currentStreak 0 but keeps longest/lastActivity", () => {
        const attempts: AttemptRow[] = [
            submitted("a1", "u-top", 1000, "2026-01-01"),
            submitted("a2", "u-top", 1000, "2026-01-02"),
            submitted("a3", "u-tie-a", 1000, "2026-01-09"),
            submitted("a4", "u-tie-a", 1000, "2026-01-10"),
        ];
        const board = leaderboard(users.slice(0, 2), attempts, "2026-01-10");
        const byUser = new Map(board.map((r) => [r.userId, r]));
        // Stale (last activity 2026-01-02, before asOf-1 = 2026-01-09).
        expect(byUser.get("u-top")).toMatchObject({
            currentStreak: 0,
            longestStreak: 2,
            lastActivity: "2026-01-02",
        });
        expect(byUser.get("u-tie-a")).toMatchObject({ currentStreak: 2, longestStreak: 2 });
        // Same best score: the fresh streak now wins the tie-break.
        expect(board.map((r) => r.userId)).toEqual(["u-tie-a", "u-top"]);
        // Without asOf the stale user keeps the trailing run (legacy).
        const legacy = leaderboard(users.slice(0, 2), attempts);
        expect(legacy.find((r) => r.userId === "u-top")?.currentStreak).toBe(2);
    });

    it("breaks equal best scores by current streak before completed count", () => {
        const attempts: AttemptRow[] = [
            submitted("a1", "u-top", 1000, "2026-01-01"),
            submitted("a2", "u-top", 1000, "2026-01-03"),
            submitted("a3", "u-tie-a", 1000, "2026-01-01"),
            submitted("a4", "u-tie-a", 1000, "2026-01-02"),
        ];
        const board = leaderboard(users.slice(0, 2), attempts);
        expect(board.map((r) => [r.userId, r.currentStreak, r.rank])).toEqual([
            ["u-tie-a", 2, 1],
            ["u-top", 1, 2],
        ]);
    });
});

describe("R4 mistakeCountsBySkill / accuracyByDomainSkill", () => {
    const answers: AnswerRow[] = [
        { questionId: "q1", userAnswer: "X", isCorrect: false },
        { questionId: "q2", userAnswer: "Y", isCorrect: false },
        { questionId: "q1", userAnswer: "A", isCorrect: true },
        { questionId: "q3", userAnswer: "Z", isCorrect: false },
        { questionId: "q3", userAnswer: "", isCorrect: false },
        { questionId: "q4", userAnswer: "D", isCorrect: true },
    ];

    it("returns the most-missed skill first and honours top-N", () => {
        const top = mistakeCountsBySkill(answers, questions, 2);
        expect(top).toHaveLength(2);
        expect(top[0]).toEqual({
            domain: "Algebra",
            skill: "Linear equations in one variable",
            mistakes: 2,
            total: 3,
        });
        expect(top[1].skill).toBe("Circles");
        expect(top[1].mistakes).toBe(1);
    });

    it("groups accuracy by domain+skill with omitted separated from wrong", () => {
        const rows = accuracyByDomainSkill(answers, questions);
        const algebra = rows.find((r) => r.skill === "Linear equations in one variable");
        expect(algebra).toMatchObject({ correct: 1, wrong: 2, omitted: 0, total: 3, accuracy: 33 });
        const circles = rows.find((r) => r.skill === "Circles");
        expect(circles).toMatchObject({ correct: 0, wrong: 1, omitted: 1, total: 2, accuracy: 0 });
    });
});
