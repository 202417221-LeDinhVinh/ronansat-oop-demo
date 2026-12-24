import type { SupabaseClient } from "@supabase/supabase-js";

import { createSupabaseAdminClient } from "../../../supabase/admin";
import { IRepository } from "../../../application/ports/repositories/IRepository";
import { Entity } from "../../../domain/shared/Entity";
import { PersistenceError } from "../../../domain/shared/DomainError";
import { isUuid, throwOnError } from "./mappers";

/**
 * Generic abstract base class for Supabase (PostgREST) repositories.
 * Implements the single-table CRUD operations once using the Template
 * Method pattern; subclasses supply the concrete row <-> entity mapping.
 *
 * Only genuinely single-table repositories (today: SupabaseErrorLogRepository)
 * use the default findById/save/delete/count. Aggregate repositories that
 * span several OTAS tables (User, Test, Question, Attempt) extend this class
 * for the shared client/error handling and override the operations with
 * their multi-table load/save logic.
 *
 * Patterns: Repository Pattern, Template Method Pattern.
 */
export abstract class SupabaseRepository<
    TEntity extends Entity<string>,
    TRow = Record<string, unknown>,
> implements IRepository<TEntity, string>
{
    protected readonly client: SupabaseClient;

    /** The single OTAS table backing the default CRUD operations. */
    protected abstract readonly table: string;

    /**
     * Template Method: converts a raw table row to a domain entity.
     */
    protected abstract toEntity(row: TRow): TEntity;

    /**
     * Template Method: converts a domain entity to its table row.
     */
    protected abstract toRow(entity: TEntity): Record<string, unknown>;

    protected constructor(client?: SupabaseClient) {
        this.client = client ?? createSupabaseAdminClient();
    }

    /**
     * Wrap any supabase-js failure in PersistenceError (Ch.10 exception
     * chaining: the driver error stays available as `cause`).
     */
    protected wrap(operation: string, error: unknown): never {
        throw PersistenceError.wrap(operation, error);
    }

    public async findById(id: string): Promise<TEntity | null> {
        if (!isUuid(id)) {
            return null;
        }
        try {
            const { data, error } = await this.client
                .from(this.table)
                .select("*")
                .eq("id", id)
                .maybeSingle();
            throwOnError("findById", error);
            if (!data) {
                return null;
            }
            return this.toEntity(data as TRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findById", error);
        }
    }

    public async save(entity: TEntity): Promise<TEntity> {
        try {
            const row = this.toRow(entity);
            const { data, error } = await this.client
                .from(this.table)
                .upsert(row)
                .select("*")
                .single();
            throwOnError("save", error);
            return this.toEntity(data as TRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("save", error);
        }
    }

    public async delete(id: string): Promise<boolean> {
        if (!isUuid(id)) {
            return false;
        }
        try {
            const { data, error } = await this.client
                .from(this.table)
                .delete()
                .eq("id", id)
                .select("id");
            throwOnError("delete", error);
            return (data?.length ?? 0) > 0;
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("delete", error);
        }
    }

    public async count(): Promise<number> {
        try {
            const { count, error } = await this.client
                .from(this.table)
                .select("*", { count: "exact", head: true });
            throwOnError("count", error);
            return count ?? 0;
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("count", error);
        }
    }
}
