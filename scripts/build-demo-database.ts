/**
 * Build a demo database in the required order (group common task):
 *   1. create tables   (database/schema.sql)
 *   2. load small data (generated dataset.sql, seed 42, --users 20)
 *   3. apply function/trigger/index files (database/functions-triggers/*.sql)
 *   4. run verification checks (database/demo/verification-checks.sql)
 *
 * Usage:
 *   npx tsx scripts/build-demo-database.ts --db-url postgresql://... [--dataset path/to/dataset.sql] [--psql path/to/psql]
 *
 * The target database must already exist and be empty (local PostgreSQL or
 * Supabase pooler URL from SUPABASE_DB_URL in .env.local). Generated data
 * stays local (data/local-large by default) and is never committed.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

import { loadLocalEnv } from "../lib/supabase/env";

loadLocalEnv();

const ROOT = process.cwd();

function argValue(flag: string): string | undefined {
    const i = process.argv.indexOf(flag);
    return i >= 0 ? process.argv[i + 1] : undefined;
}

function runPsql(psql: string, dbUrl: string, file: string, label: string): void {
    console.log(`[build-demo] ${label}: ${file}`);
    execFileSync(psql, [dbUrl, "-v", "ON_ERROR_STOP=1", "-q", "-f", file], {
        stdio: "inherit",
    });
}

function main(): void {
    const dbUrl =
        argValue("--db-url") ?? process.env.SUPABASE_DB_URL ?? process.env.DATABASE_URL;
    if (!dbUrl) {
        console.error(
            "[build-demo] Missing database URL: pass --db-url or set SUPABASE_DB_URL in .env.local",
        );
        process.exit(1);
    }
    const psql = process.env.PSQL_PATH ?? argValue("--psql") ?? "psql";

    let dataset = argValue("--dataset") ?? join(ROOT, "data/local-large/dataset.sql");
    if (!existsSync(dataset)) {
        const outDir = dirname(dataset);
        console.log(`[build-demo] Dataset not found at ${dataset}; generating the small demo set...`);
        execFileSync(
            "npx",
            [
                "tsx",
                join(ROOT, "scripts/generate-large-dataset.ts"),
                "--users",
                "20",
                "--attempts-per-user",
                "3",
                "--seed",
                "42",
                "--out",
                outDir,
            ],
            { stdio: "inherit", cwd: ROOT },
        );
        dataset = join(outDir, "dataset.sql");
    }

    runPsql(psql, dbUrl, join(ROOT, "database/schema.sql"), "1/4 create tables");
    runPsql(psql, dbUrl, dataset, "2/4 load small dataset");
    runPsql(
        psql,
        dbUrl,
        join(ROOT, "database/functions-triggers/vinh_question_bank.sql"),
        "3/4 apply Vinh indexes + publish guard",
    );
    runPsql(
        psql,
        dbUrl,
        join(ROOT, "database/functions-triggers/long_users_classrooms.sql"),
        "3/4 apply Long class trigger + class report function",
    );
    runPsql(
        psql,
        dbUrl,
        join(ROOT, "database/demo/verification-checks.sql"),
        "4/4 verification checks",
    );
    runPsql(
        psql,
        dbUrl,
        join(ROOT, "database/demo/long-verification-checks.sql"),
        "4/4 verification checks (classes and class report)",
    );
    console.log("[build-demo] Demo database built and verified.");
}

main();
