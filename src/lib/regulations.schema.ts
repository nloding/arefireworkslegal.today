import { z } from "zod";

export const regulationInputSchema = z.object({
  municipalityId: z.string().min(1).max(128),
  stateCode: z.string().length(2).optional(),
  stateName: z.string().max(100).optional(),
});

const dateSchema = z.object({
  date: z.string().regex(/^\d{2}-\d{2}$/), // MM-DD
  dateEnd: z
    .string()
    .regex(/^\d{2}-\d{2}$/)
    .optional(),
  timeStart: z.string().regex(/^\d{4}$/), // HHMM 24h
  timeEnd: z.string().regex(/^\d{4}$/),
  label: z.string().max(120).optional(),
});

export const regulationBlobSchema = z.object({
  dates: z.array(dateSchema),
  statuteText: z.string().min(1),
  statuteLink: z.string().url(),
  verifiedOn: z.string().nullable().optional(),
});

export type RegulationRow = {
  dates: unknown;
  statute_text: unknown;
  statute_link: unknown;
  verified_on?: unknown;
};

/** Validate a raw DB row; returns null (and logs) when the row is malformed. */
export function parseRegulationRow(row: RegulationRow, label: string) {
  const parsed = regulationBlobSchema.safeParse({
    dates: row.dates ?? [],
    statuteText: row.statute_text,
    statuteLink: row.statute_link,
    verifiedOn: row.verified_on ?? null,
  });
  if (!parsed.success) {
    console.error(`[regulations] Malformed row for ${label}:`, parsed.error.flatten());
    return null;
  }
  return parsed.data;
}
