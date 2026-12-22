/**
 * Hand-written business queries in pure TypeScript over plain rows.
 *
 * This module is the deliverable that replaces framework data access:
 * no mongoose / next / react imports, no external query library, no
 * built-in repository query helper. Every function is a pure function
 * over arrays/maps of plain objects, implemented with explicit
 * for/map/filter/reduce loops, and none of them mutate their inputs.
 *
 * Requirement groups (shared with the SQL deliverable):
 *   R1 - Exam & Question Bank
 *   R2 - Attempts & Scoring
 *   R3 - Users / Classrooms (only the streak/leaderboard inputs here)
 *   R4 - Personalization & Analytics
 *
 * Streaks are always derived from the distinct UTC days of
 * `submittedAt` values; they are never stored. Leaderboard order is
 * bestScore desc, currentStreak desc, completedAttempts desc, with
 * dense ranks (ties share a rank, no gaps).
 */

// ---------------------------------------------------------------------------
// Minimal row types (plain objects, as produced by the local dataset)
// ---------------------------------------------------------------------------

export interface UserRow {
    id: string;
    displayName?: string;
    email?: string;
    role?: string;
}

export interface AttemptRow {
    id: string;
    userId: string;
    testId?: string;
    status?: string;
    /** Scaled/full-length best-score source for this attempt, if scored. */
    scoreTotal?: number | null;
    submittedAt?: string | null;
}

export interface AnswerRow {
    attemptId?: string;
    questionId: string;
    userAnswer: string;
    isCorrect?: boolean;
}

export interface QuestionRow {
    id: string;
    section: string;
    module?: number;
    domain?: string | null;
    skill?: string | null;
    difficulty?: string;
    questionType?: string;
    correctAnswer?: string | null;
}

export interface TestQuestionRow {
    testId?: string;
    sectionId: string;
    questionId: string;
    position: number;
}

// ---------------------------------------------------------------------------
// Shared small helpers
// ---------------------------------------------------------------------------

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DAY_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** An attempt counts as submitted exactly when `submittedAt` is set. */
export function isSubmittedAttempt(attempt: AttemptRow): boolean {
    return attempt.submittedAt !== null && attempt.submittedAt !== undefined;
}

/** UTC calendar day (`yyyy-mm-dd`) of an ISO timestamp or Date. */
export function dayKeyUtc(value: string | Date): string {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        throw new Error(`Invalid date value: ${String(value)}`);
    }
    return date.toISOString().slice(0, 10);
}

function parseDayKey(day: string): number {
    const match = DAY_KEY_PATTERN.exec(day);
    if (match === null) {
        throw new Error(`Invalid day key "${day}", expected yyyy-mm-dd`);
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const dateOfMonth = Number(match[3]);
    const ms = Date.UTC(year, month - 1, dateOfMonth);
    const check = new Date(ms);
    if (
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== dateOfMonth
    ) {
        throw new Error(`Invalid calendar day "${day}"`);
    }
    return ms;
}

function compareStrings(a: string, b: string): number {
    if (a < b) return -1;
    if (a > b) return 1;
    return 0;
}

function isCorrectAnswer(answer: AnswerRow, question: QuestionRow | undefined): boolean {
    if (answer.isCorrect !== undefined) {
        return answer.isCorrect;
    }
    if (question === undefined || question.correctAnswer === null || question.correctAnswer === undefined) {
        return false;
    }
    return answer.userAnswer.trim().toLowerCase() === question.correctAnswer.trim().toLowerCase();
}

function questionLookup(
    questions: readonly QuestionRow[] | ReadonlyMap<string, QuestionRow>,
): ReadonlyMap<string, QuestionRow> {
    const asMap = questions as ReadonlyMap<string, QuestionRow>;
    if (typeof asMap.get === "function") {
        return asMap;
    }
    const asArray = questions as readonly QuestionRow[];
    const byId = new Map<string, QuestionRow>();
    for (const question of asArray) {
        byId.set(question.id, question);
    }
    return byId;
}

// ---------------------------------------------------------------------------
// R1 - Exam & Question Bank
// ---------------------------------------------------------------------------

/**
 * R1: questions of one section, ordered by `position` in the
 * test_questions join rows. Missing questions are skipped (the join
 * row is data, the question catalogue is the source of truth).
 */
export function questionsInSectionOrder(
    testQuestions: readonly TestQuestionRow[],
    questions: readonly QuestionRow[],
    sectionId: string,
): QuestionRow[] {
    const byId = questionLookup(questions);
    const ordered: { position: number; questionId: string; question: QuestionRow }[] = [];
    for (const row of testQuestions) {
        if (row.sectionId !== sectionId) {
            continue;
        }
        const question = byId.get(row.questionId);
        if (question === undefined) {
            continue;
        }
        ordered.push({ position: row.position, questionId: row.questionId, question });
    }
    ordered.sort((a, b) => {
        if (a.position !== b.position) {
            return a.position - b.position;
        }
        return compareStrings(a.questionId, b.questionId);
    });
    const result: QuestionRow[] = [];
    for (const entry of ordered) {
        result.push(entry.question);
    }
    return result;
}

/**
 * R1: move a question inside its section by swapping its `position`
 * with the question currently holding `newPosition`.
 *
 * This is the proof-of-code that reordering never creates a test or a
 * question: the returned list has exactly the same rows, only the two
 * positions are exchanged. Throws when the question is not in the
 * section, when `newPosition` is not held by any question in the
 * section (nothing to swap with), when the section already holds
 * duplicate positions (a swap cannot repair that conflict), when the
 * same question appears twice in the section, or when `newPosition`
 * is not a positive integer.
 */
export function moveQuestionPosition(
    list: readonly TestQuestionRow[],
    sectionId: string,
    questionId: string,
    newPosition: number,
): TestQuestionRow[] {
    if (!Number.isInteger(newPosition) || newPosition <= 0) {
        throw new Error(`newPosition must be a positive integer, got ${newPosition}`);
    }

    const result: TestQuestionRow[] = [];
    for (const row of list) {
        result.push({ ...row });
    }

    let movingIndex = -1;
    let targetIndex = -1;
    const seenPositions = new Set<number>();
    const seenQuestionIds = new Set<string>();
    for (let i = 0; i < result.length; i++) {
        const row = result[i];
        if (row.sectionId !== sectionId) {
            continue;
        }
        if (seenQuestionIds.has(row.questionId)) {
            throw new Error(
                `Duplicate question "${row.questionId}" in section "${sectionId}"; cannot swap safely`,
            );
        }
        seenQuestionIds.add(row.questionId);
        if (seenPositions.has(row.position)) {
            throw new Error(
                `Duplicate position ${row.position} in section "${sectionId}"; cannot swap safely`,
            );
        }
        seenPositions.add(row.position);
        if (row.questionId === questionId) {
            movingIndex = i;
        }
        if (row.position === newPosition) {
            targetIndex = i;
        }
    }

    if (movingIndex === -1) {
        throw new Error(`Question "${questionId}" is not in section "${sectionId}"`);
    }
    if (result[movingIndex].position === newPosition) {
        return result;
    }
    if (targetIndex === -1) {
        throw new Error(
            `No question in section "${sectionId}" holds position ${newPosition}; nothing to swap with`,
        );
    }

    const movingPosition = result[movingIndex].position;
    result[movingIndex] = { ...result[movingIndex], position: newPosition };
    result[targetIndex] = { ...result[targetIndex], position: movingPosition };
    return result;
}

// ---------------------------------------------------------------------------
// R2 - Attempts & Scoring
// ---------------------------------------------------------------------------

export interface SectionScore {
    section: string;
    correct: number;
    total: number;
}

export interface AttemptScore {
    correct: number;
    total: number;
    bySection: Record<string, SectionScore>;
}

/**
 * R2: correct/total for one attempt, overall and per section.
 * `total` counts every answer row supplied; correctness comes from
 * `isCorrect` when present, otherwise from comparing against the
 * question's `correctAnswer` (case-insensitive, trimmed).
 */
export function scoreAttempt(
    answers: readonly AnswerRow[],
    questionsById: ReadonlyMap<string, QuestionRow>,
): AttemptScore {
    const bySection: Record<string, SectionScore> = {};
    let correct = 0;

    for (const answer of answers) {
        const question = questionsById.get(answer.questionId);
        const section = question === undefined ? "Unknown" : question.section;
        let bucket = bySection[section];
        if (bucket === undefined) {
            bucket = { section, correct: 0, total: 0 };
            bySection[section] = bucket;
        }
        bucket.total++;
        if (isCorrectAnswer(answer, question)) {
            bucket.correct++;
            correct++;
        }
    }

    return { correct, total: answers.length, bySection };
}

/**
 * R2: distinct submitted days per user (`yyyy-mm-dd`, UTC).
 * Only attempts with `submittedAt != null` contribute; multiple
 * attempts on the same day collapse into one set entry.
 *
 * Timezone rule (explicit): days are always UTC calendar days. The
 * timestamp is converted via `dayKeyUtc` (`toISOString`), so an
 * offset timestamp is normalised to UTC first — e.g.
 * `2026-01-01T01:00:00+07:00` is `2025-12-31` in UTC. There is no
 * local-timezone or GMT+7 bucketing here (unlike the app's study
 * heatmap); the SQL counterpart must use `AT TIME ZONE 'UTC'` cast
 * to `date` to match (see docs/database-design/APP-QUERY-AUDIT.md).
 */
export function submittedDaysByUser(
    attempts: readonly AttemptRow[],
): Map<string, Set<string>> {
    const daysByUser = new Map<string, Set<string>>();
    for (const attempt of attempts) {
        if (!isSubmittedAttempt(attempt) || attempt.submittedAt === null || attempt.submittedAt === undefined) {
            continue;
        }
        let days = daysByUser.get(attempt.userId);
        if (days === undefined) {
            days = new Set<string>();
            daysByUser.set(attempt.userId, days);
        }
        days.add(dayKeyUtc(attempt.submittedAt));
    }
    return daysByUser;
}

// ---------------------------------------------------------------------------
// R4 - Personalization & Analytics (streaks, leaderboard, mistakes)
// ---------------------------------------------------------------------------

export interface StreakSummary {
    /**
     * Consecutive-day run ending at `lastActivity` (0 when no days).
     * With `asOf`, 0 when `lastActivity` is stale (before `asOf - 1`).
     */
    current: number;
    /** Longest consecutive-day run anywhere in the window. */
    longest: number;
    /** Most recent active day, or null when there are no days. */
    lastActivity: string | null;
}

/**
 * R4: derive streaks from distinct active days (`yyyy-mm-dd`).
 * Days are sorted, duplicates removed, and a gap of more than one
 * day resets the running streak. Never stored - always derived.
 *
 * Optional `asOf` (a `yyyy-mm-dd` day key) is the recency cutoff,
 * mirroring the SQL `CURRENT_DATE` check in R4.Q1-Q4:
 * - no `asOf`: legacy behaviour, `current` is the trailing run
 *   ending at the most recent day, however old it is;
 * - `lastActivity` in `[asOf - 1, asOf]`: the trailing run is kept
 *   (still active today, or active yesterday and not yet broken);
 * - `lastActivity < asOf - 1`: `current` is 0 (stale), while
 *   `longest`/`lastActivity` still describe the given days;
 * - `asOf` before `lastActivity` (future-dated activity / clock
 *   skew): not stale by the same comparison, so the trailing run is
 *   kept unchanged — exactly what the SQL
 *   `max_day >= CURRENT_DATE - 1` check yields for future rows.
 *   Callers must not read this as a forward-looking projection.
 */
export function computeStreaks(days: readonly string[], asOf?: string): StreakSummary {
    const asOfMs = asOf === undefined ? null : parseDayKey(asOf);
    const distinct = new Set<string>();
    for (const day of days) {
        parseDayKey(day);
        distinct.add(day);
    }
    const sorted = Array.from(distinct).sort(compareStrings);
    if (sorted.length === 0) {
        return { current: 0, longest: 0, lastActivity: null };
    }

    let longest = 1;
    let run = 1;
    for (let i = 1; i < sorted.length; i++) {
        const gapMs = parseDayKey(sorted[i]) - parseDayKey(sorted[i - 1]);
        if (gapMs === MS_PER_DAY) {
            run++;
            if (run > longest) {
                longest = run;
            }
        } else {
            run = 1;
        }
    }

    const lastActivity = sorted[sorted.length - 1];
    let current = run;
    if (asOfMs !== null && parseDayKey(lastActivity) < asOfMs - MS_PER_DAY) {
        current = 0;
    }
    return { current, longest, lastActivity };
}

export interface LeaderboardRow {
    userId: string;
    rank: number;
    bestScore: number;
    currentStreak: number;
    longestStreak: number;
    completedAttempts: number;
    lastActivity: string | null;
}

/**
 * R4: leaderboard ordered by bestScore desc, currentStreak desc,
 * completedAttempts desc, with DENSE ranks (tied users share a rank
 * and the next rank increments by one). Users with zero submitted
 * attempts are included with bestScore 0 and streak 0.
 *
 * Optional `asOf` (`yyyy-mm-dd`) is forwarded to `computeStreaks`:
 * users whose last activity is before `asOf - 1` get
 * `currentStreak` 0 (they still rank by score/completed counts).
 * Without `asOf` the legacy trailing-run behaviour is kept.
 */
export function leaderboard(
    users: readonly UserRow[],
    attempts: readonly AttemptRow[],
    asOf?: string,
): LeaderboardRow[] {
    const daysByUser = submittedDaysByUser(attempts);

    const bestScoreByUser = new Map<string, number>();
    const completedByUser = new Map<string, number>();
    for (const attempt of attempts) {
        if (!isSubmittedAttempt(attempt)) {
            continue;
        }
        completedByUser.set(attempt.userId, (completedByUser.get(attempt.userId) ?? 0) + 1);
        const score = attempt.scoreTotal ?? 0;
        const previous = bestScoreByUser.get(attempt.userId) ?? 0;
        if (score > previous) {
            bestScoreByUser.set(attempt.userId, score);
        }
    }

    const rows: LeaderboardRow[] = [];
    for (const user of users) {
        const streaks = computeStreaks(Array.from(daysByUser.get(user.id) ?? []), asOf);
        rows.push({
            userId: user.id,
            rank: 0,
            bestScore: bestScoreByUser.get(user.id) ?? 0,
            currentStreak: streaks.current,
            longestStreak: streaks.longest,
            completedAttempts: completedByUser.get(user.id) ?? 0,
            lastActivity: streaks.lastActivity,
        });
    }

    rows.sort((a, b) => {
        if (a.bestScore !== b.bestScore) return b.bestScore - a.bestScore;
        if (a.currentStreak !== b.currentStreak) return b.currentStreak - a.currentStreak;
        if (a.completedAttempts !== b.completedAttempts) {
            return b.completedAttempts - a.completedAttempts;
        }
        return compareStrings(a.userId, b.userId);
    });

    let rank = 0;
    for (let i = 0; i < rows.length; i++) {
        if (i === 0) {
            rank = 1;
        } else {
            const prev = rows[i - 1];
            const current = rows[i];
            if (
                prev.bestScore !== current.bestScore ||
                prev.currentStreak !== current.currentStreak ||
                prev.completedAttempts !== current.completedAttempts
            ) {
                rank++;
            }
        }
        rows[i] = { ...rows[i], rank };
    }
    return rows;
}

export interface SkillMistakeRow {
    domain: string;
    skill: string;
    mistakes: number;
    total: number;
}

/**
 * R4: top-N skills by number of mistakes (answered wrong; empty
 * answers are omissions, not mistakes). `total` is every answered
 * row seen for that skill.
 */
export function mistakeCountsBySkill(
    answers: readonly AnswerRow[],
    questions: readonly QuestionRow[] | ReadonlyMap<string, QuestionRow>,
    topN: number = 10,
): SkillMistakeRow[] {
    if (topN <= 0) {
        return [];
    }
    const byId = questionLookup(questions);
    const groups = new Map<string, SkillMistakeRow>();
    for (const answer of answers) {
        const question = byId.get(answer.questionId);
        if (question === undefined) {
            continue;
        }
        const domain = question.domain ?? "General";
        const skill = question.skill ?? "General";
        const key = `${domain}|${skill}`;
        let group = groups.get(key);
        if (group === undefined) {
            group = { domain, skill, mistakes: 0, total: 0 };
            groups.set(key, group);
        }
        const answered = answer.userAnswer.trim() !== "";
        if (answered) {
            group.total++;
            if (!isCorrectAnswer(answer, question)) {
                group.mistakes++;
            }
        }
    }

    const rows = Array.from(groups.values());
    rows.sort((a, b) => {
        if (a.mistakes !== b.mistakes) return b.mistakes - a.mistakes;
        if (a.total !== b.total) return b.total - a.total;
        const byDomain = compareStrings(a.domain, b.domain);
        if (byDomain !== 0) return byDomain;
        return compareStrings(a.skill, b.skill);
    });
    return rows.slice(0, topN);
}

export interface DomainSkillAccuracyRow {
    section: string;
    domain: string;
    skill: string;
    correct: number;
    wrong: number;
    omitted: number;
    total: number;
    /** Rounded percentage (0-100) of correct over total, matching the app. */
    accuracy: number;
}

/**
 * R4: accuracy grouped by (section, domain, skill). Omitted answers
 * (empty userAnswer) count toward `total` but are neither correct
 * nor wrong, mirroring StatisticsService/ResultService outcomes.
 */
export function accuracyByDomainSkill(
    answers: readonly AnswerRow[],
    questions: readonly QuestionRow[] | ReadonlyMap<string, QuestionRow>,
): DomainSkillAccuracyRow[] {
    const byId = questionLookup(questions);
    const groups = new Map<string, DomainSkillAccuracyRow>();
    for (const answer of answers) {
        const question = byId.get(answer.questionId);
        if (question === undefined) {
            continue;
        }
        const section = question.section;
        const domain = question.domain ?? "General";
        const skill = question.skill ?? "General";
        const key = `${section}|${domain}|${skill}`;
        let group = groups.get(key);
        if (group === undefined) {
            group = { section, domain, skill, correct: 0, wrong: 0, omitted: 0, total: 0, accuracy: 0 };
            groups.set(key, group);
        }
        group.total++;
        if (answer.userAnswer.trim() === "") {
            group.omitted++;
        } else if (isCorrectAnswer(answer, question)) {
            group.correct++;
        } else {
            group.wrong++;
        }
    }

    const rows = Array.from(groups.values());
    for (const row of rows) {
        row.accuracy = row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0;
    }
    rows.sort((a, b) => {
        const bySection = compareStrings(a.section, b.section);
        if (bySection !== 0) return bySection;
        const byDomain = compareStrings(a.domain, b.domain);
        if (byDomain !== 0) return byDomain;
        return compareStrings(a.skill, b.skill);
    });
    return rows;
}
