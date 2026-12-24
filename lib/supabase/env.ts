import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Runtime Supabase environment access (server-side).
 *
 * Values are read lazily at call time (never captured at module load) so the
 * service-role client always reflects the current process environment. When
 * a variable is still missing, `loadLocalEnv()` falls back to parsing
 * `.env.local` in the working directory — this keeps scripts and tests that
 * run outside `next dev` working without printing any secret value.
 */

let localEnvAttempted = false;

/**
 * Best-effort loader for `.env.local`: fills in variables that are not
 * already present in `process.env`. Existing environment values always win.
 * Values are never logged.
 */
export function loadLocalEnv(): void {
    if (localEnvAttempted) {
        return;
    }
    localEnvAttempted = true;

    try {
        const envPath = resolve(process.cwd(), ".env.local");
        if (!existsSync(envPath)) {
            return;
        }

        const content = readFileSync(envPath, "utf8");
        for (const rawLine of content.split(/\r?\n/)) {
            const line = rawLine.trim();
            if (!line || line.startsWith("#")) {
                continue;
            }

            const separatorIndex = line.indexOf("=");
            if (separatorIndex <= 0) {
                continue;
            }

            const name = line.slice(0, separatorIndex).trim();
            let value = line.slice(separatorIndex + 1).trim();

            // Strip one level of surrounding quotes, mirroring dotenv.
            if (
                value.length >= 2 &&
                ((value.startsWith('"') && value.endsWith('"')) ||
                    (value.startsWith("'") && value.endsWith("'")))
            ) {
                value = value.slice(1, -1);
            }

            if (name && process.env[name] === undefined) {
                process.env[name] = value;
            }
        }
    } catch {
        // Loading .env.local is a convenience fallback only; `getRequiredEnv`
        // remains the single place that reports a genuinely missing variable.
    }
}

export function getRequiredEnv(name: string): string {
    loadLocalEnv();

    const value = process.env[name]?.trim();

    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`);
    }

    return value;
}

export function getSupabaseUrl(): string {
    return getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL");
}

export function getSupabaseServiceRoleKey(): string {
    return getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
}
