import { loadLocalEnv } from "./lib/supabase/env";
import { createSupabaseAdminClient } from "./lib/supabase/admin";
import { SupabaseUserRepository } from "./lib/infrastructure/persistence/supabase/SupabaseUserRepository";
import { SupabaseTestRepository } from "./lib/infrastructure/persistence/supabase/SupabaseTestRepository";
import { SupabaseQuestionRepository } from "./lib/infrastructure/persistence/supabase/SupabaseQuestionRepository";
import { SupabaseAttemptRepository } from "./lib/infrastructure/persistence/supabase/SupabaseAttemptRepository";
import { SupabaseErrorLogRepository } from "./lib/infrastructure/persistence/supabase/SupabaseErrorLogRepository";
import { BcryptPasswordHasher } from "./lib/infrastructure/security/BcryptPasswordHasher";
import { DemoSeeder } from "./lib/infrastructure/seed/DemoSeeder";

// Load .env.local into process.env (only values still missing; no secrets logged)
loadLocalEnv();

function assertSupabaseEnv(): void {
    const missing = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter(
        (key) => !process.env[key]
    );
    if (missing.length === 0) return;

    console.error(`Missing required environment variable(s): ${missing.join(", ")}`);
    console.error("Create a Supabase project, apply supabase/migrations/20261222000000_otas_schema.sql,");
    console.error("then fill .env.local from .env.example (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ...).");
    process.exit(1);
}

async function main(): Promise<void> {
    assertSupabaseEnv();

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
        `Seeding complete: ${summary.users} users, ${summary.tests} tests, ${summary.questions} questions, ${summary.attempts} attempts, ${summary.errorLogs} error-log entries.`
    );
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("Error seeding database:", error);
        process.exit(1);
    });
