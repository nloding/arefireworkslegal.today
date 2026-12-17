import { describe, expect, it } from "vitest";
import { buildCountyResolver } from "./census-counties";
import { type ParsedRow, parseRow } from "./census-municipalities";

const HEADER =
  "SUMLEV,STATE,COUNTY,PLACE,COUSUB,CONCIT,PRIMGEO_FLAG,FUNCSTAT,NAME,STNAME,ESTIMATESBASE2020,POPESTIMATE2020,POPESTIMATE2021,POPESTIMATE2022,POPESTIMATE2023,POPESTIMATE2024,POPESTIMATE2025";

const SUB_EST = [
  HEADER,
  "050,42,039,00000,00000,00000,0,A,Crawford County,Pennsylvania,1,1,1,1,1,1,1",
  "050,42,125,00000,00000,00000,0,A,Washington County,Pennsylvania,1,1,1,1,1,1,1",
  "050,48,121,00000,00000,00000,0,A,Denton County,Texas,1,1,1,1,1,1,1",
  "050,48,439,00000,00000,00000,0,A,Tarrant County,Texas,1,1,1,1,1,1,1",
  "162,42,000,12184,00000,00000,0,A,Centerville borough,Pennsylvania,177,177,176,175,174,173,172",
  "162,42,000,12224,00000,00000,0,A,Centerville borough,Pennsylvania,3276,3275,3264,3247,3240,3230,3223",
  "157,42,039,12184,00000,00000,0,A,Centerville borough,Pennsylvania,177,177,176,175,174,173,172",
  "061,42,039,00000,12184,00000,0,F,Centerville borough,Pennsylvania,177,177,176,175,174,173,172",
  "157,42,125,12224,00000,00000,0,A,Centerville borough,Pennsylvania,3276,3275,3264,3247,3240,3230,3223",
  "162,48,000,99999,00000,00000,0,A,Split town,Texas,30,30,30,30,30,30,30",
  "157,48,121,99999,00000,00000,0,A,Split town,Texas,10,10,10,10,10,10,10",
  "157,48,439,99999,00000,00000,0,A,Split town,Texas,20,20,20,20,20,20,20",
  "",
].join("\n");

function row(placeName: string, stateName: string, estimates: number[]): ParsedRow {
  const parsed = parseRow(`${placeName}, ${stateName}`);
  if (!parsed) throw new Error(`Test fixture didn't parse: ${placeName}`);
  return { ...parsed, estimates };
}

describe("buildCountyResolver", () => {
  const countyOf = buildCountyResolver(SUB_EST);

  it("tells identically named places apart by their population figures", () => {
    expect(
      countyOf(row("Centerville borough", "Pennsylvania", [177, 177, 176, 175, 174, 173, 172])),
    ).toBe("Crawford County");
    expect(
      countyOf(
        row("Centerville borough", "Pennsylvania", [3276, 3275, 3264, 3247, 3240, 3230, 3223]),
      ),
    ).toBe("Washington County");
  });

  it("picks the county holding most of a multi-county place's population", () => {
    expect(countyOf(row("Split town", "Texas", [30, 30, 30, 30, 30, 30, 30]))).toBe(
      "Tarrant County",
    );
  });

  it("fails when a row has no match", () => {
    expect(() =>
      countyOf(row("Centerville borough", "Pennsylvania", [1, 1, 1, 1, 1, 1, 1])),
    ).toThrow(/found 0/);
  });
});
