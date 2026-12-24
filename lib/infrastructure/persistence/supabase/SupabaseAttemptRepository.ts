import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseRepository } from "./SupabaseRepository";
import { IAttemptRepository } from "../../../application/ports/repositories/IAttemptRepository";
import { Attempt, AnswerRecord } from "../../../domain/attempt";
import { ScaledScore } from "../../../domain/scoring";
import { PersistenceError } from "../../../domain/shared/DomainError";
import {
    isUuid,
    parseDate,
    throwOnError,
    toDomainSectionName,
    toSectionEnum,
} from "./mappers";

interface AttemptRow {
    id: string;
    user_id: string;
    test_id: string;
    submitted_at: string | null;
    total_score: number | null;
    reading_score: number | null;
    math_score: number | null;
    mode: string;
    sectional_section_name: string | null;
    sectional_module_number: number | null;
    created_at: string;
}

interface AnswerRow {
    id: string;
    attempt_id: string;
    test_id: string;
    test_section_id: string;
    question_id: string;
    selected_option_id: string | null;
    text_answer: string | null;
    is_correct: boolean | null;
    created_at: string;
}

/**
 * Concrete Supabase Repository for Attempts.
 * Maps the Attempt aggregate to `test_attempts` + `attempt_answers`:
 * one answers row per AnswerRecord, with test_id/test_section_id resolved
 * through `test_questions` so the composite FKs (see the OTAS schema) can
 * enforce that an answer only references questions of the attempted test.
 * Raw correct counts and totalQuestions are not stored columns; they are
 * recomputed on load from the saved answers and the test's question links,
 * exactly as the scoring strategies originally produced them.
 */
export class SupabaseAttemptRepository
    extends SupabaseRepository<Attempt, AttemptRow>
    implements IAttemptRepository
{
    protected readonly table = "test_attempts";

    public constructor(client?: SupabaseClient) {
        super(client);
    }

    protected toEntity(row: AttemptRow): Attempt {
        // Synchronous fallback (base contract): aggregate hydration with
        // answers/scores happens in findById/findByUserId/findRecentByUserId.
        return new Attempt({
            id: row.id,
            userId: row.user_id,
            testId: row.test_id,
            mode: row.mode === "sectional" ? "sectional" : "full_length",
            sectionalSubject: row.sectional_section_name
                ? toDomainSectionName(row.sectional_section_name)
                : undefined,
            sectionalModule: row.sectional_module_number ?? undefined,
            status: row.submitted_at ? "submitted" : "in_progress",
            startedAt: parseDate(row.created_at),
            submittedAt: parseDate(row.submitted_at),
        });
    }

    protected toRow(entity: Attempt): Record<string, unknown> {
        const score = entity.score;
        const sectional = entity.mode === "sectional";
        return {
            id: isUuid(entity.id) ? entity.id : randomUUID(),
            user_id: entity.userId,
            test_id: entity.testId,
            submitted_at:
                entity.status === "submitted" && entity.submittedAt
                    ? entity.submittedAt.toISOString()
                    : null,
            total_score: score && !sectional ? score.total : null,
            reading_score: score?.sectionScores.readingAndWriting ?? null,
            math_score: score?.sectionScores.math ?? null,
            mode: entity.mode,
            sectional_section_name: sectional && entity.sectionalSubject
                ? toSectionEnum(entity.sectionalSubject)
                : null,
            sectional_module_number: sectional
                ? entity.sectionalModule ?? null
                : null,
        };
    }

    /** question_id -> test_section_id for every question of one test. */
    private async loadQuestionSections(
        testId: string,
    ): Promise<Map<string, string>> {
        const { data: sections, error: sectionsError } = await this.client
            .from("test_sections")
            .select("id")
            .eq("test_id", testId);
        throwOnError("save:loadSections", sectionsError);
        const sectionIds = ((sections ?? []) as { id: string }[]).map((s) => s.id);
        const byQuestion = new Map<string, string>();
        if (sectionIds.length === 0) {
            return byQuestion;
        }
        const { data: links, error: linksError } = await this.client
            .from("test_questions")
            .select("test_section_id, question_id")
            .in("test_section_id", sectionIds);
        throwOnError("save:loadQuestionLinks", linksError);
        for (const link of links ?? []) {
            byQuestion.set(
                link.question_id as string,
                link.test_section_id as string,
            );
        }
        return byQuestion;
    }

    private async buildAttempt(row: AttemptRow): Promise<Attempt> {
        const { data: answerRows, error: answersError } = await this.client
            .from("attempt_answers")
            .select("*")
            .eq("attempt_id", row.id)
            .order("created_at", { ascending: true });
        throwOnError("buildAttempt:loadAnswers", answersError);
        const answers = (answerRows ?? []) as AnswerRow[];

        // MCQ userAnswer is stored as the selected option; the web client
        // sends/compares option *text*, so reconstruct the text here.
        const selectedIds = answers
            .map((a) => a.selected_option_id)
            .filter((id): id is string => !!id);
        const optionTextById = new Map<string, string>();
        if (selectedIds.length > 0) {
            const { data: options, error: optionsError } = await this.client
                .from("question_options")
                .select("id, option_text")
                .in("id", selectedIds);
            throwOnError("buildAttempt:loadOptions", optionsError);
            for (const opt of options ?? []) {
                optionTextById.set(opt.id as string, opt.option_text as string);
            }
        }

        const answerRecords = answers.map(
            (a) =>
                new AnswerRecord(
                    a.question_id,
                    a.selected_option_id
                        ? optionTextById.get(a.selected_option_id) ?? ""
                        : a.text_answer ?? "",
                    a.is_correct ?? false,
                    parseDate(a.created_at),
                ),
        );

        const score = await this.buildScore(row, answers);

        return new Attempt({
            id: row.id,
            userId: row.user_id,
            testId: row.test_id,
            mode: row.mode === "sectional" ? "sectional" : "full_length",
            sectionalSubject: row.sectional_section_name
                ? toDomainSectionName(row.sectional_section_name)
                : undefined,
            sectionalModule: row.sectional_module_number ?? undefined,
            status: row.submitted_at ? "submitted" : "in_progress",
            answers: answerRecords,
            score,
            startedAt: parseDate(row.created_at),
            submittedAt: parseDate(row.submitted_at),
        });
    }

    private async buildScore(
        row: AttemptRow,
        answers: AnswerRow[],
    ): Promise<ScaledScore | undefined> {
        const hasAnyScore =
            row.total_score !== null ||
            row.reading_score !== null ||
            row.math_score !== null;
        if (!row.submitted_at || !hasAnyScore) {
            return undefined;
        }

        const sectional = row.mode === "sectional";

        // Raw correct counts grouped by the section each answer belongs to.
        const sectionIds = Array.from(new Set(answers.map((a) => a.test_section_id)));
        const sectionNameById = new Map<string, string>();
        if (sectionIds.length > 0) {
            const { data: sections, error: sectionsError } = await this.client
                .from("test_sections")
                .select("id, section_name")
                .in("id", sectionIds);
            throwOnError("buildScore:loadSections", sectionsError);
            for (const s of sections ?? []) {
                sectionNameById.set(s.id as string, s.section_name as string);
            }
        }

        let rwCorrect = 0;
        let mathCorrect = 0;
        let totalCorrect = 0;
        for (const a of answers) {
            if (!a.is_correct) continue;
            totalCorrect++;
            if (sectionNameById.get(a.test_section_id) === "MATH") {
                mathCorrect++;
            } else {
                rwCorrect++;
            }
        }

        // totalQuestions: all questions of the test, or only the sectional
        // section's questions for a sectional attempt.
        let totalQuestions = answers.length;
        {
            const { data: sections, error: sectionsError } = await this.client
                .from("test_sections")
                .select("id")
                .eq("test_id", row.test_id);
            throwOnError("buildScore:loadTestSections", sectionsError);
            let sectionIdsForTest = ((sections ?? []) as { id: string }[]).map(
                (s) => s.id,
            );
            if (sectional && row.sectional_section_name && row.sectional_module_number) {
                const { data: one, error: oneError } = await this.client
                    .from("test_sections")
                    .select("id")
                    .eq("test_id", row.test_id)
                    .eq("section_name", row.sectional_section_name)
                    .eq("module_number", row.sectional_module_number);
                throwOnError("buildScore:loadSectionalSection", oneError);
                sectionIdsForTest = ((one ?? []) as { id: string }[]).map((s) => s.id);
            }
            if (sectionIdsForTest.length > 0) {
                const { count, error: countError } = await this.client
                    .from("test_questions")
                    .select("*", { count: "exact", head: true })
                    .in("test_section_id", sectionIdsForTest);
                throwOnError("buildScore:countQuestions", countError);
                totalQuestions = count ?? totalQuestions;
            }
        }

        if (sectional) {
            const math = row.sectional_section_name === "MATH";
            return new ScaledScore({
                total: (math ? row.math_score : row.reading_score) ?? 0,
                sectionScores: math
                    ? { math: row.math_score ?? undefined }
                    : { readingAndWriting: row.reading_score ?? undefined },
                rawCorrectCounts: math
                    ? { math: mathCorrect, total: totalCorrect }
                    : { readingAndWriting: rwCorrect, total: totalCorrect },
                totalQuestions,
                isSectional: true,
            });
        }

        return new ScaledScore({
            total: row.total_score ?? 0,
            sectionScores: {
                readingAndWriting: row.reading_score ?? undefined,
                math: row.math_score ?? undefined,
            },
            rawCorrectCounts: {
                readingAndWriting: rwCorrect,
                math: mathCorrect,
                total: totalCorrect,
            },
            totalQuestions,
            isSectional: false,
        });
    }

    public override async findById(id: string): Promise<Attempt | null> {
        if (!isUuid(id)) {
            return null;
        }
        try {
            const { data, error } = await this.client
                .from("test_attempts")
                .select("*")
                .eq("id", id)
                .maybeSingle();
            throwOnError("findById", error);
            if (!data) {
                return null;
            }
            return await this.buildAttempt(data as AttemptRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findById", error);
        }
    }

    public override async save(entity: Attempt): Promise<Attempt> {
        try {
            const row = this.toRow(entity);
            const attemptId = row.id as string;

            const { error: upsertError } = await this.client
                .from("test_attempts")
                .upsert(row);
            throwOnError("save:upsertAttempt", upsertError);

            // Replace the answer set wholesale (like saving the aggregate
            // document before): simpler and always consistent with entity.
            const { error: deleteError } = await this.client
                .from("attempt_answers")
                .delete()
                .eq("attempt_id", attemptId);
            throwOnError("save:deleteAnswers", deleteError);

            if (entity.answers.length > 0) {
                const sectionByQuestion = await this.loadQuestionSections(
                    entity.testId,
                );
                const questionIds = entity.answers.map((a) => a.questionId);

                const { data: questionRows, error: questionsError } =
                    await this.client
                        .from("questions")
                        .select("id, question_type")
                        .in("id", questionIds);
                throwOnError("save:loadQuestions", questionsError);
                const typeByQuestion = new Map<string, string>();
                for (const q of questionRows ?? []) {
                    typeByQuestion.set(q.id as string, q.question_type as string);
                }

                const { data: optionRows, error: optionsError } = await this.client
                    .from("question_options")
                    .select("id, question_id, option_code, option_text")
                    .in("question_id", questionIds);
                throwOnError("save:loadOptions", optionsError);
                const optionsByQuestion = new Map<
                    string,
                    { id: string; code: string; text: string }[]
                >();
                for (const opt of optionRows ?? []) {
                    const qid = opt.question_id as string;
                    const list = optionsByQuestion.get(qid) ?? [];
                    list.push({
                        id: opt.id as string,
                        code: opt.option_code as string,
                        text: opt.option_text as string,
                    });
                    optionsByQuestion.set(qid, list);
                }

                const rows = entity.answers.map((a) => {
                    const sectionId = sectionByQuestion.get(a.questionId);
                    if (!sectionId) {
                        throw new Error(
                            `Question ${a.questionId} does not belong to test ${entity.testId}`,
                        );
                    }
                    const isMcq = typeByQuestion.get(a.questionId) === "MCQ";
                    const trimmed = a.userAnswer.trim();
                    let selectedOptionId: string | null = null;
                    let textAnswer: string | null = null;
                    if (trimmed !== "") {
                        if (isMcq) {
                            const options = optionsByQuestion.get(a.questionId) ?? [];
                            const byText = options.find(
                                (o) => o.text.trim().toLowerCase() === trimmed.toLowerCase(),
                            );
                            const byCode =
                                byText ??
                                options.find(
                                    (o) => o.code.toUpperCase() === trimmed.toUpperCase(),
                                );
                            selectedOptionId = byCode?.id ?? null;
                            if (!selectedOptionId) {
                                textAnswer = a.userAnswer;
                            }
                        } else {
                            textAnswer = a.userAnswer;
                        }
                    }
                    return {
                        id: randomUUID(),
                        attempt_id: attemptId,
                        test_id: entity.testId,
                        test_section_id: sectionId,
                        question_id: a.questionId,
                        selected_option_id: selectedOptionId,
                        text_answer: textAnswer,
                        is_correct: a.isCorrect,
                        created_at: a.answeredAt.toISOString(),
                    };
                });

                const { error: insertError } = await this.client
                    .from("attempt_answers")
                    .insert(rows);
                throwOnError("save:insertAnswers", insertError);
            }

            const reloaded = await this.findById(attemptId);
            return reloaded ?? entity;
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("save", error);
        }
    }

    public async findByUserId(userId: string): Promise<Attempt[]> {
        if (!isUuid(userId)) return [];
        try {
            const { data, error } = await this.client
                .from("test_attempts")
                .select("*")
                .eq("user_id", userId)
                .order("created_at", { ascending: false });
            throwOnError("findByUserId", error);
            const rows = (data ?? []) as AttemptRow[];
            return await Promise.all(rows.map((r) => this.buildAttempt(r)));
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findByUserId", error);
        }
    }

    public async countByUserId(userId: string): Promise<number> {
        if (!isUuid(userId)) return 0;
        try {
            const { count, error } = await this.client
                .from("test_attempts")
                .select("*", { count: "exact", head: true })
                .eq("user_id", userId);
            throwOnError("countByUserId", error);
            return count ?? 0;
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("countByUserId", error);
        }
    }

    public async findRecentByUserId(userId: string, limit: number): Promise<Attempt[]> {
        if (!isUuid(userId)) return [];
        try {
            const { data, error } = await this.client
                .from("test_attempts")
                .select("*")
                .eq("user_id", userId)
                .order("created_at", { ascending: false })
                .limit(limit);
            throwOnError("findRecentByUserId", error);
            const rows = (data ?? []) as AttemptRow[];
            return await Promise.all(rows.map((r) => this.buildAttempt(r)));
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findRecentByUserId", error);
        }
    }

    public override async count(): Promise<number> {
        return super.count();
    }
}
