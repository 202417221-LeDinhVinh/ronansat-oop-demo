import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { SupabaseRepository } from "./SupabaseRepository";
import { IUserRepository } from "../../../application/ports/repositories/IUserRepository";
import { User, Student, Admin, Email, Role } from "../../../domain/user";
import { PersistenceError } from "../../../domain/shared/DomainError";
import { isUuid, parseDate, throwOnError } from "./mappers";

interface ProfileRow {
    id: string;
    username: string;
    display_name: string | null;
    email: string | null;
    password_hash: string;
    created_at: string;
    updated_at: string;
}

interface StudentStats {
    testsTaken: string[];
    highestScore: number;
    lastTestDate?: Date;
    wrongQuestions: string[];
}

/**
 * Concrete Supabase Repository for Users.
 * Maps User/Student/Admin entities to `profiles` + `user_roles` (+ `roles`).
 *
 * Mapping notes:
 * - `username` stores `email.value` (guarantees the NOT NULL/UNIQUE pair on
 *   profiles holds even though the OTAS schema allows a NULL email column).
 * - Role loading: the domain Role only knows 'student' | 'admin', so a
 *   profile that merely has the 'teacher' role loads as a Student.
 * - Student progress fields (testsTaken/highestScore/lastTestDate/
 *   wrongQuestions) have no columns in the OTAS schema; they are DERIVED on
 *   load from test_attempts/attempt_answers instead of being stored.
 */
export class SupabaseUserRepository
    extends SupabaseRepository<User, ProfileRow>
    implements IUserRepository
{
    protected readonly table = "profiles";

    public constructor(client?: SupabaseClient) {
        super(client);
    }

    /**
     * Synchronous best-effort mapping used only by the base-class defaults.
     * The repository's own load paths (findById/findByEmail/findAll) enrich
     * Student progress asynchronously and never rely on this alone.
     */
    protected toEntity(row: ProfileRow): User {
        return this.buildUser(row, "student", {
            testsTaken: [],
            highestScore: 0,
            wrongQuestions: [],
        });
    }

    protected toRow(entity: User): Record<string, unknown> {
        return {
            id: isUuid(entity.id) ? entity.id : randomUUID(),
            username: entity.email.value,
            display_name: entity.name,
            email: entity.email.value,
            password_hash: entity.passwordHash,
        };
    }

    private buildUser(row: ProfileRow, roleName: string, stats: StudentStats): User {
        const emailValue = row.email ?? row.username;
        const emailVO = new Email(emailValue);
        const name = row.display_name || emailValue.split("@")[0];
        const createdAt = parseDate(row.created_at);

        // Domain Role is only student|admin: 'admin' role row -> Admin,
        // anything else (incl. teacher-only profiles) -> Student.
        if (roleName === "admin") {
            return new Admin({
                id: row.id,
                email: emailVO,
                name,
                passwordHash: row.password_hash ?? "",
                createdAt,
            });
        }

        return new Student({
            id: row.id,
            email: emailVO,
            name,
            passwordHash: row.password_hash ?? "",
            testsTaken: stats.testsTaken,
            highestScore: stats.highestScore,
            lastTestDate: stats.lastTestDate,
            wrongQuestions: stats.wrongQuestions,
            createdAt,
        });
    }

    /**
     * Derive the (unstored) Student progress fields from submitted attempts
     * and their wrong answers.
     */
    private async deriveStudentStats(userId: string): Promise<StudentStats> {
        const { data: attempts, error: attemptsError } = await this.client
            .from("test_attempts")
            .select("id, test_id, total_score, submitted_at")
            .eq("user_id", userId)
            .not("submitted_at", "is", null);
        throwOnError("findById:deriveStudentStats", attemptsError);

        const rows = attempts ?? [];
        const testsTaken = Array.from(new Set(rows.map((a) => a.test_id as string)));
        const highestScore = rows.reduce((max, a) => {
            const score = a.total_score as number | null;
            return score !== null && score > max ? score : max;
        }, 0);
        const submittedDates = rows
            .map((a) => parseDate(a.submitted_at as string | null))
            .filter((d): d is Date => !!d)
            .sort((a, b) => b.getTime() - a.getTime());
        const lastTestDate = submittedDates[0];

        let wrongQuestions: string[] = [];
        const attemptIds = rows.map((a) => a.id as string);
        if (attemptIds.length > 0) {
            const { data: wrong, error: wrongError } = await this.client
                .from("attempt_answers")
                .select("question_id")
                .in("attempt_id", attemptIds)
                .eq("is_correct", false);
            throwOnError("findById:deriveWrongQuestions", wrongError);
            wrongQuestions = Array.from(
                new Set((wrong ?? []).map((r) => r.question_id as string)),
            );
        }

        return { testsTaken, highestScore, lastTestDate, wrongQuestions };
    }

    private async loadRoleNames(userId: string): Promise<string[]> {
        const { data: links, error: linksError } = await this.client
            .from("user_roles")
            .select("role_id")
            .eq("user_id", userId);
        throwOnError("findById:loadRoles", linksError);

        const roleIds = (links ?? []).map((l) => l.role_id as string);
        if (roleIds.length === 0) {
            return [];
        }

        const { data: roles, error: rolesError } = await this.client
            .from("roles")
            .select("name")
            .in("id", roleIds);
        throwOnError("findById:loadRoles", rolesError);
        return (roles ?? []).map((r) => r.name as string);
    }

    private async enrich(row: ProfileRow): Promise<User> {
        const roleNames = await this.loadRoleNames(row.id);
        const isAdmin = roleNames.includes("admin");
        const stats = isAdmin
            ? { testsTaken: [], highestScore: 0, wrongQuestions: [] }
            : await this.deriveStudentStats(row.id);
        return this.buildUser(row, isAdmin ? "admin" : "student", stats);
    }

    /**
     * Ensure the `roles` row for `roleName` exists (the cloud schema starts
     * with an empty roles table) and return its id.
     */
    private async ensureRoleId(roleName: string): Promise<string> {
        const { data: existing, error: selectError } = await this.client
            .from("roles")
            .select("id")
            .eq("name", roleName)
            .maybeSingle();
        throwOnError("save:ensureRole", selectError);
        if (existing) {
            return existing.id as string;
        }

        const { data: inserted, error: insertError } = await this.client
            .from("roles")
            .insert({ name: roleName })
            .select("id")
            .single();
        if (!insertError && inserted) {
            return inserted.id as string;
        }
        // Lost a race with a concurrent insert of the same role name:
        // fall back to re-reading the row.
        const { data: raced, error: racedError } = await this.client
            .from("roles")
            .select("id")
            .eq("name", roleName)
            .maybeSingle();
        throwOnError("save:ensureRole", racedError ?? insertError);
        if (raced) {
            return raced.id as string;
        }
        throw PersistenceError.wrap("save:ensureRole", insertError);
    }

    private async syncUserRoles(userId: string, role: Role): Promise<void> {
        const roleId = await this.ensureRoleId(role);
        const { error: deleteError } = await this.client
            .from("user_roles")
            .delete()
            .eq("user_id", userId);
        throwOnError("save:syncUserRoles", deleteError);

        const { error: insertError } = await this.client
            .from("user_roles")
            .insert({ user_id: userId, role_id: roleId });
        throwOnError("save:syncUserRoles", insertError);
    }

    public override async findById(id: string): Promise<User | null> {
        if (!isUuid(id)) {
            return null;
        }
        try {
            const { data, error } = await this.client
                .from("profiles")
                .select("*")
                .eq("id", id)
                .maybeSingle();
            throwOnError("findById", error);
            if (!data) {
                return null;
            }
            return await this.enrich(data as ProfileRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findById", error);
        }
    }

    public async findByEmail(email: string): Promise<User | null> {
        if (!email) return null;
        const normalized = email.trim().toLowerCase();
        try {
            const { data, error } = await this.client
                .from("profiles")
                .select("*")
                .eq("email", normalized)
                .maybeSingle();
            throwOnError("findByEmail", error);
            if (!data) {
                return null;
            }
            return await this.enrich(data as ProfileRow);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findByEmail", error);
        }
    }

    public async findAll(): Promise<User[]> {
        try {
            const { data, error } = await this.client
                .from("profiles")
                .select("*")
                .order("created_at", { ascending: false });
            throwOnError("findAll", error);
            const rows = (data ?? []) as ProfileRow[];
            return await Promise.all(rows.map((row) => this.enrich(row)));
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("findAll", error);
        }
    }

    public override async save(entity: User): Promise<User> {
        try {
            const row = this.toRow(entity);
            const userId = row.id as string;

            const { data, error } = await this.client
                .from("profiles")
                .upsert(row)
                .select("*")
                .single();
            throwOnError("save", error);

            // Student progress fields are derived, never stored; only the
            // role assignment is synchronised alongside the profile row.
            await this.syncUserRoles(userId, entity.role);

            const reloaded = await this.findById(userId);
            return reloaded ?? this.buildUser(data as ProfileRow, entity.role, {
                testsTaken: [],
                highestScore: 0,
                wrongQuestions: [],
            });
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("save", error);
        }
    }

    public async updateRole(id: string, role: Role): Promise<User | null> {
        if (!isUuid(id)) return null;
        try {
            const { data: existing, error: selectError } = await this.client
                .from("profiles")
                .select("id")
                .eq("id", id)
                .maybeSingle();
            throwOnError("updateRole", selectError);
            if (!existing) {
                return null;
            }

            await this.syncUserRoles(id, role);
            return await this.findById(id);
        } catch (error) {
            if (error instanceof PersistenceError) throw error;
            throw PersistenceError.wrap("updateRole", error);
        }
    }

    public override async count(): Promise<number> {
        return super.count();
    }
}
