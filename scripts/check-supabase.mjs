import { createClient } from "@supabase/supabase-js";

// Connectivity check only. supabase-js (PostgREST) cannot execute DDL, so
// schema migrations are applied manually (Supabase SQL Editor) or with the
// Supabase CLI (`supabase db push`) — see docs/INFRASTRUCTURE.md. This script
// verifies that the env vars are present and that the expected tables answer.
const url = process.env.SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!url || !serviceRoleKey) {
  const missing = [
    ...(!url ? ["SUPABASE_URL"] : []),
    ...(!serviceRoleKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
  ];
  throw new Error(
    `Missing environment variable(s): ${missing.join(", ")} must be set. Copy .env.example to .env.local and fill in the missing value(s) from your Supabase project (Project Settings -> API).`,
  );
}

const client = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

for (const table of ["vocabulary_concept", "lexical_form", "form_localization"]) {
  const { error } = await client.from(table).select("*", { count: "exact", head: true });
  if (error) {
    // Only suggest applying the migration when the error plausibly means
    // the schema is missing (PostgREST schema-cache / table-not-found).
    // Network/DNS/auth failures are reported as-is, without that hint.
    const looksLikeMissingSchema =
      error.code === "PGRST205" ||
      error.code === "42P01" ||
      /schema cache|could not find the table|does not exist/i.test(error.message ?? "");
    throw new Error(
      `Supabase check failed for table ${table}: ${error.message}` +
        (looksLikeMissingSchema
          ? ". Have you applied supabase/migrations/20260101000000_vocabulary.sql to this project?"
          : ""),
    );
  }
  console.info(`OK: ${table} reachable at ${url}`);
}
console.info("Supabase connectivity check passed.");
