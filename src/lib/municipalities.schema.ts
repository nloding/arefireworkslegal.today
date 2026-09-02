import { z } from "zod";

export const municipalitiesInputSchema = z.object({ state: z.string().length(2) });

export const municipalityLookupSchema = z.object({
  state: z.string().length(2),
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
});
