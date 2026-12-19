import type { RegulationBlob, RegulationDate, RegulationResult } from "@/data/regulations";

/**
 * Which rules a town page answers from. The town's own rule wins over the
 * statewide one; without its own rule, the page asks visitors to request it.
 */
export type TownRules =
  | { kind: "municipal"; rule: RegulationBlob; state: RegulationBlob | null }
  | { kind: "state-only"; rule: RegulationBlob }
  | { kind: "none" };

export function townRules(result: RegulationResult): TownRules {
  if (result.municipal) return { kind: "municipal", rule: result.municipal, state: result.state };
  if (result.state) return { kind: "state-only", rule: result.state };
  return { kind: "none" };
}

/** What a town page shows. Exactly one state applies, so an error never sits beside an answer. */
export type TownPage = { kind: "loading" } | { kind: "error" } | TownRules;

/**
 * A failed refresh keeps the previous data alongside the error; the error
 * wins so a stale answer is never shown.
 */
export function townPage(query: {
  status: "pending" | "error" | "success";
  data?: RegulationResult;
}): TownPage {
  if (query.status === "pending") return { kind: "loading" };
  if (query.status === "error" || !query.data) return { kind: "error" };
  return townRules(query.data);
}

/**
 * All evaluation happens against the visitor's own clock. The app is
 * client-rendered on purpose, so "now" is always the browser's local time.
 */

export function todayKey(now: Date = new Date()): string {
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${mm}-${dd}`;
}

function yesterdayKey(now: Date): string {
  const d = new Date(now.getTime());
  d.setDate(d.getDate() - 1);
  return todayKey(d);
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatOne(start)} – ${formatOne(end)}`;
}

function formatOne(t: string): string {
  const hh = parseInt(t.slice(0, 2), 10);
  const mm = t.slice(2, 4);
  const period = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm} ${period}`;
}

function toMinutes(t: string): number {
  return parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(2, 4), 10);
}

/** "MM-DD" as a sortable integer, so ranges can be compared numerically. */
function dayNumber(mmdd: string): number {
  return parseInt(mmdd.slice(0, 2), 10) * 100 + parseInt(mmdd.slice(3, 5), 10);
}

/** Inclusive date-range test that also handles ranges wrapping the new year. */
export function coversDay(window: RegulationDate, mmdd: string): boolean {
  const start = dayNumber(window.date);
  const end = dayNumber(window.dateEnd ?? window.date);
  const day = dayNumber(mmdd);
  if (start <= end) return day >= start && day <= end;
  // e.g. 12-28 through 01-02
  return day >= start || day <= end;
}

/** True when the permitted hours run past midnight (e.g. 2100 -> 0100). */
export function wrapsMidnight(window: RegulationDate): boolean {
  return toMinutes(window.timeEnd) < toMinutes(window.timeStart);
}

export type AnswerResult =
  | {
      legal: true;
      window: RegulationDate;
      /** Right now falls inside the permitted hours. */
      nowInside: boolean;
      /** The permitted window started yesterday and runs past midnight. */
      carryover: boolean;
    }
  | { legal: false; reason: "no-window-today" | "always-illegal" };

export function evaluate(blob: RegulationBlob, now: Date = new Date()): AnswerResult {
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const todaysWindow = blob.dates.find((d) => coversDay(d, todayKey(now)));
  if (todaysWindow) {
    const start = toMinutes(todaysWindow.timeStart);
    const end = toMinutes(todaysWindow.timeEnd);
    const nowInside = wrapsMidnight(todaysWindow)
      ? nowMin >= start || nowMin <= end
      : nowMin >= start && nowMin <= end;
    return { legal: true, window: todaysWindow, nowInside, carryover: false };
  }

  // No window starts today, but last night's window may still be running.
  const lastNight = blob.dates.find(
    (d) => coversDay(d, yesterdayKey(now)) && wrapsMidnight(d) && nowMin <= toMinutes(d.timeEnd),
  );
  if (lastNight) {
    return { legal: true, window: lastNight, nowInside: true, carryover: true };
  }

  return {
    legal: false,
    reason: blob.dates.length === 0 ? "always-illegal" : "no-window-today",
  };
}
