// Sets a new random password for the sop_app login role and writes DATABASE_URL in
// .env.local to use it. DATABASE_MIGRATE_URL (the owner) is used for the change.
// Usage: node --env-file-if-exists=.env.local scripts/set-app-password.mjs
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";

const ownerUrl = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
if (!ownerUrl) {
  throw new Error("Set DATABASE_MIGRATE_URL (or DATABASE_URL) to the owner connection string.");
}

// Hex only, so the value can be placed in SQL safely.
const password = randomBytes(32).toString("hex");
const pool = new Pool({ connectionString: ownerUrl });
try {
  await pool.query(`alter role sop_app with login password '${password}'`);
} finally {
  await pool.end();
}

const envPath = path.join(process.cwd(), ".env.local");
const ownerLine = `DATABASE_MIGRATE_URL=${ownerUrl}`;
const appUrl = new URL(ownerUrl);
appUrl.username = "sop_app";
appUrl.password = password;

const existing = await readFile(envPath, "utf8").catch(() => "");
const kept = existing
  .split("\n")
  .filter((line) => !/^(DATABASE_URL|DATABASE_MIGRATE_URL)=/.test(line));
const lines = [
  `DATABASE_URL=${appUrl.toString()}`,
  ownerLine,
  ...kept.filter((line) => line.length > 0),
];
await writeFile(envPath, `${lines.join("\n")}\n`, "utf8");
console.log("sop_app password set. DATABASE_URL in .env.local now uses the app role.");
