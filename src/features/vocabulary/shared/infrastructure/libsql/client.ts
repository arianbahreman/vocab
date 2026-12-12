import "server-only";
import { createClient } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const localUrl = process.env.DATABASE_URL ?? "file:./data/vocabulary.db";
const url = process.env.TURSO_DATABASE_URL ?? localUrl;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (url.startsWith("libsql://") && !authToken) {
  throw new Error("TURSO_AUTH_TOKEN is required when TURSO_DATABASE_URL points to Turso.");
}

if (url.startsWith("file:")) {
  mkdirSync(dirname(resolve(url.slice("file:".length))), { recursive: true });
}

export const libsqlClient = createClient({ url, authToken });
await libsqlClient.execute("PRAGMA foreign_keys = ON");
