const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Formats a `verified_on` date ("YYYY-MM-DD", optionally followed by a time)
 * as "Apr 01, 2026", or "Unknown" when it is not a real calendar date.
 *
 * The calendar date is read from the string itself, so the result does not
 * depend on the server's or visitor's time zone or locale.
 */
export function formatVerifiedDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/.exec(value);
  if (!match) return "Unknown";

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // Round-trip through UTC to reject impossible dates such as 2026-02-30.
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "Unknown";
  }

  return `${MONTHS[month - 1]} ${String(day).padStart(2, "0")}, ${year}`;
}
