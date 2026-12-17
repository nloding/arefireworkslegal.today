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

/**
 * Splits one CSV line into fields, honoring double-quoted fields (which may
 * contain commas, e.g. population "3,276") and "" escapes. Lines are parsed
 * independently; the export's multi-line header cells just produce junk rows
 * that parseRow rejects.
 */
export function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"' && line[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      fields.push(field);
      field = "";
    } else {
      field += char;
    }
  }
  fields.push(field);
  return fields;
}

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface ParsedName {
  /** Display name without the designation: "Centerville". */
  name: string;
  /** Census place name including the designation: "Centerville borough". */
  placeName: string;
  /** Trailing lowercase place type: "borough", "city", "city and borough". */
  designation: string;
  stateName: string;
  stateCode: string;
}

export interface ParsedRow extends ParsedName {
  /**
   * The row's population figures (2020 estimates base, then each July 1
   * estimate). Two same-named places in a state have identical names in the
   * CSV, so these are what tell them apart when matching against the Census
   * sub-county file for their county.
   */
  estimates: readonly number[];
}

export function parseRow(rawFirstColumn: string): ParsedName | null {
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

  return {
    name: words.slice(0, end).join(" "),
    placeName: words.join(" "),
    designation: words.slice(end).join(" "),
    stateName,
    stateCode,
  };
}

/** Parses a population cell such as "3,276" or "177"; null when not a count. */
function parseCount(cell: string): number | null {
  const digits = cell.replace(/,/g, "").trim();
  return /^\d+$/.test(digits) ? Number(digits) : null;
}

/** Parses one CSV file's raw text into its valid municipality rows. */
export function parseMunicipalityRows(csvText: string): ParsedRow[] {
  const rows: ParsedRow[] = [];
  for (const line of csvText.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [firstColumn, ...rest] = parseCsvLine(line.trim());

    const parsed = parseRow(firstColumn);
    if (!parsed) continue;

    const estimates = rest.map(parseCount).filter((count): count is number => count !== null);
    rows.push({ ...parsed, estimates });
  }
  return rows;
}

export interface SeedMunicipality {
  /** "PA:centerville-crawford-county" */
  id: string;
  stateCode: string;
  /** Display name, qualified when needed: "Centerville (Crawford County)". */
  name: string;
  slug: string;
}

export interface DisambiguationResult {
  municipalities: SeedMunicipality[];
  /**
   * Unqualified ids of colliding groups (e.g. "PA:centerville"). No place
   * owns these any more; seed migrations delete them so a database seeded
   * before disambiguation doesn't keep a stale row.
   */
  retiredIds: string[];
}

/** Returns the primary county name ("Crawford County") of a parsed row. */
export type CountyResolver = (row: ParsedRow) => string;

type Qualifier = (row: ParsedRow, countyOf: CountyResolver) => string;

/**
 * Tried in order for each group of same-slug places; the first that gives
 * every member a distinct slug is applied to the whole group.
 */
const QUALIFIERS: readonly Qualifier[] = [
  (row) => row.designation,
  (row, countyOf) => countyOf(row),
  (row, countyOf) => `${row.designation}, ${countyOf(row)}`,
];

function toMunicipality(row: ParsedRow, name: string): SeedMunicipality {
  const slug = slugify(name);
  return { id: `${row.stateCode}:${slug}`, stateCode: row.stateCode, name, slug };
}

/**
 * Gives every row its own id and slug. Places whose names slugify to the
 * same id within a state are qualified by place type, else county, else
 * both ("Wilmington (village)", "Centerville (Crawford County)"); all other
 * places keep their plain name. `countyOf` is only called for groups that
 * place type can't separate.
 *
 * Throws when a group can't be separated or a qualified slug collides with
 * another place, so a bad seed fails loudly instead of dropping a town.
 */
export function disambiguate(
  rows: readonly ParsedRow[],
  countyOf: CountyResolver,
): DisambiguationResult {
  const groups = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const id = toMunicipality(row, row.name).id;
    const group = groups.get(id);
    if (group) group.push(index);
    else groups.set(id, [index]);
  });

  const municipalities: SeedMunicipality[] = rows.map((row) => toMunicipality(row, row.name));
  const retiredIds: string[] = [];
  for (const [id, indexes] of groups) {
    if (indexes.length === 1) continue;

    const group = indexes.map((index) => rows[index]);
    let qualified: SeedMunicipality[] | undefined;
    for (const qualify of QUALIFIERS) {
      const candidate = group.map((row) =>
        toMunicipality(row, `${row.name} (${qualify(row, countyOf)})`),
      );
      if (new Set(candidate.map((m) => m.id)).size === candidate.length) {
        qualified = candidate;
        break;
      }
    }
    if (!qualified) {
      throw new Error(
        `Can't tell apart ${group.length} places with id "${id}": ${group.map((r) => r.placeName).join(", ")}`,
      );
    }
    for (const [groupIndex, rowIndex] of indexes.entries()) {
      municipalities[rowIndex] = qualified[groupIndex];
    }
    retiredIds.push(id);
  }

  const byId = new Map<string, SeedMunicipality>();
  for (const municipality of municipalities) {
    const existing = byId.get(municipality.id);
    if (existing) {
      throw new Error(
        `Duplicate id "${municipality.id}" after disambiguation ("${existing.name}" vs "${municipality.name}")`,
      );
    }
    byId.set(municipality.id, municipality);
  }

  return { municipalities, retiredIds };
}
