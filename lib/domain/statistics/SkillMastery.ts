export interface WeightedAnswer {
    section: string;
    domain: string;
    skill: string;
    difficulty: string;
    isCorrect: boolean;
}

export interface SkillMasteryEntry {
    section: string;
    domain: string;
    skill: string;
    correct: number;
    total: number;
    rawAccuracy: number;
    mastery: number;
    weight: number;
    pointGain: number;
}

export interface MasteryProjection {
    projectedTotal: number;
    readingAndWriting: number;
    math: number;
}

export interface MasteryBlock {
    hasData: boolean;
    skills: SkillMasteryEntry[];
    projection: MasteryProjection | null;
}

/**
 * Pure domain calculator for difficulty-weighted skill mastery and score projection.
 * Easy questions carry the most weight so that missing them costs more mastery than
 * missing a hard question; projections map mastery onto the 200-800 SAT section scale.
 */
export class SkillMasteryCalculator {
    private static readonly DIFFICULTY_WEIGHTS: Record<string, number> = {
        easy: 1.0,
        medium: 0.7,
        hard: 0.45,
    };

    private static readonly SCORABLE_SECTIONS = ["Reading and Writing", "Math"];

    public static weightFor(difficulty: string): number {
        const weight = SkillMasteryCalculator.DIFFICULTY_WEIGHTS[difficulty];
        return weight ?? SkillMasteryCalculator.DIFFICULTY_WEIGHTS.medium;
    }

    public static compute(answers: WeightedAnswer[]): SkillMasteryEntry[] {
        const groups = new Map<
            string,
            {
                section: string;
                domain: string;
                skill: string;
                correct: number;
                total: number;
                correctWeight: number;
                weight: number;
            }
        >();

        for (const answer of answers) {
            if (!answer.skill || answer.skill.trim() === "") continue;

            const section = answer.section;
            const domain = answer.domain || "General";
            const key = `${section}|${answer.skill}`;
            const weight = SkillMasteryCalculator.weightFor(answer.difficulty);

            let group = groups.get(key);
            if (!group) {
                group = {
                    section,
                    domain,
                    skill: answer.skill,
                    correct: 0,
                    total: 0,
                    correctWeight: 0,
                    weight: 0,
                };
                groups.set(key, group);
            }

            group.total++;
            group.weight += weight;
            if (answer.isCorrect) {
                group.correct++;
                group.correctWeight += weight;
            }
        }

        return Array.from(groups.values()).map((group) => ({
            section: group.section,
            domain: group.domain,
            skill: group.skill,
            correct: group.correct,
            total: group.total,
            rawAccuracy: group.total > 0 ? group.correct / group.total : 0,
            mastery: group.weight > 0 ? group.correctWeight / group.weight : 0,
            weight: group.weight,
            pointGain: 0,
        }));
    }

    public static project(entries: SkillMasteryEntry[]): MasteryBlock {
        const scorable = entries.filter((entry) =>
            SkillMasteryCalculator.SCORABLE_SECTIONS.includes(entry.section)
        );

        if (scorable.length === 0) {
            return { hasData: false, skills: [], projection: null };
        }

        const readingAndWriting = SkillMasteryCalculator.sectionScore(
            scorable,
            "Reading and Writing"
        );
        const math = SkillMasteryCalculator.sectionScore(scorable, "Math");

        const skills: SkillMasteryEntry[] = scorable.map((entry) => {
            let pointGain = 0;
            if (entry.weight >= 2) {
                const section = entry.section;
                const currentScore = section === "Math" ? math : readingAndWriting;
                const liftedMastery = Math.max(entry.mastery, 0.85);
                const liftedScore = SkillMasteryCalculator.sectionScore(
                    scorable,
                    section,
                    { entry, mastery: liftedMastery }
                );
                pointGain = Math.max(0, liftedScore - currentScore);
            }
            return { ...entry, pointGain };
        });

        skills.sort((a, b) => {
            if (b.pointGain !== a.pointGain) return b.pointGain - a.pointGain;
            return a.mastery - b.mastery;
        });

        return {
            hasData: true,
            skills,
            projection: {
                projectedTotal: readingAndWriting + math,
                readingAndWriting,
                math,
            },
        };
    }

    public static analyze(answers: WeightedAnswer[]): MasteryBlock {
        return SkillMasteryCalculator.project(SkillMasteryCalculator.compute(answers));
    }

    private static sectionScore(
        entries: SkillMasteryEntry[],
        section: string,
        override?: { entry: SkillMasteryEntry; mastery: number }
    ): number {
        const inSection = entries.filter((entry) => entry.section === section);
        if (inSection.length === 0) return 200;

        let weightSum = 0;
        let weightedMasterySum = 0;
        for (const entry of inSection) {
            const mastery =
                override && override.entry.section === entry.section && override.entry.skill === entry.skill
                    ? override.mastery
                    : entry.mastery;
            weightSum += entry.weight;
            weightedMasterySum += entry.weight * mastery;
        }

        if (weightSum <= 0) return 200;

        const meanMastery = weightedMasterySum / weightSum;
        const raw = 200 + 600 * meanMastery;
        const clamped = Math.min(800, Math.max(200, raw));
        return Math.round(clamped / 10) * 10;
    }
}
