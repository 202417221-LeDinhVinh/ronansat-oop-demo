import type { PostgrestError } from "@supabase/supabase-js";

import { PersistenceError } from "../../../domain/shared/DomainError";

/**
 * Shared mapping helpers between domain values and the OTAS Postgres schema.
 * Section names are the recurring translation: the domain speaks free-form
 * names ("Reading and Writing" / "Math") while `test_sections.section_name`
 * is constrained to the enum ('READING_WRITING' / 'MATH').
 */

export type SectionEnum = "READING_WRITING" | "MATH";

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
    return typeof value === "string" && UUID_PATTERN.test(value);
}

/**
 * Domain section name -> schema enum: anything mentioning "math"
 * (case-insensitive) is MATH, everything else is READING_WRITING.
 */
export function toSectionEnum(domainSection: string): SectionEnum {
    return domainSection.toLowerCase().includes("math") ? "MATH" : "READING_WRITING";
}

/**
 * Schema enum -> canonical domain section name.
 */
export function toDomainSectionName(sectionEnum: string): string {
    return sectionEnum === "MATH" ? "Math" : "Reading and Writing";
}

export function parseDate(value: string | null | undefined): Date | undefined {
    if (!value) {
        return undefined;
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * Translate a supabase-js/PostgREST error into the domain-level
 * PersistenceError, keeping the driver error as the chained cause (same
 * contract as the old MongoRepository).
 */
export function throwOnError(
    operation: string,
    error: PostgrestError | null,
): asserts error is null {
    if (error) {
        throw PersistenceError.wrap(operation, error);
    }
}
