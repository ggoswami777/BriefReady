import "dotenv/config";
import { config } from "dotenv";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { resolve } from "node:path";
import { closePool, query, withTransaction } from "./pool";

const migrationsDirectory = join(__dirname, "../migrations");
config({ path: resolve(__dirname, "../../.env") });

async function runMigrations(): Promise<void> {
  await query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const migrationFiles = (await readdir(migrationsDirectory))
    .filter((fileName) => fileName.endsWith(".sql"))
    .sort();

  for (const fileName of migrationFiles) {
    const existing = await query<{ name: string }>(
      "SELECT name FROM schema_migrations WHERE name = $1",
      [fileName],
    );

    if (existing.rowCount && existing.rowCount > 0) {
      console.log(`Skipping already-applied migration: ${fileName}`);
      continue;
    }

    const sql = await readFile(join(migrationsDirectory, fileName), "utf8");

    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
        fileName,
      ]);
    });

    console.log(`Applied migration: ${fileName}`);
  }
}

runMigrations()
  .catch((error: unknown) => {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
