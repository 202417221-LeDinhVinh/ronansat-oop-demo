import fs from "fs";
import path from "path";
import crypto from "crypto";
import type { ITestRepository } from "../../application/ports/repositories/ITestRepository";
import type { IQuestionRepository } from "../../application/ports/repositories/IQuestionRepository";
import { Test, Section } from "../../domain/test";
import {
    Question,
    MultipleChoiceQuestion,
    StudentProducedResponseQuestion,
    QuestionDifficulty,
} from "../../domain/question";

export interface RawQuestionOption {
    id: string;
    option_code: string;
    option_text: string;
    display_order: number;
}

export interface RawCorrectOptions {
    option_id: string;
}

export interface RawSprAnswer {
    display_order: number;
    accepted_answer: string;
}

export interface RawQuestion {
    id: string;
    position: number;
    question_type: "multiple_choice" | "spr";
    question_text: string;
    passage: string | null;
    explanation: string;
    difficulty: "easy" | "medium" | "hard";
    points: number;
    domain?: string;
    skill?: string;
    image_url?: string | null;
    question_options?: RawQuestionOption[];
    question_correct_options?: RawCorrectOptions | null;
    question_spr_accepted_answers?: RawSprAnswer[];
}

export interface RawSection {
    name: "Verbal" | "Math" | string;
    module_number: number;
    display_order: number;
    question_count: number;
    time_limit_minutes: number;
    questions: RawQuestion[];
}

export interface RawTest {
    id: string;
    title: string;
    difficulty: string;
    time_limit_minutes: number;
    test_sections: RawSection[];
}

export interface ImportResult {
    test: Test;
    questions: Question[];
}

export interface ImportSummary {
    tests: Test[];
    totalQuestions: number;
    details: {
        testId: string;
        title: string;
        sectionsCount: number;
        questionsCount: number;
    }[];
}

export function getLocalFigureFilename(url: string): string {
    const hash = crypto.createHash("sha256").update(url).digest("hex").slice(0, 16);
    let ext = ".png";
    try {
        const parsed = new URL(url);
        const parsedExt = path.extname(parsed.pathname);
        if (parsedExt && parsedExt.length <= 5) {
            ext = parsedExt;
        }
    } catch {
        // fallback
    }
    return `fig-${hash}${ext}`;
}

export function getLocalFigurePath(url: string): string {
    return `/demo-figures/${getLocalFigureFilename(url)}`;
}

/**
 * Imports the production sample tests (data/prod-sample-tests.json) into whatever
 * persistence the injected repositories point at (Supabase in the current setup).
 *
 * Mapping agreed with the Supabase repositories layer:
 * - SupabaseTestRepository.save(test) upserts only `tests` + `test_sections`
 *   (it does NOT create `test_questions` rows).
 * - SupabaseQuestionRepository.save(question) upserts the question and creates
 *   its `test_questions` link from (question.testId, question.section, question.module).
 *
 * Therefore this importer generates fresh UUIDs for the test, its sections'
 * questions and stores questions FIRST (so the links are created), then stores
 * the Test entity afterwards. The old raw id -> new UUID map is kept in `idMap`.
 */
export class ProdSampleImporter {
    private readonly dataFilePath: string;
    /** Raw (production) id -> newly generated UUID, populated during importTest. */
    private readonly idMap = new Map<string, string>();

    public constructor(
        private readonly testRepo: ITestRepository,
        private readonly questionRepo: IQuestionRepository,
        dataFilePath?: string
    ) {
        this.dataFilePath =
            dataFilePath || path.resolve(process.cwd(), "data", "prod-sample-tests.json");
    }

    /** Snapshot of the raw-id -> UUID map built so far. */
    public getIdMap(): ReadonlyMap<string, string> {
        return new Map(this.idMap);
    }

    public loadRawData(): RawTest[] {
        if (!fs.existsSync(this.dataFilePath)) {
            throw new Error(`Data file not found at: ${this.dataFilePath}`);
        }
        const content = fs.readFileSync(this.dataFilePath, "utf-8");
        return JSON.parse(content) as RawTest[];
    }

    public mapSectionName(name: string): string {
        return name === "Verbal" ? "Reading and Writing" : name;
    }

    public resolveImageUrl(imageUrl?: string | null): string | undefined {
        if (!imageUrl || typeof imageUrl !== "string" || !imageUrl.startsWith("http")) {
            return undefined;
        }
        const hash = crypto.createHash("sha256").update(imageUrl).digest("hex").slice(0, 16);
        let ext = ".png";
        try {
            const parsed = new URL(imageUrl);
            const parsedExt = path.extname(parsed.pathname);
            if (parsedExt && parsedExt.length <= 5) {
                ext = parsedExt;
            }
        } catch {
            // fallback
        }
        return `/demo-figures/fig-${hash}${ext}`;
    }

    /**
     * Maps one raw JSON question to a domain Question entity with a freshly
     * generated UUID. MCQ correctAnswer is the option_text of the correct
     * option; SPR questions carry their accepted answers.
     */
    public mapQuestion(
        rawQ: RawQuestion,
        testId: string,
        sectionName: string,
        moduleNumber: number,
        questionId: string = crypto.randomUUID()
    ): Question {
        const baseProps = {
            id: questionId,
            testId,
            section: sectionName,
            module: moduleNumber,
            questionText: rawQ.question_text,
            passage: rawQ.passage || undefined,
            explanation: rawQ.explanation || "",
            difficulty: (rawQ.difficulty || "medium") as QuestionDifficulty,
            points: rawQ.points || 10,
            domain: rawQ.domain,
            skill: rawQ.skill,
            imageUrl: this.resolveImageUrl(rawQ.image_url),
        };

        if (rawQ.question_type === "spr") {
            const acceptedAnswers = [...(rawQ.question_spr_accepted_answers || [])]
                .sort((a, b) => a.display_order - b.display_order)
                .map((a) => a.accepted_answer);
            return new StudentProducedResponseQuestion({
                ...baseProps,
                acceptedAnswers,
            });
        }

        const sortedOptions = [...(rawQ.question_options || [])].sort(
            (a, b) => a.display_order - b.display_order
        );
        const choices = sortedOptions.map((o) => o.option_text);
        const correctOptId = rawQ.question_correct_options?.option_id;
        const correctOpt = sortedOptions.find((o) => o.id === correctOptId);
        const correctAnswer = correctOpt ? correctOpt.option_text : choices[0] || "";

        return new MultipleChoiceQuestion({
            ...baseProps,
            choices,
            correctAnswer,
        });
    }

    public async importTest(rawTest: RawTest): Promise<ImportResult> {
        const testId = crypto.randomUUID();
        this.idMap.set(rawTest.id, testId);

        const sortedSections = [...rawTest.test_sections].sort(
            (a, b) => a.display_order - b.display_order
        );

        const sections: Section[] = [];
        const questions: Question[] = [];

        for (const rawSec of sortedSections) {
            const sectionName = this.mapSectionName(rawSec.name);
            const sortedQuestions = [...rawSec.questions].sort((a, b) => a.position - b.position);

            for (const rawQ of sortedQuestions) {
                const questionId = crypto.randomUUID();
                this.idMap.set(rawQ.id, questionId);
                questions.push(
                    this.mapQuestion(rawQ, testId, sectionName, rawSec.module_number, questionId)
                );
            }

            sections.push(
                new Section({
                    name: sectionName,
                    module: rawSec.module_number,
                    questionsCount: sortedQuestions.length,
                    timeLimit: rawSec.time_limit_minutes,
                })
            );
        }

        const totalTimeLimit =
            sections.reduce((acc, s) => acc + (s.timeLimit || 0), 0) ||
            rawTest.time_limit_minutes ||
            134;

        const test = new Test({
            id: testId,
            title: rawTest.title,
            timeLimit: totalTimeLimit,
            difficulty: rawTest.difficulty || "medium",
            sections,
            questionIds: questions.map((q) => q.id),
        });

        // Test first: SupabaseTestRepository.save creates the tests row and
        // its test_sections rows. Only then can SupabaseQuestionRepository
        // link each question into its section (test_questions), assigning
        // positions sequentially (max+1) in the order questions were built
        // above (section display order, then ascending position).
        await this.testRepo.save(test);
        for (const question of questions) {
            await this.questionRepo.save(question);
        }

        return { test, questions };
    }

    public async importAll(): Promise<ImportSummary> {
        const rawTests = this.loadRawData();
        const tests: Test[] = [];
        const details: ImportSummary["details"] = [];
        let totalQuestions = 0;

        for (const rawTest of rawTests) {
            const result = await this.importTest(rawTest);
            tests.push(result.test);
            totalQuestions += result.questions.length;
            details.push({
                testId: result.test.id,
                title: result.test.title,
                sectionsCount: result.test.sections.length,
                questionsCount: result.questions.length,
            });
        }

        return {
            tests,
            totalQuestions,
            details,
        };
    }
}
