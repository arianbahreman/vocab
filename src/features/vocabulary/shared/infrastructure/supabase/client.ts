import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_ENV_HINT =
  "Copy .env.example to .env.local and fill in the missing value(s) " +
  "(Supabase dashboard -> Project Settings -> API). The service role key is server-only: " +
  "never prefix it with NEXT_PUBLIC_ and never import it from a client component.";

let cached: SupabaseClient | undefined;

export function getSupabaseClient(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    const missing = [
      ...(!url ? ["SUPABASE_URL"] : []),
      ...(!serviceRoleKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
    ];
    throw new Error(
      `Missing Supabase environment variable(s): ${missing.join(", ")} must be set. ` +
        SUPABASE_ENV_HINT,
    );
  }
  cached = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}
