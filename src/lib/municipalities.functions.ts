import { createServerFn } from "@tanstack/react-start";
import type { Municipality } from "@/data/municipalities";
import {
  municipalitiesInputSchema,
  municipalityLookupSchema,
} from "@/lib/municipalities.schema";

/**
 * Fetch the municipalities for a given state.
 * Backend-only: uses the secret-key Supabase client.
 */
export const getMunicipalitiesForState = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => municipalitiesInputSchema.parse(data))
  .handler(async ({ data }): Promise<Municipality[]> => {
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supabase = getSupabaseAdmin();
    const { data: rows, error } = await supabase
      .from("municipalities")
      .select("id, state_code, name")
      .eq("state_code", data.state)
      .order("name", { ascending: true });
    if (error) throw new Error(error.message);
    return (rows ?? []).map((r) => ({
      id: r.id as string,
      state: r.state_code as string,
      name: r.name as string,
    }));
  });

/**
 * Resolve a /$state/$municipality URL back to a municipality row.
 * Returns null when the slug doesn't exist, so the route can 404.
 */
export const getMunicipalityBySlug = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => municipalityLookupSchema.parse(data))
  .handler(async ({ data }): Promise<Municipality | null> => {
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supabase = getSupabaseAdmin();
    const { data: row, error } = await supabase
      .from("municipalities")
      .select("id, state_code, name")
      .eq("state_code", data.state)
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    return {
      id: row.id as string,
      state: row.state_code as string,
      name: row.name as string,
    };
  });
