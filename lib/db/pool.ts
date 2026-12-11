import { Pool } from "pg";

// One pool per process. The cache on globalThis stops Next.js dev hot reloads
// from opening a new pool on every edit. The pool is created on first use, not at
// import time, so `next build` can load route modules without DATABASE_URL.
const globalForDb = globalThis as unknown as { sopPgPool?: Pool };

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not set. Add it to .env.local (see .env.example).");
  }
  return new Pool({ connectionString, max: 5 });
}

export function getPool(): Pool {
  if (!globalForDb.sopPgPool) {
    globalForDb.sopPgPool = createPool();
  }
  return globalForDb.sopPgPool;
}
