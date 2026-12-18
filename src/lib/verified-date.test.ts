import { afterEach, describe, expect, it, vi } from "vitest";
import { formatVerifiedDate } from "./verified-date";

describe("formatVerifiedDate", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ["2026-04-01", "Apr 01, 2026"],
    ["2026-07-04", "Jul 04, 2026"],
    ["2026-01-31", "Jan 31, 2026"],
    ["2026-12-31", "Dec 31, 2026"],
    ["2028-02-29", "Feb 29, 2028"],
  ])("formats %s as %s", (value, expected) => {
    expect(formatVerifiedDate(value)).toBe(expected);
  });

  it.each(["America/Los_Angeles", "Pacific/Kiritimati"])(
    "keeps the stored calendar date in %s",
    (timeZone) => {
      vi.stubEnv("TZ", timeZone);

      expect(formatVerifiedDate("2026-07-04")).toBe("Jul 04, 2026");
    },
  );

  it.each([
    ["2026-07-04T00:00:00Z", "Jul 04, 2026"],
    ["2026-07-04T23:30:00-05:00", "Jul 04, 2026"],
    ["2026-07-04 00:00:00+00", "Jul 04, 2026"],
  ])("uses only the date part of %s", (value, expected) => {
    expect(formatVerifiedDate(value)).toBe(expected);
  });

  it.each([
    "",
    "not a date",
    "2026-07",
    "04/07/2026",
    "2026-7-4",
    "2026-07-041",
    "2026-00-10",
    "2026-13-01",
    "2026-02-30",
    "2027-02-29",
    "2026-04-31",
    "2026-07-00",
  ])("returns Unknown for %j", (value) => {
    expect(formatVerifiedDate(value)).toBe("Unknown");
  });
});
