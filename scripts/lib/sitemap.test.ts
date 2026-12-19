import { describe, expect, it, vi } from "vitest";
import { fetchAllTowns, sitemapXml, townPath, type TownRow } from "./sitemap";

const rows = (count: number, offset = 0): TownRow[] =>
  Array.from({ length: count }, (_, i) => ({ state_code: "MI", slug: `town-${offset + i}` }));

/** A fake table of `total` rows that returns at most `cap` rows per request. */
function table(total: number, cap = Number.POSITIVE_INFINITY) {
  return vi.fn(async (from: number, to: number) => {
    const end = Math.min(to + 1, total, from + cap);
    return { rows: rows(Math.max(end - from, 0), from), total };
  });
}

describe("fetchAllTowns", () => {
  it("reads every page", async () => {
    const fetchPage = table(2500);
    const towns = await fetchAllTowns(fetchPage, 1000);
    expect(towns).toHaveLength(2500);
    expect(towns.at(-1)).toEqual({ state_code: "MI", slug: "town-2499" });
    expect(fetchPage.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it("keeps paging when the server caps pages below the requested size", async () => {
    const towns = await fetchAllTowns(table(2500, 500), 1000);
    expect(towns).toHaveLength(2500);
  });

  it("throws when the table is empty", async () => {
    await expect(fetchAllTowns(table(0))).rejects.toThrow("No towns found");
  });

  it("throws rather than returning a partial list", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ rows: rows(1000), total: 1500 })
      .mockResolvedValueOnce({ rows: [], total: 1500 });
    await expect(fetchAllTowns(fetchPage, 1000)).rejects.toThrow(
      "Expected 1500 towns but read 1000",
    );
  });

  it("propagates query failures", async () => {
    const fetchPage = vi.fn().mockRejectedValue(new Error("connection refused"));
    await expect(fetchAllTowns(fetchPage)).rejects.toThrow("connection refused");
  });
});

describe("townPath", () => {
  it("lowercases the state code", () => {
    expect(townPath({ state_code: "MI", slug: "ann-arbor" })).toBe("/mi/ann-arbor");
  });
});

describe("sitemapXml", () => {
  it("lists each path under the site URL", () => {
    expect(sitemapXml("https://example.com", ["/", "/mi/ann-arbor"])).toBe(
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
        "  <url><loc>https://example.com/</loc></url>\n" +
        "  <url><loc>https://example.com/mi/ann-arbor</loc></url>\n" +
        "</urlset>\n",
    );
  });

  it("escapes XML special characters", () => {
    expect(sitemapXml("https://example.com", ["/a&b"])).toContain(
      "<loc>https://example.com/a&amp;b</loc>",
    );
  });
});
