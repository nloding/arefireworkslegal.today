/** Sitemap building blocks for scripts/generate-sitemap.ts. */

export type TownRow = { state_code: string; slug: string };

/** One page of towns, plus the total number of towns in the table. */
export type TownPage = { rows: TownRow[]; total: number };

/** Fetches rows `from` through `to`, inclusive (PostgREST range semantics). */
export type FetchTownPage = (from: number, to: number) => Promise<TownPage>;

/**
 * Reads every town, page by page. The server may cap a page below
 * `pageSize`, so this keeps going until it has `total` rows, and throws
 * rather than returning a partial or empty list.
 */
export async function fetchAllTowns(fetchPage: FetchTownPage, pageSize = 1000): Promise<TownRow[]> {
  const towns: TownRow[] = [];
  let total = Number.POSITIVE_INFINITY;
  while (towns.length < total) {
    const page = await fetchPage(towns.length, towns.length + pageSize - 1);
    total = page.total;
    if (page.rows.length === 0) break;
    towns.push(...page.rows);
  }
  if (total === 0) throw new Error("No towns found in public.municipalities.");
  if (towns.length !== total) {
    throw new Error(`Expected ${total} towns but read ${towns.length}.`);
  }
  return towns;
}

/** "MI" + "ann-arbor" -> "/mi/ann-arbor", the site's town URL format. */
export function townPath(town: TownRow): string {
  return `/${town.state_code.toLowerCase()}/${town.slug}`;
}

const XML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&apos;",
};

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => XML_ESCAPES[char]);
}

export function sitemapXml(siteUrl: string, paths: readonly string[]): string {
  const urls = paths
    .map((path) => `  <url><loc>${escapeXml(`${siteUrl}${path}`)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
