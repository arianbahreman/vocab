import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import { SupabaseVocabularyRepository } from "../src/features/vocabulary/shared/infrastructure/supabase/vocabulary-repository.ts";
import { validateLexicalForm } from "../src/features/vocabulary/shared/domain/validation.ts";

const url = process.env.SUPABASE_URL?.trim();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (!url || !serviceRoleKey) {
  const missing = [
    ...(!url ? ["SUPABASE_URL"] : []),
    ...(!serviceRoleKey ? ["SUPABASE_SERVICE_ROLE_KEY"] : []),
  ];
  throw new Error(
    `Missing environment variable(s): ${missing.join(", ")} must be set to seed. Copy .env.example to .env.local and fill in the missing value(s) from your Supabase project (Project Settings -> API).`,
  );
}

const client = createClient(url, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const repository = new SupabaseVocabularyRepository(client);

const lines = (await readFile("./data/seed.v1.jsonl", "utf8")).split(/\r?\n/u).filter(Boolean);
for (const [index, line] of lines.entries()) {
  const record = JSON.parse(line);
  const conceptId =
    (await repository.getConceptIdByStableKey(record.conceptKey)) ??
    (await repository.createConcept({ stableKey: record.conceptKey }));
  const input = {
    id: `seed-${record.conceptKey}-${record.locale}-${record.partOfSpeech}`.replace(/[^\p{L}\p{N}-]/gu, "-"),
    conceptId,
    locale: record.locale,
    partOfSpeech: record.partOfSpeech,
    lemma: record.lemma,
    status: "draft",
    details: record.details,
    localizations: record.localizations,
  };
  validateLexicalForm(input);
  if (await repository.getFormById(input.id)) continue;
  await repository.createForm(input);
  console.info(`Imported seed record ${index + 1}: ${record.locale} ${record.lemma}`);
}
