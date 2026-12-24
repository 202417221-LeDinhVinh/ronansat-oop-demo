import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseRepository } from "./SupabaseRepository";
import {
    IErrorLogRepository,
    ErrorLogQueryFilters,
} from "../../../application/ports/repositories/IErrorLogRepository";
import { ErrorLogEntry } from "../../../domain/errorlog/ErrorLogEntry";
import { MistakeReason } from "../../../domain/errorlog/MistakeReason";
import { ErrorLogStatus } from "../../../domain/errorlog/ErrorLogStatus";
import { PersistenceError } from "../../../domain/shared/DomainError";
import { isUuid, parseDate, throwOnError } from "./mappers";

interface ErrorLogRow {
    id: string;
    user_id: string;
    question_id: string;
    latest_attempt_id: string | null;
    times_missed: number;
    reason: string;
    note: string | null;
    status: string;
    last_attempted_at: string;
    resolved_at: string | null;
}

/**
 * Concrete Supabase Repository for the student error log.
 * Backed by the app-operational `error_log_entries` table (appendix of the
 * OTAS schema, kept outside the 17 conceptual tables): one row per
 * (user, question), deduplicated exactly like the previous Mongo schema.
 */
export class SupabaseErrorLogRepository
    extends SupabaseRepository<ErrorLogEntry, ErrorLogRow>
    implements IErrorLogRepository
{
    protected readonly table = "error_log_entries";

    public constructor(client?: SupabaseClient) {
        super(client);
    }

    protected toEntity(row: ErrorLogRow): ErrorLogEntry {
        return new ErrorLogEntry({
            id: row.id,
            userId: row.user_id,
            questionId: row.question_id,
            latestAttemptId: row.latest_attempt_id ?? "",
            timesMissed: row.times_missed,
            reason: row.reason as MistakeReason,
            note: row.note ?? undefined,
            status: row.status as ErrorLogStatus,
            lastAttemptedAt: parseDate(row.last_attempted_at),
            resolvedAt: parseDate(row.resolved_at),
        });
    }

    protected toRow(entity: ErrorLogEntry): Record<string, unknown> {
        return {
            id: isUuid(entity.id) ? entity.id : randomUUID(),
            user_id: entity.userId,
            question_id: entity.questionId,
            latest_attempt_id: isUuid(entity.latestAttemptId)
                ? entity.latestAttemptId
                : null,
            times_missed: entity.timesMissed,
            reason: entity.reason,
            note: entity.note ?? null,
            status: entity.status,
            last_attempted_at: entity.lastAttemptedAt.toISOString(),
            resolved_at: entity.resolvedAt?.toISOString() ?? null,
        };
    }

    public override async save(entity: ErrorLogEntry): Promise<ErrorLogEntry> {
        try {
            // Upsert on the deduplication key so a re-saved entry can never
            // create a duplicate (user, question) pair.
            const { data, error } = await this.client
                .from("error_log_entries")
                .upsert(this.toRow(entity), {
                    onConflict: "user_id,question_id",
                })
                .select("*")
                .single();
            throwOnError("save", error);
            return this.toEntity(data as ErrorLogRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("save", error);
        }
    }

    public async findByUserAndQuestion(
        userId: string,
        questionId: string,
    ): Promise<ErrorLogEntry | null> {
        if (!isUuid(userId) || !isUuid(questionId)) {
            return null;
        }
        try {
            const { data, error } = await this.client
                .from("error_log_entries")
                .select("*")
                .eq("user_id", userId)
                .eq("question_id", questionId)
                .maybeSingle();
            throwOnError("findByUserAndQuestion", error);
            if (!data) return null;
            return this.toEntity(data as ErrorLogRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findByUserAndQuestion", error);
        }
    }

    public async findByUserId(
        userId: string,
        filters?: ErrorLogQueryFilters,
    ): Promise<ErrorLogEntry[]> {
        if (!isUuid(userId)) return [];
        try {
            let query = this.client
                .from("error_log_entries")
                .select("*")
                .eq("user_id", userId);
            if (filters?.status) {
                query = query.eq("status", filters.status);
            }
            if (filters?.reason) {
                query = query.eq("reason", filters.reason);
            }
            const { data, error } = await query.order("last_attempted_at", {
                ascending: false,
            });
            throwOnError("findByUserId", error);
            return ((data ?? []) as ErrorLogRow[]).map((r) => this.toEntity(r));
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findByUserId", error);
        }
    }

    public async countOpenByUserId(userId: string): Promise<number> {
        if (!isUuid(userId)) return 0;
        try {
            const { count, error } = await this.client
                .from("error_log_entries")
                .select("*", { count: "exact", head: true })
                .eq("user_id", userId)
                .eq("status", "open");
            throwOnError("countOpenByUserId", error);
            return count ?? 0;
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("countOpenByUserId", error);
        }
    }
}
