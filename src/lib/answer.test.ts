import { describe, expect, it } from "vitest";
import { evaluate, coversDay, wrapsMidnight, formatTimeRange, townPage, townRules } from "./answer";
import type { RegulationBlob } from "@/data/regulations";

function blob(dates: RegulationBlob["dates"]): RegulationBlob {
  return {
    dates,
    statuteText: "text",
    statuteLink: "https://example.com",
    scope: "municipal",
  };
}

const at = (month: number, day: number, hh: number, mm = 0) =>
  new Date(2026, month - 1, day, hh, mm);

describe("coversDay", () => {
  it("matches a single day", () => {
    expect(coversDay({ date: "07-04", timeStart: "0900", timeEnd: "2300" }, "07-04")).toBe(true);
    expect(coversDay({ date: "07-04", timeStart: "0900", timeEnd: "2300" }, "07-05")).toBe(false);
  });

  it("matches inside a multi-day range", () => {
    const w = { date: "06-29", dateEnd: "07-04", timeStart: "1100", timeEnd: "2345" };
    expect(coversDay(w, "06-29")).toBe(true);
    expect(coversDay(w, "07-01")).toBe(true);
    expect(coversDay(w, "07-04")).toBe(true);
    expect(coversDay(w, "07-05")).toBe(false);
  });

  it("handles ranges that wrap the new year", () => {
    const w = { date: "12-28", dateEnd: "01-02", timeStart: "1100", timeEnd: "2345" };
    expect(coversDay(w, "12-31")).toBe(true);
    expect(coversDay(w, "01-01")).toBe(true);
    expect(coversDay(w, "07-04")).toBe(false);
  });
});

describe("wrapsMidnight", () => {
  it("detects windows running past midnight", () => {
    expect(wrapsMidnight({ date: "12-31", timeStart: "2100", timeEnd: "0100" })).toBe(true);
    expect(wrapsMidnight({ date: "07-04", timeStart: "1100", timeEnd: "2345" })).toBe(false);
  });
});

describe("evaluate", () => {
  it("returns always-illegal when there are no windows", () => {
    const r = evaluate(blob([]), at(7, 4, 20));
    expect(r).toEqual({ legal: false, reason: "always-illegal" });
  });

  it("returns no-window-today when windows exist but not today", () => {
    const r = evaluate(blob([{ date: "07-04", timeStart: "1100", timeEnd: "2300" }]), at(9, 9, 20));
    expect(r).toEqual({ legal: false, reason: "no-window-today" });
  });

  it("marks now inside a normal window", () => {
    const r = evaluate(blob([{ date: "07-04", timeStart: "1100", timeEnd: "2345" }]), at(7, 4, 20));
    expect(r).toMatchObject({ legal: true, nowInside: true, carryover: false });
  });

  it("marks now outside a normal window", () => {
    const r = evaluate(blob([{ date: "07-04", timeStart: "1100", timeEnd: "2345" }]), at(7, 4, 9));
    expect(r).toMatchObject({ legal: true, nowInside: false });
  });

  it("handles a window that wraps midnight, before midnight", () => {
    const r = evaluate(
      blob([{ date: "12-31", timeStart: "2100", timeEnd: "0100" }]),
      at(12, 31, 23, 30),
    );
    expect(r).toMatchObject({ legal: true, nowInside: true, carryover: false });
  });

  it("carries a wrapping window into the next morning", () => {
    const r = evaluate(
      blob([{ date: "12-31", timeStart: "2100", timeEnd: "0100" }]),
      at(1, 1, 0, 30),
    );
    expect(r).toMatchObject({ legal: true, nowInside: true, carryover: true });
  });

  it("does not carry over past the end time", () => {
    const r = evaluate(
      blob([{ date: "12-31", timeStart: "2100", timeEnd: "0100" }]),
      at(1, 1, 2, 0),
    );
    expect(r).toEqual({ legal: false, reason: "no-window-today" });
  });

  it("matches any day inside a multi-day window", () => {
    const r = evaluate(
      blob([{ date: "06-29", dateEnd: "07-04", timeStart: "1100", timeEnd: "2345" }]),
      at(7, 2, 12),
    );
    expect(r).toMatchObject({ legal: true, nowInside: true });
  });
});

describe("formatTimeRange", () => {
  it("formats 24h strings as 12h", () => {
    expect(formatTimeRange("1100", "2345")).toBe("11:00 AM – 11:45 PM");
    expect(formatTimeRange("0000", "0100")).toBe("12:00 AM – 1:00 AM");
  });
});

describe("townRules", () => {
  const municipal = blob([]);
  const state: RegulationBlob = { ...blob([]), scope: "state", stateName: "Michigan" };

  it("answers from the town's own rule when there is one", () => {
    expect(townRules({ municipal, state })).toEqual({ kind: "municipal", rule: municipal, state });
    expect(townRules({ municipal, state: null })).toEqual({
      kind: "municipal",
      rule: municipal,
      state: null,
    });
  });

  it("falls back to the statewide rule when the town has none", () => {
    expect(townRules({ municipal: null, state })).toEqual({ kind: "state-only", rule: state });
  });

  it("reports no rules when neither exists", () => {
    expect(townRules({ municipal: null, state: null })).toEqual({ kind: "none" });
  });
});

describe("townPage", () => {
  const result = { municipal: null, state: { ...blob([]), scope: "state" as const } };

  it("shows loading while the first fetch is pending", () => {
    expect(townPage({ status: "pending" })).toEqual({ kind: "loading" });
  });

  it("shows the rules once loaded", () => {
    expect(townPage({ status: "success", data: result })).toEqual({
      kind: "state-only",
      rule: result.state,
    });
  });

  it("shows only the error when a refresh fails, even with cached data", () => {
    expect(townPage({ status: "error", data: result })).toEqual({ kind: "error" });
    expect(townPage({ status: "error" })).toEqual({ kind: "error" });
  });
});
