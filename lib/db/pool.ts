import { Pool } from "pg";

// One pool per process. The cache on globalThis stops Next.js dev hot reloads
// from opening a new pool on every edit.
const globalForDb = globalThis as unknown as { sopPgPool?: Pool };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to .env.local (see .env.example).");
  }
  return new Pool({ connectionString, max: 5 });
}

export const pool: Pool = globalForDb.sopPgPool ?? createPool();

if (process.env.NODE_ENV !== "production") {
  globalForDb.sopPgPool = pool;
}
