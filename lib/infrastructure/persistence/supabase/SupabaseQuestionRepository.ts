import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseRepository } from "./SupabaseRepository";
import { IQuestionRepository } from "../../../application/ports/repositories/IQuestionRepository";
import {
    Question,
    QuestionFactory,
    MultipleChoiceQuestion,
    StudentProducedResponseQuestion,
} from "../../../domain/question";
import { PersistenceError } from "../../../domain/shared/DomainError";
import {
    isUuid,
    throwOnError,
    toDomainSectionName,
    toSectionEnum,
    type SectionEnum,
} from "./mappers";

interface QuestionRow {
    id: string;
    question_type: string;
    question_text: string;
    passage: string | null;
    explanation: string | null;
    difficulty: string;
    points: number;
    domain: string | null;
    skill: string | null;
    image_url: string | null;
    created_at: string;
    updated_at: string;
}

interface OptionRow {
    id: string;
    question_id: string;
    option_code: string;
    option_text: string;
    display_order: number;
}

interface SprAnswerRow {
    id: string;
    question_id: string;
    accepted_answer: string;
    created_at: string;
}

interface TestQuestionLinkRow {
    test_section_id: string;
    question_id: string;
    position: number;
    created_at: string;
}

interface SectionContext {
    testId: string;
    sectionEnum: SectionEnum;
    module: number;
    position: number;
}

/**
 * Concrete Supabase Repository for Questions.
 * Maps Question entities to `questions` + `question_options` /
 * `question_correct_options` / `question_spr_accepted_answers` +
 * `test_questions` (the link that gives a question its test/section/module
 * context).
 *
 * A question may be linked into several tests; the domain entity carries a
 * single (testId, section, module) context, so loads pick the earliest
 * test_questions link (by created_at) — except findByTestId /
 * findBySectionAndModule, which use the link of the requested test/section.
 */
export class SupabaseQuestionRepository
    extends SupabaseRepository<Question, QuestionRow>
    implements IQuestionRepository
{
    protected readonly table = "questions";

    public constructor(client?: SupabaseClient) {
        super(client);
    }

    /**
     * Synchronous mapping without relation context; only used to satisfy the
     * base-class contract. Real loads go through buildQuestions(), which
     * hydrates options/correct answers and the test context.
     */
    protected toEntity(row: QuestionRow): Question {
        return QuestionFactory.fromPersistence({
            id: row.id,
            testId: "",
            section: "Reading and Writing",
            module: 1,
            questionText: row.question_text,
            passage: row.passage ?? undefined,
            explanation: row.explanation ?? "",
            difficulty: row.difficulty,
            points: Number(row.points),
            domain: row.domain ?? undefined,
            skill: row.skill ?? undefined,
            imageUrl: row.image_url ?? undefined,
            questionType: row.question_type === "SPR" ? "spr" : "multiple_choice",
        });
    }

    protected toRow(entity: Question): Record<string, unknown> {
        return {
            id: isUuid(entity.id) ? entity.id : randomUUID(),
            question_type:
                entity instanceof StudentProducedResponseQuestion ? "SPR" : "MCQ",
            question_text: entity.questionText,
            passage: entity.passage ?? null,
            explanation: entity.explanation,
            difficulty: entity.difficulty,
            points: entity.points,
            domain: entity.domain ?? null,
            skill: entity.skill ?? null,
            image_url: entity.imageUrl ?? null,
        };
    }

    private buildQuestion(
        row: QuestionRow,
        context: SectionContext,
        options: OptionRow[],
        correctOptionId: string | undefined,
        sprAnswers: SprAnswerRow[],
    ): Question {
        const sortedOptions = [...options].sort(
            (a, b) => a.display_order - b.display_order,
        );
        const choices = sortedOptions.map((o) => o.option_text);
        const correctOption = sortedOptions.find((o) => o.id === correctOptionId);

        const sortedSpr = [...sprAnswers].sort((a, b) =>
            a.created_at.localeCompare(b.created_at),
        );

        return QuestionFactory.fromPersistence({
            id: row.id,
            testId: context.testId,
            section: toDomainSectionName(context.sectionEnum),
            module: context.module,
            questionText: row.question_text,
            passage: row.passage ?? undefined,
            choices,
            // MCQ correctAnswer is the option_text of the correct option
            // (MultipleChoiceQuestion.isCorrect accepts text and letter).
            correctAnswer: correctOption?.option_text ?? choices[0] ?? "",
            acceptedAnswers: sortedSpr.map((a) => a.accepted_answer),
            explanation: row.explanation ?? "",
            difficulty: row.difficulty,
            points: Number(row.points),
            domain: row.domain ?? undefined,
            skill: row.skill ?? undefined,
            imageUrl: row.image_url ?? undefined,
            questionType: row.question_type === "SPR" ? "spr" : "multiple_choice",
        });
    }

    /**
     * Hydrate question rows with options/correct answers and the supplied
     * per-question context (section/module/test of a specific link).
     */
    private async buildQuestions(
        rows: QuestionRow[],
        contexts: Map<string, SectionContext>,
    ): Promise<Question[]> {
        if (rows.length === 0) {
            return [];
        }
        const questionIds = rows.map((r) => r.id);

        const { data: options, error: optionsError } = await this.client
            .from("question_options")
            .select("*")
            .in("question_id", questionIds)
            .order("display_order", { ascending: true });
        throwOnError("buildQuestions:options", optionsError);

        const { data: correctRows, error: correctError } = await this.client
            .from("question_correct_options")
            .select("question_id, option_id")
            .in("question_id", questionIds);
        throwOnError("buildQuestions:correctOptions", correctError);

        const { data: sprRows, error: sprError } = await this.client
            .from("question_spr_accepted_answers")
            .select("*")
            .in("question_id", questionIds)
            .order("created_at", { ascending: true });
        throwOnError("buildQuestions:sprAnswers", sprError);

        const optionsByQuestion = new Map<string, OptionRow[]>();
        for (const option of (options ?? []) as OptionRow[]) {
            const list = optionsByQuestion.get(option.question_id) ?? [];
            list.push(option);
            optionsByQuestion.set(option.question_id, list);
        }

        const correctByQuestion = new Map<string, string>();
        for (const correct of correctRows ?? []) {
            correctByQuestion.set(
                correct.question_id as string,
                correct.option_id as string,
            );
        }

        const sprByQuestion = new Map<string, SprAnswerRow[]>();
        for (const spr of (sprRows ?? []) as SprAnswerRow[]) {
            const list = sprByQuestion.get(spr.question_id) ?? [];
            list.push(spr);
            sprByQuestion.set(spr.question_id, list);
        }

        return rows.map((row) => {
            const context = contexts.get(row.id) ?? {
                testId: "",
                sectionEnum: "READING_WRITING" as SectionEnum,
                module: 1,
                position: 0,
            };
            return this.buildQuestion(
                row,
                context,
                optionsByQuestion.get(row.id) ?? [],
                correctByQuestion.get(row.id),
                sprByQuestion.get(row.id) ?? [],
            );
        });
    }

    /**
     * Resolve the (earliest) test context for each question id from
     * test_questions -> test_sections.
     */
    private async contextsForQuestions(
        questionIds: string[],
    ): Promise<Map<string, SectionContext>> {
        const contexts = new Map<string, SectionContext>();
        if (questionIds.length === 0) {
            return contexts;
        }

        const { data: links, error: linksError } = await this.client
            .from("test_questions")
            .select("test_section_id, question_id, position, created_at")
            .in("question_id", questionIds)
            .order("created_at", { ascending: true });
        throwOnError("contextsForQuestions:links", linksError);

        const linkRows = (links ?? []) as unknown as TestQuestionLinkRow[];
        const sectionIds = Array.from(new Set(linkRows.map((l) => l.test_section_id)));
        if (sectionIds.length === 0) {
            return contexts;
        }

        const { data: sections, error: sectionsError } = await this.client
            .from("test_sections")
            .select("id, test_id, section_name, module_number")
            .in("id", sectionIds);
        throwOnError("contextsForQuestions:sections", sectionsError);

        const sectionById = new Map(
            ((sections ?? []) as Array<{
                id: string;
                test_id: string;
                section_name: string;
                module_number: number;
            }>).map((s) => [s.id, s]),
        );

        for (const link of linkRows) {
            if (contexts.has(link.question_id)) {
                continue; // earliest link wins (rows are created_at-ordered)
            }
            const section = sectionById.get(link.test_section_id);
            if (!section) {
                continue;
            }
            contexts.set(link.question_id, {
                testId: section.test_id,
                sectionEnum: section.section_name as SectionEnum,
                module: section.module_number,
                position: link.position,
            });
        }

        return contexts;
    }

    private async fetchQuestionRows(ids: string[]): Promise<QuestionRow[]> {
        const validIds = ids.filter(isUuid);
        if (validIds.length === 0) {
            return [];
        }
        const { data, error } = await this.client
            .from("questions")
            .select("*")
            .in("id", validIds);
        throwOnError("fetchQuestionRows", error);
        return (data ?? []) as QuestionRow[];
    }

    private async loadByIds(ids: string[]): Promise<Question[]> {
        const rows = await this.fetchQuestionRows(ids);
        const contexts = await this.contextsForQuestions(rows.map((r) => r.id));
        return this.buildQuestions(rows, contexts);
    }

    public override async findById(id: string): Promise<Question | null> {
        if (!isUuid(id)) {
            return null;
        }
        try {
            const found = await this.loadByIds([id]);
            return found[0] ?? null;
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findById", error);
        }
    }

    public async findByIds(ids: string[]): Promise<Question[]> {
        try {
            return await this.loadByIds(ids);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findByIds", error);
        }
    }

    public async findByTestId(testId: string): Promise<Question[]> {
        if (!isUuid(testId)) return [];
        try {
            const { data: sections, error: sectionsError } = await this.client
                .from("test_sections")
                .select("id, section_name, module_number")
                .eq("test_id", testId);
            throwOnError("findByTestId:sections", sectionsError);

            const sectionRows =
                (sections ?? []) as Array<{
                    id: string;
                    section_name: string;
                    module_number: number;
                }>;
            if (sectionRows.length === 0) {
                return [];
            }

            const sectionIds = sectionRows.map((s) => s.id);
            const { data: links, error: linksError } = await this.client
                .from("test_questions")
                .select("test_section_id, question_id, position, created_at")
                .in("test_section_id", sectionIds)
                .order("position", { ascending: true });
            throwOnError("findByTestId:links", linksError);

            const linkRows = (links ?? []) as unknown as TestQuestionLinkRow[];
            const sectionById = new Map(sectionRows.map((s) => [s.id, s]));

            const contexts = new Map<string, SectionContext>();
            const orderedQuestionIds: string[] = [];
            for (const link of linkRows) {
                const section = sectionById.get(link.test_section_id);
                if (!section) continue;
                if (!contexts.has(link.question_id)) {
                    contexts.set(link.question_id, {
                        testId,
                        sectionEnum: section.section_name as SectionEnum,
                        module: section.module_number,
                        position: link.position,
                    });
                    orderedQuestionIds.push(link.question_id);
                }
            }

            const rows = await this.fetchQuestionRows(orderedQuestionIds);
            const questions = await this.buildQuestions(rows, contexts);
            const byId = new Map(questions.map((q) => [q.id, q]));
            return orderedQuestionIds
                .map((qid) => byId.get(qid))
                .filter((q): q is Question => !!q)
                .sort((a, b) => {
                    const contextA = contexts.get(a.id);
                    const contextB = contexts.get(b.id);
                    const moduleDiff =
                        (contextA?.module ?? 0) - (contextB?.module ?? 0);
                    if (moduleDiff !== 0) return moduleDiff;
                    return (contextA?.position ?? 0) - (contextB?.position ?? 0);
                });
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findByTestId", error);
        }
    }

    public async findBySectionAndModule(
        testId: string,
        section: string,
        module: number,
    ): Promise<Question[]> {
        if (!isUuid(testId)) return [];
        try {
            const sectionEnum = toSectionEnum(section);
            const { data: sectionRow, error: sectionError } = await this.client
                .from("test_sections")
                .select("id")
                .eq("test_id", testId)
                .eq("section_name", sectionEnum)
                .eq("module_number", module)
                .maybeSingle();
            throwOnError("findBySectionAndModule:section", sectionError);
            if (!sectionRow) {
                return [];
            }

            const { data: links, error: linksError } = await this.client
                .from("test_questions")
                .select("question_id, position")
                .eq("test_section_id", sectionRow.id as string)
                .order("position", { ascending: true });
            throwOnError("findBySectionAndModule:links", linksError);

            const linkRows = (links ?? []) as Array<{
                question_id: string;
                position: number;
            }>;
            const questionIds = linkRows.map((l) => l.question_id);
            const contexts = new Map<string, SectionContext>();
            for (const link of linkRows) {
                contexts.set(link.question_id, {
                    testId,
                    sectionEnum,
                    module,
                    position: link.position,
                });
            }
            const rows = await this.fetchQuestionRows(questionIds);
            const questions = await this.buildQuestions(rows, contexts);
            const byId = new Map(questions.map((q) => [q.id, q]));
            return questionIds
                .map((qid) => byId.get(qid))
                .filter((q): q is Question => !!q);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findBySectionAndModule", error);
        }
    }

    public override async save(entity: Question): Promise<Question> {
        // Resolve the target section FIRST so a missing section fails fast
        // (PersistenceError) without leaving half-written question rows.
        // The section row itself must already exist (created by the test
        // aggregate save) — this repository never invents sections.
        let sectionId: string | undefined;
        if (isUuid(entity.testId)) {
            const sectionEnum = toSectionEnum(entity.section);
            const { data: sectionRow, error: sectionError } = await this.client
                .from("test_sections")
                .select("id")
                .eq("test_id", entity.testId)
                .eq("section_name", sectionEnum)
                .eq("module_number", entity.module)
                .maybeSingle();
            throwOnError("save:findSection", sectionError);
            if (!sectionRow) {
                throw PersistenceError.wrap(
                    "saveQuestionLink",
                    new Error(
                        `No test section (${sectionEnum} module ${entity.module}) found for test ${entity.testId}`,
                    ),
                );
            }
            sectionId = sectionRow.id as string;
        }

        try {
            const row = this.toRow(entity);
            const questionId = row.id as string;

            const { error: upsertError } = await this.client
                .from("questions")
                .upsert(row);
            throwOnError("save:upsertQuestion", upsertError);

            // Replace the question's answer payload wholesale (same
            // aggregate-rewrite semantics as the old Mongo save). Note:
            // deleting options that attempt_answers still references is
            // blocked by the schema's RESTRICT FK and surfaces as a
            // PersistenceError.
            const { error: deleteCorrectError } = await this.client
                .from("question_correct_options")
                .delete()
                .eq("question_id", questionId);
            throwOnError("save:deleteCorrectOptions", deleteCorrectError);

            const { error: deleteSprError } = await this.client
                .from("question_spr_accepted_answers")
                .delete()
                .eq("question_id", questionId);
            throwOnError("save:deleteSprAnswers", deleteSprError);

            const { error: deleteOptionsError } = await this.client
                .from("question_options")
                .delete()
                .eq("question_id", questionId);
            throwOnError("save:deleteOptions", deleteOptionsError);

            if (entity instanceof MultipleChoiceQuestion) {
                const optionRows = entity.choices.map((choice, index) => ({
                    id: randomUUID(),
                    question_id: questionId,
                    option_code: String.fromCharCode(65 + index),
                    option_text: choice,
                    display_order: index + 1,
                }));

                if (optionRows.length > 0) {
                    const { error: insertOptionsError } = await this.client
                        .from("question_options")
                        .insert(optionRows);
                    throwOnError("save:insertOptions", insertOptionsError);

                    const correctText = entity.correctAnswer.trim().toLowerCase();
                    const correctRow =
                        optionRows.find(
                            (o) => o.option_text.trim().toLowerCase() === correctText,
                        ) ??
                        // Fallback: correctAnswer given as a letter (A/B/C/D).
                        optionRows.find(
                            (o) =>
                                o.option_code.toLowerCase() === correctText &&
                                correctText.length === 1,
                        );

                    if (correctRow) {
                        const { error: insertCorrectError } = await this.client
                            .from("question_correct_options")
                            .insert({
                                question_id: questionId,
                                option_id: correctRow.id,
                            });
                        throwOnError(
                            "save:insertCorrectOption",
                            insertCorrectError,
                        );
                    }
                }
            } else if (entity instanceof StudentProducedResponseQuestion) {
                const sprRows = entity.acceptedAnswers.map((answer) => ({
                    question_id: questionId,
                    accepted_answer: answer,
                }));
                if (sprRows.length > 0) {
                    const { error: insertSprError } = await this.client
                        .from("question_spr_accepted_answers")
                        .insert(sprRows);
                    throwOnError("save:insertSprAnswers", insertSprError);
                }
            }

            if (sectionId) {
                // A question has exactly one aggregate link in this app:
                // drop every previous test_questions row, then append at
                // the end of the target section.
                const { error: deleteLinksError } = await this.client
                    .from("test_questions")
                    .delete()
                    .eq("question_id", questionId);
                throwOnError("save:deleteLinks", deleteLinksError);

                const { data: lastLink, error: lastLinkError } = await this.client
                    .from("test_questions")
                    .select("position")
                    .eq("test_section_id", sectionId)
                    .order("position", { ascending: false })
                    .limit(1)
                    .maybeSingle();
                throwOnError("save:lastPosition", lastLinkError);

                const nextPosition = ((lastLink?.position as number) ?? 0) + 1;
                const { error: insertLinkError } = await this.client
                    .from("test_questions")
                    .insert({
                        test_section_id: sectionId,
                        question_id: questionId,
                        position: nextPosition,
                    });
                throwOnError("save:insertLink", insertLinkError);
            }

            const reloaded = await this.findById(questionId);
            return reloaded ?? entity;
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("save", error);
        }
    }

    public override async count(): Promise<number> {
        return super.count();
    }
}
