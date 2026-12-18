import {
    IAttemptRepository,
    IQuestionRepository,
    ITestRepository,
    IUserRepository,
} from "../ports";
import {
    StatisticsSnapshot,
    ScoreTrendPoint,
    SectionalScorePoint,
    SectionAccuracy,
    SkillPerformance,
    ActivityHeatmapItem,
    AnalyticsTotals,
    CategoryStat,
    StudyHourCell,
    WeeklyTrendPoint,
    ScoreBucket,
    WeakSkillRow,
    DifficultyMissRow,
    SkillMasteryCalculator,
    WeightedAnswer,
} from "../../domain/statistics";

interface QuestionMeta {
    id: string;
    section: string;
    module: number;
    domain?: string;
    skill?: string;
    difficulty: string;
}

interface OutcomeCounts {
    correct: number;
    wrong: number;
    omitted: number;
}

/**
 * Service aggregating performance statistics for dashboard and progress tracking.
 * Separates full-length composite scores (400-1600) from sectional scores (200-800)
 * to avoid misleading zig-zag trends.
 */
export class StatisticsService {
    private static readonly GMT7_OFFSET_MS = 7 * 60 * 60 * 1000;
    private static readonly DIFFICULTY_ORDER: Record<string, number> = {
        easy: 0,
        medium: 1,
        hard: 2,
    };

    public constructor(
        private readonly attemptRepo: IAttemptRepository,
        private readonly questionRepo: IQuestionRepository,
        private readonly testRepo: ITestRepository,
        private readonly userRepo: IUserRepository
    ) {}

    public async getStatistics(userId: string): Promise<StatisticsSnapshot> {
        const attempts = await this.attemptRepo.findByUserId(userId);
        const submittedAttempts = attempts
            .filter((a) => a.isSubmitted() && a.score !== undefined)
            .sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());

        const fullLengthAttempts = submittedAttempts.filter((a) => a.mode === "full_length");
        const sectionalAttempts = submittedAttempts.filter((a) => a.mode === "sectional");

        const user = await this.userRepo.findById(userId);

        const testIds = Array.from(new Set(submittedAttempts.map((a) => a.testId)));
        const tests = await Promise.all(testIds.map((id) => this.testRepo.findById(id)));
        const testMap = new Map<string, string>();
        for (const t of tests) {
            if (t) testMap.set(t.id, t.title);
        }

        let totalQuestionsAnswered = 0;
        const heatmapMap = new Map<string, number>();

        const sectionCounts: Record<string, { correct: number; total: number }> = {
            "Reading and Writing": { correct: 0, total: 0 },
            Math: { correct: 0, total: 0 },
        };

        const skillMap: Record<string, { domain: string; correct: number; total: number }> = {};

        // Collect question details for accuracy breakdown
        const allQuestions = await Promise.all(
            testIds.map((id) => this.questionRepo.findByTestId(id))
        );
        const questionLookup = new Map<string, QuestionMeta>();
        const questionsByTest = new Map<string, QuestionMeta[]>();
        for (let i = 0; i < testIds.length; i++) {
            const list: QuestionMeta[] = [];
            for (const q of allQuestions[i]) {
                const meta: QuestionMeta = {
                    id: q.id,
                    section: q.section,
                    module: q.module,
                    domain: q.domain,
                    skill: q.skill,
                    difficulty: q.difficulty,
                };
                list.push(meta);
                questionLookup.set(q.id, meta);
            }
            questionsByTest.set(testIds[i], list);
        }

        // Process all submitted attempts for heatmap and accuracy
        for (const att of submittedAttempts) {
            totalQuestionsAnswered += att.answers.length;

            const dateStr = att.startedAt.toISOString().split("T")[0];
            heatmapMap.set(dateStr, (heatmapMap.get(dateStr) || 0) + 1);

            for (const ans of att.answers) {
                const qMeta = questionLookup.get(ans.questionId);
                if (qMeta) {
                    const secKey = qMeta.section.toLowerCase().includes("math")
                        ? "Math"
                        : "Reading and Writing";

                    if (!sectionCounts[secKey]) {
                        sectionCounts[secKey] = { correct: 0, total: 0 };
                    }
                    sectionCounts[secKey].total++;
                    if (ans.isCorrect) sectionCounts[secKey].correct++;

                    const skillName = qMeta.skill || "General";
                    const domainName = qMeta.domain || secKey;
                    if (!skillMap[skillName]) {
                        skillMap[skillName] = { domain: domainName, correct: 0, total: 0 };
                    }
                    skillMap[skillName].total++;
                    if (ans.isCorrect) skillMap[skillName].correct++;
                }
            }
        }

        // 1. Full-Length Score Trend (400-1600 scale only)
        const scoreTrend: ScoreTrendPoint[] = fullLengthAttempts.map((att) => ({
            attemptId: att.id,
            testTitle: testMap.get(att.testId) || "Official SAT Practice Test",
            date: att.startedAt.toISOString().split("T")[0],
            score: att.score?.total ?? 400,
            mode: "full_length",
        }));

        // 2. Sectional Trend (200-800 scale)
        const sectionalTrend: SectionalScorePoint[] = sectionalAttempts.map((att) => ({
            attemptId: att.id,
            testTitle: testMap.get(att.testId) || "Official SAT Practice Test",
            section:
                att.sectionalSubject ||
                (att.score?.sectionScores.math !== undefined ? "Math" : "Reading and Writing"),
            module: att.sectionalModule,
            date: att.startedAt.toISOString().split("T")[0],
            score: att.score?.total ?? 200,
        }));

        // Full-length metrics
        const fullLengthScores = fullLengthAttempts.map((a) => a.score?.total ?? 400);
        const fullLengthSum = fullLengthScores.reduce((sum, s) => sum + s, 0);

        const averageScore = fullLengthScores.length > 0
            ? Math.round(fullLengthSum / fullLengthScores.length)
            : 0;

        const bestRecordedScore = user?.bestScore ?? 0;
        const highestScore = fullLengthScores.length > 0
            ? Math.max(...fullLengthScores)
            : (bestRecordedScore >= 400 ? bestRecordedScore : 0);

        const latestScore = fullLengthAttempts.length > 0
            ? (fullLengthAttempts[fullLengthAttempts.length - 1].score?.total ?? 400)
            : (sectionalAttempts.length > 0 ? (sectionalAttempts[sectionalAttempts.length - 1].score?.total ?? 200) : 0);

        // Sectional metrics
        const sectionalScores = sectionalAttempts.map((a) => a.score?.total ?? 200);
        const averageSectionalScore = sectionalScores.length > 0
            ? Math.round(sectionalScores.reduce((sum, s) => sum + s, 0) / sectionalScores.length)
            : undefined;

        const latestSectionalScore = sectionalAttempts.length > 0
            ? (sectionalAttempts[sectionalAttempts.length - 1].score?.total ?? 200)
            : undefined;

        const sectionAccuracy: SectionAccuracy[] = Object.entries(sectionCounts).map(([section, data]) => ({
            section,
            correct: data.correct,
            total: data.total,
            percentage: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
        }));

        const skillPerformances: SkillPerformance[] = Object.entries(skillMap).map(([skill, data]) => ({
            skill,
            domain: data.domain,
            questionsAnswered: data.total,
            accuracy: data.total > 0 ? Math.round((data.correct / data.total) * 100) : 0,
        }));

        skillPerformances.sort((a, b) => b.accuracy - a.accuracy);
        const strongestSkills = skillPerformances.slice(0, 5);
        const weakestSkills = [...skillPerformances].reverse().slice(0, 5);

        const activityHeatmap: ActivityHeatmapItem[] = Array.from(heatmapMap.entries())
            .map(([date, count]) => ({ date, count }))
            .sort((a, b) => a.date.localeCompare(b.date));

        // ------------------------------------------------------------------
        // Detailed analytics (additive): scope-aware classification
        // ------------------------------------------------------------------
        const totals: OutcomeCounts = { correct: 0, wrong: 0, omitted: 0 };
        const domainGroups = new Map<string, { section: string; domain: string; counts: OutcomeCounts }>();
        const skillGroups = new Map<
            string,
            { section: string; domain: string; skill: string; counts: OutcomeCounts }
        >();
        const difficultyGroups = new Map<string, { difficulty: string; counts: OutcomeCounts }>();
        const studyCells = new Map<string, StudyHourCell>();
        const weekBuckets = new Map<string, { correct: number; wrong: number; omitted: number }>();
        const activeDays = new Set<string>();
        let answerRowsCount = 0;
        const weightedAnswers: WeightedAnswer[] = [];

        for (const att of submittedAttempts) {
            const testQuestions = questionsByTest.get(att.testId) ?? [];
            const scopeQuestions = StatisticsService.getAttemptScopeQuestions(
                att,
                testQuestions
            );
            const answerByQuestion = new Map(att.answers.map((a) => [a.questionId, a]));

            for (const q of scopeQuestions) {
                const row = answerByQuestion.get(q.id);
                let outcome: keyof OutcomeCounts;
                if (!row || row.userAnswer.trim() === "") {
                    outcome = "omitted";
                } else if (row.isCorrect) {
                    outcome = "correct";
                } else {
                    outcome = "wrong";
                }

                totals[outcome]++;

                const section = StatisticsService.normalizeSection(q.section);
                const domain = q.domain || "General";
                const skill = q.skill || "General";
                const difficulty = q.difficulty;

                const domainKey = `${section}|${domain}`;
                let domainGroup = domainGroups.get(domainKey);
                if (!domainGroup) {
                    domainGroup = { section, domain, counts: { correct: 0, wrong: 0, omitted: 0 } };
                    domainGroups.set(domainKey, domainGroup);
                }
                domainGroup.counts[outcome]++;

                const skillKey = `${section}|${domain}|${skill}`;
                let skillGroup = skillGroups.get(skillKey);
                if (!skillGroup) {
                    skillGroup = {
                        section,
                        domain,
                        skill,
                        counts: { correct: 0, wrong: 0, omitted: 0 },
                    };
                    skillGroups.set(skillKey, skillGroup);
                }
                skillGroup.counts[outcome]++;

                let difficultyGroup = difficultyGroups.get(difficulty);
                if (!difficultyGroup) {
                    difficultyGroup = { difficulty, counts: { correct: 0, wrong: 0, omitted: 0 } };
                    difficultyGroups.set(difficulty, difficultyGroup);
                }
                difficultyGroup.counts[outcome]++;

                if (outcome !== "omitted") {
                    weightedAnswers.push({
                        section,
                        domain,
                        skill: q.skill ?? "",
                        difficulty,
                        isCorrect: outcome === "correct",
                    });
                }
            }

            // Timestamped answer rows feed the study heatmap, weekly trend, and active-day average.
            for (const ans of att.answers) {
                const shifted = new Date(ans.answeredAt.getTime() + StatisticsService.GMT7_OFFSET_MS);
                const dow = shifted.getUTCDay();
                const hour = shifted.getUTCHours();
                const cellKey = `${dow}|${hour}`;
                const existingCell = studyCells.get(cellKey);
                if (existingCell) {
                    existingCell.count++;
                } else {
                    studyCells.set(cellKey, { dow, hour, count: 1 });
                }

                answerRowsCount++;
                activeDays.add(StatisticsService.gmt7DayKey(ans.answeredAt));

                const week = StatisticsService.gmt7WeekKey(ans.answeredAt);
                let weekBucket = weekBuckets.get(week);
                if (!weekBucket) {
                    weekBucket = { correct: 0, wrong: 0, omitted: 0 };
                    weekBuckets.set(week, weekBucket);
                }
                if (ans.userAnswer.trim() === "") {
                    weekBucket.omitted++;
                } else if (ans.isCorrect) {
                    weekBucket.correct++;
                } else {
                    weekBucket.wrong++;
                }
            }
        }

        const answered = totals.correct + totals.wrong;
        const totalQuestions = answered + totals.omitted;
        const analyticsTotals: AnalyticsTotals = {
            answered,
            correct: totals.correct,
            wrong: totals.wrong,
            omitted: totals.omitted,
            totalQuestions,
            accuracy:
                totalQuestions > 0 ? Math.round((totals.correct / totalQuestions) * 100) : 0,
        };

        const byDomain: CategoryStat[] = Array.from(domainGroups.values())
            .map((group) => ({
                label: group.domain,
                section: group.section,
                correct: group.counts.correct,
                wrong: group.counts.wrong,
                omitted: group.counts.omitted,
                total:
                    group.counts.correct + group.counts.wrong + group.counts.omitted,
                accuracy: StatisticsService.accuracyOf(group.counts),
            }))
            .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

        const bySkill: CategoryStat[] = Array.from(skillGroups.values())
            .map((group) => ({
                label: group.skill,
                section: group.section,
                domain: group.domain,
                correct: group.counts.correct,
                wrong: group.counts.wrong,
                omitted: group.counts.omitted,
                total:
                    group.counts.correct + group.counts.wrong + group.counts.omitted,
                accuracy: StatisticsService.accuracyOf(group.counts),
            }))
            .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

        const byDifficulty: CategoryStat[] = Array.from(difficultyGroups.values())
            .map((group) => ({
                label: group.difficulty,
                correct: group.counts.correct,
                wrong: group.counts.wrong,
                omitted: group.counts.omitted,
                total:
                    group.counts.correct + group.counts.wrong + group.counts.omitted,
                accuracy: StatisticsService.accuracyOf(group.counts),
            }))
            .sort(
                (a, b) =>
                    (StatisticsService.DIFFICULTY_ORDER[a.label] ?? 99) -
                        (StatisticsService.DIFFICULTY_ORDER[b.label] ?? 99) ||
                    a.label.localeCompare(b.label)
            );

        const weakSkills: WeakSkillRow[] = Array.from(skillGroups.values())
            .map((group) => ({
                section: group.section,
                domain: group.domain,
                skill: group.skill,
                total: group.counts.correct + group.counts.wrong + group.counts.omitted,
                correct: group.counts.correct,
                wrong: group.counts.wrong,
                omitted: group.counts.omitted,
            }))
            .sort((a, b) => b.wrong - a.wrong || b.total - a.total)
            .slice(0, 5);

        const difficultyMisses: DifficultyMissRow[] = Array.from(difficultyGroups.values())
            .map((group) => ({
                difficulty: group.difficulty,
                total: group.counts.correct + group.counts.wrong + group.counts.omitted,
                wrong: group.counts.wrong,
                omitted: group.counts.omitted,
            }))
            .sort(
                (a, b) =>
                    (StatisticsService.DIFFICULTY_ORDER[a.difficulty] ?? 99) -
                        (StatisticsService.DIFFICULTY_ORDER[b.difficulty] ?? 99) ||
                    a.difficulty.localeCompare(b.difficulty)
            );

        const studyHeatmap: StudyHourCell[] = Array.from(studyCells.values()).sort(
            (a, b) => a.dow - b.dow || a.hour - b.hour
        );

        const avgPerDay = activeDays.size > 0 ? answerRowsCount / activeDays.size : 0;

        const weeklyTrend: WeeklyTrendPoint[] = Array.from(weekBuckets.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([week, bucket]) => {
                const total = bucket.correct + bucket.wrong + bucket.omitted;
                return {
                    week,
                    total,
                    correct: bucket.correct,
                    wrong: bucket.wrong,
                    omitted: bucket.omitted,
                    accuracy: total > 0 ? Math.round((bucket.correct / total) * 100) : 0,
                };
            });

        const scoreDistribution: ScoreBucket[] = [];
        for (let min = 400; min <= 1500; min += 100) {
            const isLast = min === 1500;
            const max = isLast ? 1600 : min + 99;
            const label = isLast ? "1500-1600" : `${min}-${max}`;
            scoreDistribution.push({ label, min, max, count: 0 });
        }
        for (const att of fullLengthAttempts) {
            const score = att.score?.total;
            if (score === undefined) continue;
            const bucket = scoreDistribution.find(
                (b) => score >= b.min && score <= b.max
            );
            if (bucket) bucket.count++;
        }

        const mastery = SkillMasteryCalculator.analyze(weightedAnswers);

        return {
            totalTestsTaken: submittedAttempts.length,
            totalFullLengthTaken: fullLengthAttempts.length,
            totalSectionalTaken: sectionalAttempts.length,
            highestScore,
            latestScore,
            averageScore,
            latestSectionalScore,
            averageSectionalScore,
            questionsAnswered: totalQuestionsAnswered,
            scoreTrend,
            sectionalTrend,
            sectionAccuracy,
            strongestSkills,
            weakestSkills,
            activityHeatmap,
            totals: analyticsTotals,
            byDomain,
            bySkill,
            byDifficulty,
            studyHeatmap,
            avgPerDay,
            weeklyTrend,
            scoreDistribution,
            weakSkills,
            difficultyMisses,
            mastery,
        };
    }

    private static normalizeSection(section: string): "Math" | "Reading and Writing" {
        return section.toLowerCase().includes("math") ? "Math" : "Reading and Writing";
    }

    private static accuracyOf(counts: OutcomeCounts): number {
        const total = counts.correct + counts.wrong + counts.omitted;
        return total > 0 ? Math.round((counts.correct / total) * 100) : 0;
    }

    private static getAttemptScopeQuestions(
        attempt: {
            mode: string;
            sectionalSubject?: string;
            sectionalModule?: number;
        },
        questions: QuestionMeta[]
    ): QuestionMeta[] {
        if (attempt.mode !== "sectional") {
            return questions;
        }
        const targetSection = StatisticsService.normalizeSection(
            attempt.sectionalSubject ?? ""
        );
        return questions.filter(
            (q) =>
                StatisticsService.normalizeSection(q.section) === targetSection &&
                (attempt.sectionalModule === undefined ||
                    q.module === attempt.sectionalModule)
        );
    }

    private static gmt7Shifted(date: Date): Date {
        return new Date(date.getTime() + StatisticsService.GMT7_OFFSET_MS);
    }

    private static gmt7DayKey(date: Date): string {
        const shifted = StatisticsService.gmt7Shifted(date);
        return shifted.toISOString().split("T")[0];
    }

    private static gmt7WeekKey(date: Date): string {
        const shifted = StatisticsService.gmt7Shifted(date);
        const dayOffset = (shifted.getUTCDay() + 6) % 7; // Monday = 0
        const monday = new Date(
            Date.UTC(
                shifted.getUTCFullYear(),
                shifted.getUTCMonth(),
                shifted.getUTCDate() - dayOffset
            )
        );
        return monday.toISOString().split("T")[0];
    }
}
