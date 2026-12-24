import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseRepository } from "./SupabaseRepository";
import { ITestRepository } from "../../../application/ports/repositories/ITestRepository";
import { Test, Section } from "../../../domain/test";
import { PersistenceError } from "../../../domain/shared/DomainError";
import {
    isUuid,
    parseDate,
    throwOnError,
    toDomainSectionName,
    toSectionEnum,
} from "./mappers";

interface TestRow {
    id: string;
    title: string;
    description: string | null;
    owner_user_id: string | null;
    status: string;
    created_at: string;
    updated_at: string;
}

interface TestSectionRow {
    id: string;
    test_id: string;
    section_name: string;
    module_number: number;
    time_limit_minutes: number;
    created_at: string;
}

/**
 * Concrete Supabase Repository for Tests.
 * Maps Test aggregates to `tests` + `test_sections`; question membership
 * itself lives in `test_questions` (owned by SupabaseQuestionRepository).
 *
 * Columns with no domain counterpart: new tests are inserted with
 * status='published' (the CHECK vocabulary of the OTAS schema is lowercase
 * 'draft'/'published'/'archived') and owner_user_id NULL. Domain fields with
 * no column (timeLimit, difficulty) are derived on load: timeLimit is the
 * sum of the section time limits, difficulty defaults to 'medium'.
 */
export class SupabaseTestRepository
    extends SupabaseRepository<Test, TestRow>
    implements ITestRepository
{
    protected readonly table = "tests";

    public constructor(client?: SupabaseClient) {
        super(client);
    }

    protected toEntity(row: TestRow): Test {
        // Aggregate-level hydration (sections/questionIds) needs extra
        // queries and happens in findById/findAll; this synchronous fallback
        // keeps the base-class contract without any relation data.
        return new Test({
            id: row.id,
            title: row.title,
            timeLimit: 134,
            difficulty: "medium",
            sections: [],
            questionIds: [],
            createdAt: parseDate(row.created_at),
        });
    }

    protected toRow(entity: Test): Record<string, unknown> {
        return {
            id: isUuid(entity.id) ? entity.id : randomUUID(),
            title: entity.title,
        };
    }

    private async loadSections(testId: string): Promise<TestSectionRow[]> {
        const { data, error } = await this.client
            .from("test_sections")
            .select("*")
            .eq("test_id", testId)
            .order("module_number", { ascending: true });
        throwOnError("loadSections", error);
        return (data ?? []) as TestSectionRow[];
    }

    private async buildTest(row: TestRow): Promise<Test> {
        const sectionRows = await this.loadSections(row.id);

        const sectionIds = sectionRows.map((s) => s.id);
        const countsBySection = new Map<string, number>();
        const questionIds: string[] = [];

        if (sectionIds.length > 0) {
            const { data: links, error: linksError } = await this.client
                .from("test_questions")
                .select("test_section_id, question_id, position")
                .in("test_section_id", sectionIds)
                .order("position", { ascending: true });
            throwOnError("buildTest:loadQuestionLinks", linksError);

            const moduleBySection = new Map(
                sectionRows.map((s) => [s.id, s.module_number]),
            );
            const orderedLinks = [...(links ?? [])].sort((a, b) => {
                const moduleDiff =
                    (moduleBySection.get(a.test_section_id as string) ?? 0) -
                    (moduleBySection.get(b.test_section_id as string) ?? 0);
                if (moduleDiff !== 0) return moduleDiff;
                return (a.position as number) - (b.position as number);
            });

            for (const link of links ?? []) {
                const sectionId = link.test_section_id as string;
                countsBySection.set(
                    sectionId,
                    (countsBySection.get(sectionId) ?? 0) + 1,
                );
            }
            for (const link of orderedLinks) {
                questionIds.push(link.question_id as string);
            }
        }

        const sections = sectionRows.map(
            (s) =>
                new Section({
                    name: toDomainSectionName(s.section_name),
                    module: s.module_number,
                    questionsCount: countsBySection.get(s.id) ?? 0,
                    timeLimit: s.time_limit_minutes,
                }),
        );

        const totalTimeLimit = sections.reduce((sum, s) => sum + s.timeLimit, 0);

        return new Test({
            id: row.id,
            title: row.title,
            // No timeLimit/difficulty columns on `tests`: derive the total
            // from the section limits and default the difficulty label.
            timeLimit: totalTimeLimit > 0 ? totalTimeLimit : 134,
            difficulty: "medium",
            sections,
            questionIds,
            createdAt: parseDate(row.created_at),
        });
    }

    public override async findById(id: string): Promise<Test | null> {
        if (!isUuid(id)) {
            return null;
        }
        try {
            const { data, error } = await this.client
                .from("tests")
                .select("*")
                .eq("id", id)
                .maybeSingle();
            throwOnError("findById", error);
            if (!data) {
                return null;
            }
            return await this.buildTest(data as TestRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findById", error);
        }
    }

    public async findAll(): Promise<Test[]> {
        try {
            const { data, error } = await this.client
                .from("tests")
                .select("*")
                .order("created_at", { ascending: false });
            throwOnError("findAll", error);
            const rows = (data ?? []) as TestRow[];
            return await Promise.all(rows.map((row) => this.buildTest(row)));
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findAll", error);
        }
    }

    public override async save(entity: Test): Promise<Test> {
        try {
            const testId = isUuid(entity.id) ? entity.id : randomUUID();

            const { data: existing, error: existingError } = await this.client
                .from("tests")
                .select("id")
                .eq("id", testId)
                .maybeSingle();
            throwOnError("save:findExistingTest", existingError);

            const testRow: Record<string, unknown> = {
                id: testId,
                title: entity.title,
            };
            if (!existing) {
                // Insert-only defaults (schema CHECK vocabulary is lowercase).
                testRow.status = "published";
                testRow.owner_user_id = null;
            }

            const { error: upsertError } = await this.client
                .from("tests")
                .upsert(testRow);
            throwOnError("save:upsertTest", upsertError);

            for (const section of entity.sections) {
                const sectionEnum = toSectionEnum(section.name);
                const { data: existingSection, error: sectionError } =
                    await this.client
                        .from("test_sections")
                        .select("id")
                        .eq("test_id", testId)
                        .eq("section_name", sectionEnum)
                        .eq("module_number", section.module)
                        .maybeSingle();
                throwOnError("save:findSection", sectionError);

                const sectionId =
                    (existingSection?.id as string | undefined) ?? randomUUID();

                const { error: sectionUpsertError } = await this.client
                    .from("test_sections")
                    .upsert({
                        id: sectionId,
                        test_id: testId,
                        section_name: sectionEnum,
                        module_number: section.module,
                        time_limit_minutes: section.timeLimit,
                    });
                throwOnError("save:upsertSection", sectionUpsertError);
            }
            // Sections present in the DB but absent from the entity are NOT
            // deleted here: dropping them would destroy test_questions links
            // owned by the question aggregate. The seeder/admin flows create
            // sections before linking questions to them.

            const reloaded = await this.findById(testId);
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
