import net from "net";
import { spawn } from "child_process";
import { loadLocalEnv } from "../lib/supabase/env";
import { createSupabaseAdminClient } from "../lib/supabase/admin";
import { SupabaseUserRepository } from "../lib/infrastructure/persistence/supabase/SupabaseUserRepository";
import { SupabaseTestRepository } from "../lib/infrastructure/persistence/supabase/SupabaseTestRepository";
import { SupabaseQuestionRepository } from "../lib/infrastructure/persistence/supabase/SupabaseQuestionRepository";
import { SupabaseAttemptRepository } from "../lib/infrastructure/persistence/supabase/SupabaseAttemptRepository";
import { SupabaseErrorLogRepository } from "../lib/infrastructure/persistence/supabase/SupabaseErrorLogRepository";
import { BcryptPasswordHasher } from "../lib/infrastructure/security/BcryptPasswordHasher";
import { DemoSeeder, DEMO_ADMIN, DEMO_STUDENT } from "../lib/infrastructure/seed/DemoSeeder";

// Load .env.local into process.env (only values still missing; no secrets logged)
loadLocalEnv();

const DEMO_SECRET = "ronansat-oop-demo-secret-key-2026";
const DEMO_URL = "http://localhost:3000";
const DEMO_PORT = 3000;

function assertSupabaseEnv(): void {
    const missing = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter(
        (key) => !process.env[key]
    );
    if (missing.length === 0) return;

    console.error(`[Demo] Missing required environment variable(s): ${missing.join(", ")}`);
    console.error("[Demo] To run the demo against Supabase:");
    console.error("  1. Create a Supabase project (https://supabase.com).");
    console.error(
        "  2. Apply the schema migration: supabase/migrations/20261222000000_otas_schema.sql"
    );
    console.error("     (Supabase SQL Editor, or via SUPABASE_DB_URL with a migration tool).");
    console.error("  3. Fill .env.local from .env.example:");
    console.error("       NEXT_PUBLIC_SUPABASE_URL=...        (Settings -> API -> Project URL)");
    console.error("       NEXT_PUBLIC_SUPABASE_ANON_KEY=...   (Settings -> API -> anon key)");
    console.error("       SUPABASE_SERVICE_ROLE_KEY=...       (Settings -> API -> service_role key)");
    console.error("  Then re-run: npm run demo");
    process.exit(1);
}

function isPortFree(port: number): Promise<boolean> {
    return new Promise((resolve) => {
        const server = net.createServer();
        server.once("error", () => resolve(false));
        server.once("listening", () => server.close(() => resolve(true)));
        server.listen(port, "127.0.0.1");
    });
}

async function assertPortFree(): Promise<void> {
    if (await isPortFree(DEMO_PORT)) return;
    console.error(`[Demo] Port ${DEMO_PORT} is already in use — the dev server cannot start.`);
    console.error(
        `[Demo] Stop the process using port ${DEMO_PORT} (e.g. an earlier \`npm run dev\`), then re-run: npm run demo`
    );
    process.exit(1);
}

async function runDemo() {
    console.log("====================================================");
    console.log("        RONANSAT OOP DEMO - ONE-COMMAND LAUNCHER    ");
    console.log("====================================================");

    assertSupabaseEnv();
    await assertPortFree();

    process.env.NEXTAUTH_URL = process.env.NEXTAUTH_URL || DEMO_URL;
    process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || DEMO_SECRET;

    // Seed via the Supabase repositories + admin client directly.
    // (The DI container in lib/container.ts is not used here: scripts construct
    // their Supabase composition explicitly so seeding works even before the
    // container is rewired to Supabase.)
    console.log("\n[Seeding] Seeding initial tests, questions, users and past results into Supabase...");
    const supabase = createSupabaseAdminClient();
    const seeder = new DemoSeeder({
        userRepository: new SupabaseUserRepository(supabase),
        testRepository: new SupabaseTestRepository(supabase),
        questionRepository: new SupabaseQuestionRepository(supabase),
        attemptRepository: new SupabaseAttemptRepository(supabase),
        errorLogRepository: new SupabaseErrorLogRepository(supabase),
        passwordHasher: new BcryptPasswordHasher(),
    });
    const summary = await seeder.seed();
    console.log(
        `[Seeding] Done: ${summary.users} users, ${summary.tests} tests, ${summary.questions} questions, ${summary.attempts} attempts, ${summary.errorLogs} error-log entries.`
    );

    console.log("\n----------------------------------------------------");
    console.log("  DEMO CREDENTIALS FOR TESTING:");
    console.log(`  * Admin Account:   ${DEMO_ADMIN.email} / ${DEMO_ADMIN.password}`);
    console.log(`  * Student Account: ${DEMO_STUDENT.email} / ${DEMO_STUDENT.password}`);
    console.log(`  * Demo URL:        ${DEMO_URL}`);
    console.log("----------------------------------------------------\n");

    // Launch Next.js dev server on port 3000
    console.log(`[Server] Launching Next.js dev server on port ${DEMO_PORT}...`);
    const nextDev = spawn("npx", ["next", "dev", "-p", String(DEMO_PORT)], {
        stdio: "inherit",
        shell: true,
        env: {
            ...process.env,
            NEXTAUTH_URL: process.env.NEXTAUTH_URL,
            NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
        },
    });

    let isShuttingDown = false;
    const cleanShutdown = () => {
        if (isShuttingDown) return;
        isShuttingDown = true;
        console.log("\n[Shutdown] Shutting down demo server...");

        try {
            if (nextDev && !nextDev.killed) {
                nextDev.kill();
            }
        } catch (e) {
            // Ignore process kill errors
        }

        process.exit(0);
    };

    process.on("SIGINT", cleanShutdown);
    process.on("SIGTERM", cleanShutdown);

    nextDev.on("exit", (code) => {
        if (isShuttingDown) return;
        console.log(`[Server] Next.js dev server exited with code ${code}`);
        cleanShutdown();
    });
}

runDemo().catch((err) => {
    console.error("Fatal error running demo:", err);
    process.exit(1);
});
