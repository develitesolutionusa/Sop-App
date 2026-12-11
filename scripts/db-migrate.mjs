// Applies db/migrations/*.sql in order (each file once, in a transaction),
// stores ADMIN_EMAIL in the private config table, then runs db/seed.sql.
// Runs as the owner (DATABASE_MIGRATE_URL), falling back to DATABASE_URL when unset.
// Usage: node --env-file-if-exists=.env.local scripts/db-migrate.mjs
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "@neondatabase/serverless";

const databaseUrl = process.env.DATABASE_MIGRATE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_MIGRATE_URL is not set. Add it to .env.local (see .env.example).");
}

const migrationsDir = path.join(process.cwd(), "db", "migrations");
const pool = new Pool({ connectionString: databaseUrl });
const client = await pool.connect();

try {
  await client.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const applied = new Set(
    (await client.query("select name from schema_migrations")).rows.map((r) => r.name),
  );
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log(`applied ${file}`);
    } catch (error) {
      await client.query("rollback");
      throw new Error(
        `Migration ${file} failed: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  const adminEmail = process.env.ADMIN_EMAIL;
  if (adminEmail) {
    await client.query(
      `insert into app_private_config (key, value) values ('admin_email', $1)
       on conflict (key) do update set value = excluded.value`,
      [adminEmail],
    );
    console.log("stored admin email in app_private_config");
  }

  await client.query(await readFile(path.join(process.cwd(), "db", "seed.sql"), "utf8"));
  console.log("seed complete");
} finally {
  client.release();
  await pool.end();
}
