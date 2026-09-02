#!/usr/bin/env bun
/**
 * Generates public/sitemap.xml from the same Census CSVs that seed
 * public.municipalities (data/census/*.csv), via the shared parser in
 * scripts/lib/census-municipalities.ts. Runs at build time (see the
 * `build` script in package.json) so the sitemap always matches the
 * currently-seeded town slugs without a live Supabase call.
 */

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseMunicipalityRows, slugify } from "./lib/census-municipalities";
import { SITE_URL } from "../src/lib/seo";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const censusDir = join(rootDir, "data", "census");
const outPath = join(rootDir, "public", "sitemap.xml");

function collectTownPaths(): string[] {
  const seen = new Set<string>();
  const paths: string[] = [];

  const csvFiles = readdirSync(censusDir)
    .filter((entry) => entry.toLowerCase().endsWith(".csv"))
    .sort();

  for (const file of csvFiles) {
    const raw = readFileSync(join(censusDir, file), "utf-8");
    for (const row of parseMunicipalityRows(raw)) {
      const slug = slugify(row.name);
      const id = `${row.stateCode}:${slug}`;
      if (seen.has(id)) continue;
      seen.add(id);
      paths.push(`/${row.stateCode.toLowerCase()}/${slug}`);
    }
  }

  return paths;
}

function main() {
  const paths = ["/", "/why", ...collectTownPaths()];

  const urls = paths.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;

  writeFileSync(outPath, xml, "utf-8");
  console.log(`Wrote ${paths.length} URLs to ${outPath}`);
}

main();
