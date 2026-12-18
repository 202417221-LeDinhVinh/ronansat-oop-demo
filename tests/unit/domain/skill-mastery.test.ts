import { describe, it, expect } from "vitest";
import {
    SkillMasteryCalculator,
    WeightedAnswer,
} from "@/lib/domain/statistics";

function answer(overrides: Partial<WeightedAnswer>): WeightedAnswer {
    return {
        section: "Math",
        domain: "Algebra",
        skill: "Linear equations",
        difficulty: "medium",
        isCorrect: true,
        ...overrides,
    };
}

describe("SkillMasteryCalculator", () => {
    it("weights difficulty so an easy miss hurts more than a hard miss", () => {
        const easyMiss = SkillMasteryCalculator.compute([
            answer({ difficulty: "easy", isCorrect: false }),
            answer({ difficulty: "hard", isCorrect: true }),
        ]);
        const hardMiss = SkillMasteryCalculator.compute([
            answer({ difficulty: "hard", isCorrect: false }),
            answer({ difficulty: "easy", isCorrect: true }),
        ]);

        expect(easyMiss).toHaveLength(1);
        expect(hardMiss).toHaveLength(1);
        expect(easyMiss[0].mastery).toBeCloseTo(0.45 / 1.45, 5);
        expect(hardMiss[0].mastery).toBeCloseTo(1 / 1.45, 5);
        expect(easyMiss[0].mastery).toBeLessThan(hardMiss[0].mastery);
    });

    it("uses medium weight for unknown difficulties and skips answers without skill", () => {
        const entries = SkillMasteryCalculator.compute([
            answer({ difficulty: "impossible" }),
            answer({ skill: "" }),
        ]);

        expect(entries).toHaveLength(1);
        expect(entries[0].weight).toBeCloseTo(0.7, 5);
        expect(entries[0].mastery).toBe(1);
        expect(entries[0].rawAccuracy).toBe(1);
    });

    it("keeps mastery and raw accuracy within [0, 1]", () => {
        const entries = SkillMasteryCalculator.compute([
            answer({ difficulty: "easy", isCorrect: true }),
            answer({ difficulty: "medium", isCorrect: false }),
            answer({ difficulty: "hard", isCorrect: true }),
            answer({ difficulty: "hard", isCorrect: false }),
        ]);

        expect(entries).toHaveLength(1);
        const entry = entries[0];
        expect(entry.mastery).toBeGreaterThanOrEqual(0);
        expect(entry.mastery).toBeLessThanOrEqual(1);
        expect(entry.rawAccuracy).toBeGreaterThanOrEqual(0);
        expect(entry.rawAccuracy).toBeLessThanOrEqual(1);
        expect(entry.correct).toBe(2);
        expect(entry.total).toBe(4);
    });

    it("projects scores within [400, 1600] total and [200, 800] per section", () => {
        const block = SkillMasteryCalculator.analyze([
            answer({ section: "Math", skill: "Algebra", difficulty: "easy", isCorrect: true }),
            answer({
                section: "Reading and Writing",
                domain: "Information and Ideas",
                skill: "Main ideas",
                difficulty: "hard",
                isCorrect: false,
            }),
        ]);

        expect(block.hasData).toBe(true);
        expect(block.projection).not.toBeNull();
        const projection = block.projection!;
        expect(projection.math).toBeGreaterThanOrEqual(200);
        expect(projection.math).toBeLessThanOrEqual(800);
        expect(projection.readingAndWriting).toBeGreaterThanOrEqual(200);
        expect(projection.readingAndWriting).toBeLessThanOrEqual(800);
        expect(projection.projectedTotal).toBeGreaterThanOrEqual(400);
        expect(projection.projectedTotal).toBeLessThanOrEqual(1600);
        expect(projection.projectedTotal).toBe(
            projection.math + projection.readingAndWriting
        );
    });

    it("gives pointGain 0 to skills with total weight below 2", () => {
        const block = SkillMasteryCalculator.analyze([
            answer({ difficulty: "medium", isCorrect: false }),
        ]);

        expect(block.hasData).toBe(true);
        expect(block.skills).toHaveLength(1);
        expect(block.skills[0].weight).toBeLessThan(2);
        expect(block.skills[0].pointGain).toBe(0);
    });

    it("sorts skills by pointGain desc then mastery asc", () => {
        const block = SkillMasteryCalculator.analyze([
            answer({ skill: "Weak skill", difficulty: "easy", isCorrect: false }),
            answer({ skill: "Weak skill", difficulty: "easy", isCorrect: false }),
            answer({ skill: "Strong skill", difficulty: "easy", isCorrect: true }),
            answer({ skill: "Strong skill", difficulty: "easy", isCorrect: true }),
        ]);

        expect(block.skills.map((s) => s.skill)).toEqual(["Weak skill", "Strong skill"]);
        expect(block.skills[0].pointGain).toBeGreaterThan(0);
        expect(block.skills[1].pointGain).toBe(0);
    });

    it("returns hasData false and no projection for empty input", () => {
        const block = SkillMasteryCalculator.analyze([]);

        expect(block.hasData).toBe(false);
        expect(block.projection).toBeNull();
        expect(block.skills).toEqual([]);
    });
});
