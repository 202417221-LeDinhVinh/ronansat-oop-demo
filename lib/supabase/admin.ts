import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseServiceRoleKey, getSupabaseUrl } from "./env";

type CachedAdminClient = {
    url: string;
    serviceRoleKey: string;
    client: SupabaseClient;
};

let cachedAdminClient: CachedAdminClient | undefined;

/**
 * Return the deployment-wide, stateless service-role client.
 *
 * The client never carries a request session: auth persistence and token
 * refresh are disabled, and every authorization decision remains an explicit
 * argument at the service boundary. Reusing it therefore cannot mix request
 * identities, while avoiding repeated construction of the Supabase/Auth/
 * PostgREST client graph. The service-role key bypasses RLS, so this client
 * must only ever be created on the server.
 */
export function createSupabaseAdminClient(): SupabaseClient {
    const url = getSupabaseUrl();
    const serviceRoleKey = getSupabaseServiceRoleKey();

    if (
        cachedAdminClient?.url === url &&
        cachedAdminClient.serviceRoleKey === serviceRoleKey
    ) {
        return cachedAdminClient.client;
    }

    const client = createClient(url, serviceRoleKey, {
        auth: {
            autoRefreshToken: false,
            detectSessionInUrl: false,
            persistSession: false,
        },
    });

    cachedAdminClient = { url, serviceRoleKey, client };
    return client;
}
