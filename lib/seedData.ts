import { createSupabaseAdminClient } from "./supabase/admin";
import { loadLocalEnv } from "./supabase/env";
import { SupabaseUserRepository } from "./infrastructure/persistence/supabase/SupabaseUserRepository";
import { SupabaseTestRepository } from "./infrastructure/persistence/supabase/SupabaseTestRepository";
import { SupabaseQuestionRepository } from "./infrastructure/persistence/supabase/SupabaseQuestionRepository";
import { SupabaseAttemptRepository } from "./infrastructure/persistence/supabase/SupabaseAttemptRepository";
import { SupabaseErrorLogRepository } from "./infrastructure/persistence/supabase/SupabaseErrorLogRepository";
import { BcryptPasswordHasher } from "./infrastructure/security/BcryptPasswordHasher";
import { DemoSeeder, DEMO_ADMIN, DEMO_STUDENT } from "./infrastructure/seed/DemoSeeder";

export { DEMO_ADMIN, DEMO_STUDENT };

/**
 * Backward-compatible wrapper for older tooling (screenshot scripts).
 * The `mongoUri` parameter is obsolete since the Supabase migration and is
 * ignored; seeding now always targets the Supabase project in .env.local.
 */
export async function seedDatabase(_mongoUri?: string): Promise<void> {
    loadLocalEnv();
    const supabase = createSupabaseAdminClient();
    const seeder = new DemoSeeder({
        userRepository: new SupabaseUserRepository(supabase),
        testRepository: new SupabaseTestRepository(supabase),
        questionRepository: new SupabaseQuestionRepository(supabase),
        attemptRepository: new SupabaseAttemptRepository(supabase),
        errorLogRepository: new SupabaseErrorLogRepository(supabase),
        passwordHasher: new BcryptPasswordHasher(),
    });
    await seeder.seed();
}
