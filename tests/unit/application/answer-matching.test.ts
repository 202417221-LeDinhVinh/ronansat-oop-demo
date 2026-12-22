import { describe, it, expect } from "vitest";
import { resolveChoiceIndex } from "@/lib/utils/answerMatching";

describe("resolveChoiceIndex", () => {
    const choices = [
        "It emphasizes the speaker's surprise.",
        "It contrasts two historical eras.",
        "It introduces an unrelated anecdote.",
        "It summarizes the main argument.",
    ];

    it("matches full choice text exactly and case-insensitively", () => {
        expect(resolveChoiceIndex("It contrasts two historical eras.", choices)).toBe(1);
        expect(resolveChoiceIndex("  it summarizes the main argument. ", choices)).toBe(3);
    });

    it("matches option letters A-D", () => {
        expect(resolveChoiceIndex("A", choices)).toBe(0);
        expect(resolveChoiceIndex("b", choices)).toBe(1);
        expect(resolveChoiceIndex("C", choices)).toBe(2);
        expect(resolveChoiceIndex("D", choices)).toBe(3);
    });

    it("matches choice_n codes", () => {
        expect(resolveChoiceIndex("choice_0", choices)).toBe(0);
        expect(resolveChoiceIndex("choice_2", choices)).toBe(2);
    });

    it("returns -1 for omitted, empty, or unmatched strings", () => {
        expect(resolveChoiceIndex(undefined, choices)).toBe(-1);
        expect(resolveChoiceIndex("", choices)).toBe(-1);
        expect(resolveChoiceIndex("Incorrect Answer", choices)).toBe(-1);
        expect(resolveChoiceIndex("E", choices)).toBe(-1);
        expect(resolveChoiceIndex("choice_5", choices)).toBe(-1);
    });
});
