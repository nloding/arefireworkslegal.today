import { createServerFn } from "@tanstack/react-start";
import type { RegulationBlob, RegulationResult } from "@/data/regulations";
import { parseRegulationRow, regulationInputSchema } from "@/lib/regulations.schema";

/**
 * Fetch what we know for a municipality: its own ordinance and the statewide
 * default rule. Either may be null. Backend-only: uses the secret-key Supabase
 * client. Malformed rows are treated as "no data" so the UI degrades to the
 * request-a-town flow instead of crashing.
 */
export const getRegulation = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => regulationInputSchema.parse(data))
  .handler(async ({ data }): Promise<RegulationResult> => {
    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supabase = getSupabaseAdmin();

    const BASE = "dates, statute_text, statute_link";
    const WITH_VERIFIED = `${BASE}, verified_on`;
    // Older databases (pre-002 migration) lack verified_on / state_regulations.
    const isMissingSchema = (message?: string) =>
      !!message && (/does not exist/i.test(message) || /schema cache/i.test(message));

    let municipal: RegulationBlob | null = null;
    {
      let res = await supabase
        .from("regulations")
        .select(WITH_VERIFIED)
        .eq("municipality_id", data.municipalityId)
        .maybeSingle();
      if (res.error && isMissingSchema(res.error.message)) {
        res = await supabase
          .from("regulations")
          .select(BASE)
          .eq("municipality_id", data.municipalityId)
          .maybeSingle();
      }
      if (res.error) throw new Error(res.error.message);
      const row = res.data as Record<string, unknown> | null;
      if (row) {
        const parsed = parseRegulationRow(row as never, data.municipalityId);
        if (parsed) municipal = { ...parsed, scope: "municipal" };
      }
    }

    const stateCode = data.stateCode ?? data.municipalityId.split(":")[0];
    if (!stateCode || stateCode.length !== 2) return { municipal, state: null };

    let stateRes = await supabase
      .from("state_regulations")
      .select(WITH_VERIFIED)
      .eq("state_code", stateCode)
      .maybeSingle();
    if (stateRes.error && isMissingSchema(stateRes.error.message)) {
      stateRes = await supabase
        .from("state_regulations")
        .select(BASE)
        .eq("state_code", stateCode)
        .maybeSingle();
    }
    // Table itself missing on old databases → behave as "no statewide data".
    if (stateRes.error) {
      if (isMissingSchema(stateRes.error.message)) return { municipal, state: null };
      throw new Error(stateRes.error.message);
    }
    const stateRow = stateRes.data as Record<string, unknown> | null;
    if (!stateRow) return { municipal, state: null };

    const parsedState = parseRegulationRow(stateRow as never, `state:${stateCode}`);
    if (!parsedState) return { municipal, state: null };

    return {
      municipal,
      state: { ...parsedState, scope: "state", stateName: data.stateName ?? stateCode },
    };
  });
