import { createClient } from "@libsql/client";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { LibsqlVocabularyRepository } from "../src/features/vocabulary/shared/infrastructure/libsql/vocabulary-repository.ts";
import { validateLexicalForm } from "../src/features/vocabulary/shared/domain/validation.ts";

const url = process.env.TURSO_DATABASE_URL ?? process.env.DATABASE_URL ?? "file:./data/vocabulary.db";
const authToken = process.env.TURSO_AUTH_TOKEN;
if (url.startsWith("libsql://") && !authToken) throw new Error("TURSO_AUTH_TOKEN is required to seed Turso.");
if (url.startsWith("file:")) await mkdir(dirname(resolve(url.slice("file:".length))), { recursive: true });
const client = createClient({ url, authToken });
await client.execute("PRAGMA foreign_keys = ON");
const repository = new LibsqlVocabularyRepository(client);

try {
  const lines = (await readFile("./data/seed.v1.jsonl", "utf8")).split(/\r?\n/u).filter(Boolean);
  for (const [index, line] of lines.entries()) {
    const record = JSON.parse(line);
    const conceptId = await repository.getConceptIdByStableKey(record.conceptKey)
      ?? await repository.createConcept({ stableKey: record.conceptKey });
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
} finally {
  client.close();
}
