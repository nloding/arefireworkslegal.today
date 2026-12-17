/**
 * County lookup for municipalities, built from the Census Bureau's national
 * sub-county population estimates file (data/census/places/sub-est2025.csv,
 * https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/cities/totals/sub-est2025.csv).
 *
 * The per-state CSVs in data/census/ carry no county or FIPS code, and some
 * states list two places with identical rows (e.g. two "Centerville borough,
 * Pennsylvania"). This file is from the same estimates release, so a row is
 * matched by state, place name and its population figures, then given the
 * county holding most of its 2025 population (lowest county code on a tie).
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type CountyResolver, type ParsedRow, parseCsvLine } from "./census-municipalities";

export const SUB_EST_PATH = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "data",
  "census",
  "places",
  "sub-est2025.csv",
);

const COUNTY_LEVEL = "050";
const PLACE_PART_IN_COUNTY_LEVEL = "157";
const INCORPORATED_PLACE_LEVEL = "162";

const ESTIMATE_COLUMNS = [
  "ESTIMATESBASE2020",
  "POPESTIMATE2020",
  "POPESTIMATE2021",
  "POPESTIMATE2022",
  "POPESTIMATE2023",
  "POPESTIMATE2024",
  "POPESTIMATE2025",
] as const;

interface CountyPart {
  countyCode: string;
  population: number;
}

function placeKey(stateName: string, placeName: string, estimates: readonly number[]): string {
  return `${stateName}|${placeName}|${estimates.join(",")}`;
}

/** Builds a resolver from the sub-est CSV text; throws when a row can't be matched. */
export function buildCountyResolver(subEstCsvText: string): CountyResolver {
  const [headerLine, ...lines] = subEstCsvText.split(/\r?\n/);
  const header = parseCsvLine(headerLine);
  const column = (name: string): number => {
    const index = header.indexOf(name);
    if (index === -1) throw new Error(`Sub-county estimates file is missing column ${name}`);
    return index;
  };
  const sumLevel = column("SUMLEV");
  const state = column("STATE");
  const county = column("COUNTY");
  const place = column("PLACE");
  const name = column("NAME");
  const stateName = column("STNAME");
  const estimateColumns = ESTIMATE_COLUMNS.map(column);
  const latestEstimate = column("POPESTIMATE2025");

  const countyNames = new Map<string, string>();
  const placeCodes = new Map<string, string[]>();
  const countyParts = new Map<string, CountyPart[]>();

  for (const line of lines) {
    if (!line.trim()) continue;
    const fields = parseCsvLine(line);
    const level = fields[sumLevel];
    if (level === COUNTY_LEVEL) {
      countyNames.set(`${fields[state]}${fields[county]}`, fields[name]);
    } else if (level === INCORPORATED_PLACE_LEVEL) {
      const key = placeKey(
        fields[stateName],
        fields[name],
        estimateColumns.map((index) => Number(fields[index])),
      );
      const codes = placeCodes.get(key) ?? [];
      codes.push(`${fields[state]}${fields[place]}`);
      placeCodes.set(key, codes);
    } else if (level === PLACE_PART_IN_COUNTY_LEVEL) {
      const code = `${fields[state]}${fields[place]}`;
      const parts = countyParts.get(code) ?? [];
      parts.push({
        countyCode: `${fields[state]}${fields[county]}`,
        population: Number(fields[latestEstimate]),
      });
      countyParts.set(code, parts);
    }
  }

  return (row: ParsedRow): string => {
    const codes = placeCodes.get(placeKey(row.stateName, row.placeName, row.estimates)) ?? [];
    if (codes.length !== 1) {
      throw new Error(
        `Expected one sub-county estimates match for "${row.placeName}, ${row.stateName}", found ${codes.length}`,
      );
    }
    const [primary] = [...(countyParts.get(codes[0]) ?? [])].sort(
      (a, b) => b.population - a.population || a.countyCode.localeCompare(b.countyCode),
    );
    const countyName = primary && countyNames.get(primary.countyCode);
    if (!countyName) {
      throw new Error(`No county found for "${row.placeName}, ${row.stateName}"`);
    }
    return countyName;
  };
}

/** Resolver over the committed sub-county estimates file, read on first use. */
export function loadCountyResolver(): CountyResolver {
  let resolve: CountyResolver | undefined;
  return (row) => {
    resolve ??= buildCountyResolver(readFileSync(SUB_EST_PATH, "utf-8"));
    return resolve(row);
  };
}
