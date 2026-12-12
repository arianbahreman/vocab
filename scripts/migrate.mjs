import { createClient } from "@libsql/client";
import { mkdir } from "node:fs/promises";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const url = process.env.TURSO_DATABASE_URL ?? process.env.DATABASE_URL ?? "file:./data/vocabulary.db";
const authToken = process.env.TURSO_AUTH_TOKEN;
if (url.startsWith("libsql://") && !authToken) throw new Error("TURSO_AUTH_TOKEN is required for Turso migrations.");
if (url.startsWith("file:")) await mkdir(dirname(resolve(url.slice("file:".length))), { recursive: true });
const client = createClient({ url, authToken });

try {
  await client.execute("PRAGMA foreign_keys = ON");
  await client.executeMultiple("CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY NOT NULL, applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')));");
  const files = (await readdir("./migrations")).filter((name) => /^\d+_[\w-]+\.sql$/u.test(name)).sort();
  for (const file of files) {
    const version = file.slice(0, file.indexOf("_"));
    const exists = await client.execute({ sql: "SELECT 1 FROM schema_migrations WHERE version = ?", args: [version] });
    if (exists.rows.length) continue;
    const sql = await readFile(join("./migrations", file), "utf8");
    await client.executeMultiple(sql);
    await client.execute({ sql: "INSERT INTO schema_migrations (version) VALUES (?)", args: [version] });
    console.info(`Applied ${file}`);
  }
} finally {
  client.close();
}
