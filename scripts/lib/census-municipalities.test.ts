import { describe, expect, it } from "vitest";
import {
  type CountyResolver,
  disambiguate,
  type ParsedRow,
  parseMunicipalityRows,
  parseRow,
} from "./census-municipalities";

function row(placeName: string, stateName: string, estimates: number[] = [1]): ParsedRow {
  const parsed = parseRow(`${placeName}, ${stateName}`);
  if (!parsed) throw new Error(`Test fixture didn't parse: ${placeName}`);
  return { ...parsed, estimates };
}

const noCounty: CountyResolver = (r) => {
  throw new Error(`County lookup not expected for ${r.placeName}`);
};

function countiesByFirstEstimate(counties: Record<number, string>): CountyResolver {
  return (r) => {
    const county = counties[r.estimates[0]];
    if (!county) throw new Error(`No fixture county for ${r.placeName}`);
    return county;
  };
}

describe("parseRow", () => {
  it("splits the name from its trailing lowercase designation", () => {
    expect(parseRow("Juneau city and borough, Alaska")).toEqual({
      name: "Juneau",
      placeName: "Juneau city and borough",
      designation: "city and borough",
      stateName: "Alaska",
      stateCode: "AK",
    });
  });
});

describe("parseMunicipalityRows", () => {
  it("reads quoted population figures so identical names stay distinguishable", () => {
    const csv = [
      '"Centerville borough, Pennsylvania",177,177,176,175,174,173,172',
      '"Centerville borough, Pennsylvania","3,276","3,275","3,264","3,247","3,240","3,230","3,223"',
      "Geographic Area,ignored",
    ].join("\r\n");

    const rows = parseMunicipalityRows(csv);

    expect(rows.map((r) => r.estimates)).toEqual([
      [177, 177, 176, 175, 174, 173, 172],
      [3276, 3275, 3264, 3247, 3240, 3230, 3223],
    ]);
  });
});

describe("disambiguate", () => {
  it("leaves places with unique names unchanged", () => {
    const { municipalities, retiredIds } = disambiguate(
      [row("Ann Arbor city", "Michigan"), row("Wilmington city", "Ohio")],
      noCounty,
    );

    expect(municipalities).toEqual([
      { id: "MI:ann-arbor", stateCode: "MI", name: "Ann Arbor", slug: "ann-arbor" },
      { id: "OH:wilmington", stateCode: "OH", name: "Wilmington", slug: "wilmington" },
    ]);
    expect(retiredIds).toEqual([]);
  });

  it("qualifies by place type when that separates the group", () => {
    const { municipalities, retiredIds } = disambiguate(
      [row("Wilmington village", "Illinois"), row("Wilmington city", "Illinois")],
      noCounty,
    );

    expect(municipalities).toEqual([
      {
        id: "IL:wilmington-village",
        stateCode: "IL",
        name: "Wilmington (village)",
        slug: "wilmington-village",
      },
      {
        id: "IL:wilmington-city",
        stateCode: "IL",
        name: "Wilmington (city)",
        slug: "wilmington-city",
      },
    ]);
    expect(retiredIds).toEqual(["IL:wilmington"]);
  });

  it("qualifies by county when the places share a type", () => {
    const { municipalities } = disambiguate(
      [
        row("Centerville borough", "Pennsylvania", [177]),
        row("Centerville borough", "Pennsylvania", [3276]),
      ],
      countiesByFirstEstimate({ 177: "Crawford County", 3276: "Washington County" }),
    );

    expect(municipalities.map((m) => [m.name, m.slug])).toEqual([
      ["Centerville (Crawford County)", "centerville-crawford-county"],
      ["Centerville (Washington County)", "centerville-washington-county"],
    ]);
  });

  it("uses county for every member of a mixed group that type can't fully separate", () => {
    const { municipalities } = disambiguate(
      [
        row("Oakwood village", "Ohio", [3572]),
        row("Oakwood city", "Ohio", [9570]),
        row("Oakwood village", "Ohio", [548]),
      ],
      countiesByFirstEstimate({
        3572: "Cuyahoga County",
        9570: "Montgomery County",
        548: "Paulding County",
      }),
    );

    expect(municipalities.map((m) => m.name)).toEqual([
      "Oakwood (Cuyahoga County)",
      "Oakwood (Montgomery County)",
      "Oakwood (Paulding County)",
    ]);
  });

  it("uses type and county together when neither alone separates the group", () => {
    const { municipalities } = disambiguate(
      [
        row("Springfield city", "Ohio", [1]),
        row("Springfield village", "Ohio", [2]),
        row("Springfield village", "Ohio", [3]),
      ],
      countiesByFirstEstimate({ 1: "Clark County", 2: "Clark County", 3: "Lucas County" }),
    );

    expect(municipalities.map((m) => m.slug)).toEqual([
      "springfield-city-clark-county",
      "springfield-village-clark-county",
      "springfield-village-lucas-county",
    ]);
  });

  it("fails when nothing separates the group", () => {
    expect(() =>
      disambiguate(
        [row("Reno city", "Texas", [1]), row("Reno city", "Texas", [2])],
        () => "Lamar County",
      ),
    ).toThrow(/Can't tell apart 2 places with id "TX:reno"/);
  });

  it("fails when a qualified slug collides with another place", () => {
    expect(() =>
      disambiguate(
        [
          row("Pewaukee city", "Wisconsin"),
          row("Pewaukee village", "Wisconsin"),
          row("Pewaukee City village", "Wisconsin"),
        ],
        noCounty,
      ),
    ).toThrow(/Duplicate id "WI:pewaukee-city"/);
  });
});
