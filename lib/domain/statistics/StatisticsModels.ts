import type { MasteryBlock } from "./SkillMastery";

export interface ScoreTrendPoint {
    attemptId: string;
    testTitle: string;
    date: string;
    score: number;
    mode: "full_length" | "sectional";
}

export interface SectionalScorePoint {
    attemptId: string;
    testTitle: string;
    section: string;
    module?: number;
    date: string;
    score: number; // 200-800
}

export interface SectionAccuracy {
    section: string;
    correct: number;
    total: number;
    percentage: number;
}

export interface SkillAccuracy {
    domain: string;
    skill: string;
    correct: number;
    total: number;
    percentage: number;
}

export interface ActivityHeatmapItem {
    date: string; // YYYY-MM-DD
    count: number;
}

export interface SkillPerformance {
    domain: string;
    skill: string;
    accuracy: number;
    questionsAnswered: number;
}

export interface CategoryStat {
    label: string;
    section?: string;
    domain?: string;
    correct: number;
    wrong: number;
    omitted: number;
    total: number;
    accuracy: number;
}

export interface AnalyticsTotals {
    answered: number;
    correct: number;
    wrong: number;
    omitted: number;
    totalQuestions: number;
    accuracy: number;
}

export interface StudyHourCell {
    dow: number;
    hour: number;
    count: number;
}

export interface WeeklyTrendPoint {
    week: string;
    total: number;
    correct: number;
    wrong: number;
    omitted: number;
    accuracy: number;
}

export interface ScoreBucket {
    label: string;
    min: number;
    max: number;
    count: number;
}

export interface WeakSkillRow {
    section: string;
    domain: string;
    skill: string;
    total: number;
    correct: number;
    wrong: number;
    omitted: number;
}

export interface DifficultyMissRow {
    difficulty: string;
    total: number;
    wrong: number;
    omitted: number;
}

export interface StatisticsSnapshot {
    totalTestsTaken: number;
    totalFullLengthTaken: number;
    totalSectionalTaken: number;
    highestScore: number;
    latestScore: number;
    averageScore: number;
    latestSectionalScore?: number;
    averageSectionalScore?: number;
    questionsAnswered: number;
    scoreTrend: ScoreTrendPoint[];
    sectionalTrend: SectionalScorePoint[];
    sectionAccuracy: SectionAccuracy[];
    strongestSkills: SkillPerformance[];
    weakestSkills: SkillPerformance[];
    activityHeatmap: ActivityHeatmapItem[];
    totals: AnalyticsTotals;
    byDomain: CategoryStat[];
    bySkill: CategoryStat[];
    byDifficulty: CategoryStat[];
    studyHeatmap: StudyHourCell[];
    avgPerDay: number;
    weeklyTrend: WeeklyTrendPoint[];
    scoreDistribution: ScoreBucket[];
    weakSkills: WeakSkillRow[];
    difficultyMisses: DifficultyMissRow[];
    mastery: MasteryBlock;
}
