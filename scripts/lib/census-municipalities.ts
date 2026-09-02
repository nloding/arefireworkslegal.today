/**
 * Shared parser for the Census Bureau "subcounty incorporated places"
 * population-estimates CSVs in data/census/*.csv. Used by both
 * scripts/seed-municipalities.ts (generates Supabase seed migrations) and
 * scripts/generate-sitemap.ts (generates public/sitemap.xml) so the two
 * never drift on what counts as a valid row or how names get slugified.
 *
 * The CSV's first column looks like: "Addison village, Michigan"
 * i.e. "<Name> <designation>, <State>" - the designation (city/village/town/
 * township/borough/...) is always a lowercase trailing word, while the real
 * name tokens are always capitalized, so we strip trailing lowercase words
 * rather than matching a fixed designation word list. This keeps the parser
 * correct for names that themselves contain a capitalized "Village"/"City"
 * (e.g. "Village of Clarkston city" -> "Village of Clarkston").
 */

export const STATE_NAME_TO_CODE: Record<string, string> = {
  Alabama: "AL",
  Alaska: "AK",
  Arizona: "AZ",
  Arkansas: "AR",
  California: "CA",
  Colorado: "CO",
  Connecticut: "CT",
  Delaware: "DE",
  "District of Columbia": "DC",
  Florida: "FL",
  Georgia: "GA",
  Hawaii: "HI",
  Idaho: "ID",
  Illinois: "IL",
  Indiana: "IN",
  Iowa: "IA",
  Kansas: "KS",
  Kentucky: "KY",
  Louisiana: "LA",
  Maine: "ME",
  Maryland: "MD",
  Massachusetts: "MA",
  Michigan: "MI",
  Minnesota: "MN",
  Mississippi: "MS",
  Missouri: "MO",
  Montana: "MT",
  Nebraska: "NE",
  Nevada: "NV",
  "New Hampshire": "NH",
  "New Jersey": "NJ",
  "New Mexico": "NM",
  "New York": "NY",
  "North Carolina": "NC",
  "North Dakota": "ND",
  Ohio: "OH",
  Oklahoma: "OK",
  Oregon: "OR",
  Pennsylvania: "PA",
  "Rhode Island": "RI",
  "South Carolina": "SC",
  "South Dakota": "SD",
  Tennessee: "TN",
  Texas: "TX",
  Utah: "UT",
  Vermont: "VT",
  Virginia: "VA",
  Washington: "WA",
  "West Virginia": "WV",
  Wisconsin: "WI",
  Wyoming: "WY",
};

export function parseCsvFirstColumn(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('"')) {
    const end = trimmed.indexOf('"', 1);
    if (end === -1) return null;
    return trimmed.slice(1, end);
  }

  const comma = trimmed.indexOf(",");
  return comma === -1 ? trimmed : trimmed.slice(0, comma);
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface ParsedRow {
  name: string;
  stateName: string;
  stateCode: string;
}

export function parseRow(rawFirstColumn: string): ParsedRow | null {
  const lastComma = rawFirstColumn.lastIndexOf(",");
  if (lastComma === -1) return null;

  const stateName = rawFirstColumn.slice(lastComma + 1).trim();
  const stateCode = STATE_NAME_TO_CODE[stateName];
  if (!stateCode) return null;

  const nameAndDesignation = rawFirstColumn.slice(0, lastComma).trim();
  const words = nameAndDesignation.split(/\s+/);

  let end = words.length;
  while (end > 0 && /^[a-z]/.test(words[end - 1])) {
    end -= 1;
  }
  // A designation word is required; if every word was lowercase (or there
  // were none), the row doesn't match the expected shape.
  if (end === 0 || end === words.length) return null;

  const name = words.slice(0, end).join(" ");
  return { name, stateName, stateCode };
}

/** Parses one CSV file's raw text into its distinct, valid municipality rows. */
export function parseMunicipalityRows(csvText: string): ParsedRow[] {
  const rows: ParsedRow[] = [];
  for (const line of csvText.split(/\r?\n/)) {
    const firstColumn = parseCsvFirstColumn(line);
    if (firstColumn === null) continue;

    const parsed = parseRow(firstColumn);
    if (!parsed) continue;

    rows.push(parsed);
  }
  return rows;
}
