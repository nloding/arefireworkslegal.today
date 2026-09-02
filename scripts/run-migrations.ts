#!/usr/bin/env bun
/**
 * Applies every supabase/migrations/*.sql file, in filename order, against a
 * live Postgres database.
 *
 * Usage:
 *   bun run scripts/run-migrations.ts            # apply all migrations
 *   bun run scripts/run-migrations.ts --dry-run   # list files, connect to nothing
 *
 * Requires APP_SUPABASE_DB_URL (a direct Postgres connection string, e.g. the
 * "Connection string" shown in Supabase Project Settings > Database - NOT the
 * REST API URL/secret key used elsewhere in this app, which can't run DDL).
 * Bun loads .env / .env.local automatically, so just put it in .env:
 *   APP_SUPABASE_DB_URL=postgresql://postgres.xxxx:password@aws-0-region.pooler.supabase.com:5432/postgres
 *
 * All files under supabase/migrations/ are written to be safe to re-run
 * (if not exists / on conflict / drop-then-create guards - see that folder's
 * README), so this always runs every file in order rather than tracking
 * which ones already applied. Each file runs in its own transaction: a
 * failure rolls back that file and stops the run before touching the next
 * one, since later migrations can depend on earlier ones.
 */

import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const migrationsDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "supabase",
  "migrations",
);

function listMigrationFiles(): string[] {
  return readdirSync(migrationsDir)
    .filter((entry) => entry.toLowerCase().endsWith(".sql"))
    .sort();
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const files = listMigrationFiles();

  if (files.length === 0) {
    console.error(`No .sql files found in ${migrationsDir}`);
    process.exit(1);
  }

  if (dryRun) {
    console.log(`Would apply ${files.length} migration(s), in this order:`);
    for (const file of files) console.log(`  ${file}`);
    return;
  }

  const connectionString = process.env.APP_SUPABASE_DB_URL;
  if (!connectionString) {
    console.error(
      "Missing APP_SUPABASE_DB_URL environment variable.\n" +
        "Set it in .env - see scripts/run-migrations.ts header comment, or .env.example.",
    );
    process.exit(1);
  }

  // prepare:false avoids prepared statements, which Supabase's transaction-mode
  // pooler (port 6543) doesn't support. onnotice is silenced because the
  // migrations lean on drop-if-exists/add-if-not-exists guards for
  // idempotency, which routinely (and harmlessly) raise NOTICEs.
  const sql = postgres(connectionString, { max: 1, prepare: false, onnotice: () => {} });

  try {
    for (const file of files) {
      const filePath = join(migrationsDir, file);
      const contents = readFileSync(filePath, "utf-8");

      process.stdout.write(`Applying ${file} ... `);
      try {
        await sql.begin((tx) => tx.unsafe(contents));
        console.log("ok");
      } catch (error) {
        console.log("FAILED");
        console.error((error as Error).message);
        if ((error as NodeJS.ErrnoException).code === "ENOTFOUND") {
          console.error(
            "\nDNS lookup failed for the host in APP_SUPABASE_DB_URL. If you're using Supabase's " +
              "'Direct connection' string (db.<project-ref>.supabase.co), that host is IPv6-only and " +
              "won't resolve on most home networks. Use the Session pooler or Transaction pooler " +
              "connection string instead (Project Settings > Database > Connection string in the " +
              "Supabase dashboard) - it looks like " +
              "postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres",
          );
        }
        console.error(
          `\nStopped after ${file} - fix the error above and rerun (earlier migrations already applied are safe to re-run, per their idempotency guards).`,
        );
        process.exit(1);
      }
    }

    console.log(`\nApplied ${files.length} migration(s) successfully.`);
  } finally {
    await sql.end();
  }
}

main();
