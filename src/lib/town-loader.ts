import { notFound } from "@tanstack/react-router";
import type { z } from "zod";
import type { Municipality } from "@/data/municipalities";
import { municipalityLookupSchema } from "@/lib/municipalities.schema";

type LookupTown = (input: {
  data: z.infer<typeof municipalityLookupSchema>;
}) => Promise<Municipality | null>;

/**
 * Resolves /$state/$municipality to a town. Malformed and unknown addresses
 * throw notFound(), which makes a full-page request respond with a 404.
 * Lookup failures propagate unchanged so they surface as errors, not 404s.
 */
export async function loadTown(
  params: { state: string; municipality: string },
  lookup: LookupTown,
): Promise<Municipality> {
  const input = municipalityLookupSchema.safeParse({
    state: params.state.toUpperCase(),
    slug: params.municipality,
  });
  if (!input.success) throw notFound();

  const town = await lookup({ data: input.data });
  if (!town) throw notFound();
  return town;
}
