#!/usr/bin/env bun
/**
 * Writes public/sitemap.xml: the home page, /why, /privacy, and every town in
 * public.municipalities, whether or not we have rules for it yet.
 *
 * The deploy job runs this before the build (see
 * .github/workflows/deploy.yml), so the sitemap matches the database at
 * deploy time. Requires APP_SUPABASE_URL and APP_SUPABASE_SECRET_KEY; Bun
 * loads them from .env locally. Exits non-zero if the query fails or finds no
 * towns, so a deploy never ships an empty or partial sitemap.
 */

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getSupabaseAdmin } from "../src/integrations/supabase/client.server";
import { SITE_URL } from "../src/lib/seo";
import { fetchAllTowns, sitemapXml, townPath, type TownRow } from "./lib/sitemap";

const outPath = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "sitemap.xml");

async function main() {
  const supabase = getSupabaseAdmin();
  const towns = await fetchAllTowns(async (from, to) => {
    const { data, error, count } = await supabase
      .from("municipalities")
      .select("state_code, slug", { count: "exact" })
      .order("state_code")
      .order("slug")
      .range(from, to);
    if (error) throw new Error(`Reading municipalities failed: ${error.message}`);
    return { rows: (data ?? []) as TownRow[], total: count ?? 0 };
  });

  const paths = ["/", "/why", "/privacy", ...towns.map(townPath)];
  writeFileSync(outPath, sitemapXml(SITE_URL, paths), "utf-8");
  console.log(`Wrote ${paths.length} URLs to ${outPath}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
