/**
 * Shared regulation types. The data itself lives in Supabase and is only ever
 * read through server functions (see src/lib/regulations.functions.ts).
 */

export type RegulationDate = {
  /** Start of the permitted window, "MM-DD". */
  date: string;
  /** Optional inclusive end of a multi-day window, "MM-DD". Wraps the year. */
  dateEnd?: string;
  /** "HHMM", 24h. */
  timeStart: string;
  /** "HHMM", 24h. May be earlier than timeStart, meaning the window
   * runs past midnight into the following morning. */
  timeEnd: string;
  /** Human label, e.g. "New Year's Eve". */
  label?: string;
};

/** Whether the rules we're showing are the town's own, or the state default. */
export type RegulationScope = "municipal" | "state";

export type RegulationBlob = {
  dates: RegulationDate[];
  statuteText: string; // markdown
  statuteLink: string;
  /** ISO date (YYYY-MM-DD) we last checked this rule, if known. */
  verifiedOn?: string | null;
  scope: RegulationScope;
  /** Set when scope === "state": the state whose default rule this is. */
  stateName?: string;
};

/**
 * Everything we know for one town: its own ordinance (when we have it) and the
 * statewide default (when the state has one). Either may be null.
 */
export type RegulationResult = {
  municipal: RegulationBlob | null;
  state: RegulationBlob | null;
};
