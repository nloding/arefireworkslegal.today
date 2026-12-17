#!/usr/bin/env bun
/**
 * Generates a supabase migration seeding public.municipalities from a Census
 * Bureau "subcounty incorporated places" population-estimates CSV export.
 *
 * Usage:
 *   bun run scripts/seed-municipalities.ts <path-to-csv>
 *   bun run scripts/seed-municipalities.ts <path-to-directory-of-csvs>
 *
 * A directory processes every *.csv file inside it (one migration per file).
 *
 * CSV parsing, slugify and same-name disambiguation live in
 * scripts/lib/census-municipalities.ts (county lookup in
 * scripts/lib/census-counties.ts), shared with scripts/generate-sitemap.ts.
 */

import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  type CountyResolver,
  disambiguate,
  parseMunicipalityRows,
  slugify,
} from "./lib/census-municipalities";
import { loadCountyResolver } from "./lib/census-counties";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase", "migrations");

/**
 * Processes one CSV file into one migration file.
 *
 * `timestampBase` + `sequence` produce the migration's timestamp: sequence is
 * bumped per file in a batch run so files processed within the same second
 * (the whole point of batch mode) still get distinct, order-preserving
 * migration filenames instead of colliding/overwriting each other.
 */
function processCsvFile(
  csvPath: string,
  countyOf: CountyResolver,
  timestampBase: Date,
  sequence: number,
): void {
  const raw = readFileSync(csvPath, "utf-8");
  const rows = parseMunicipalityRows(raw);

  if (rows.length === 0) {
    throw new Error(`No parseable municipality rows found in ${csvPath}`);
  }

  const distinctStates = new Set(rows.map((r) => r.stateCode));
  if (distinctStates.size > 1) {
    throw new Error(`Expected a single state per file, found: ${[...distinctStates].join(", ")}`);
  }

  const { stateCode, stateName } = rows[0];

  const { municipalities, retiredIds } = disambiguate(rows, countyOf);
  const statements = municipalities.map((m) => {
    const escapedName = m.name.replace(/'/g, "''");
    return `insert into public.municipalities (id, state_code, name, slug) values ('${m.id}', '${m.stateCode}', '${escapedName}', '${m.slug}') on conflict (id) do update set state_code = excluded.state_code, name = excluded.name, slug = excluded.slug;`;
  });
  if (retiredIds.length > 0) {
    // Same-name places now have qualified ids; drop the unqualified row an
    // earlier seed left behind.
    const ids = retiredIds.map((id) => `'${id}'`).join(", ");
    statements.unshift(`delete from public.municipalities where id in (${ids});`);
  }

  const stateSlug = slugify(stateName);
  const timestamp = new Date(timestampBase.getTime() + sequence * 1000)
    .toISOString()
    .replace(/[-:TZ.]/g, "")
    .slice(0, 14);
  mkdirSync(migrationsDir, { recursive: true });

  const outPath = join(migrationsDir, `${timestamp}_seed_${stateSlug}_municipalities.sql`);

  const sql = `-- Seed: ${stateName} municipalities\n${statements.join("\n")}\n`;
  writeFileSync(outPath, sql, "utf-8");

  console.log(`Wrote ${municipalities.length} rows for ${stateName} (${stateCode}) to ${outPath}`);
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error("Usage: bun run scripts/seed-municipalities.ts <path-to-csv|path-to-directory>");
    process.exit(1);
  }

  const stats = statSync(inputPath, { throwIfNoEntry: false });
  if (!stats) {
    console.error(`No such file or directory: ${inputPath}`);
    process.exit(1);
  }

  const timestampBase = new Date();
  const countyOf = loadCountyResolver();

  if (stats.isDirectory()) {
    const csvFiles = readdirSync(inputPath)
      .filter((entry) => entry.toLowerCase().endsWith(".csv"))
      .sort();

    if (csvFiles.length === 0) {
      console.error(`No .csv files found in ${inputPath}`);
      process.exit(1);
    }

    const failures: { file: string; error: unknown }[] = [];
    csvFiles.forEach((file, index) => {
      try {
        processCsvFile(join(inputPath, file), countyOf, timestampBase, index);
      } catch (error) {
        console.error(`Failed to process ${file}: ${(error as Error).message}`);
        failures.push({ file, error });
      }
    });

    const succeeded = csvFiles.length - failures.length;
    console.log(
      `\nProcessed ${succeeded}/${csvFiles.length} files.` +
        (failures.length > 0 ? ` Failed: ${failures.map((f) => f.file).join(", ")}` : ""),
    );

    if (failures.length > 0) process.exit(1);
    return;
  }

  processCsvFile(inputPath, countyOf, timestampBase, 0);
}

main();
