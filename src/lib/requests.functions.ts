import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import {
  DUPLICATE_MESSAGE,
  RATE_LIMIT_MAX,
  RATE_LIMIT_MESSAGE,
  RATE_LIMIT_WINDOW_MS,
  requestInputSchema,
} from "@/lib/requests.schema";
import { PublicError } from "@/lib/public-error";
import { MIN_IP_HASH_SECRET_LENGTH, hashIp } from "@/lib/ip-hash";

/** Cloudflare always sets this on requests that reach a Worker. */
function getClientIp(): string | undefined {
  return (
    getRequestHeader("cf-connecting-ip") ??
    getRequestHeader("x-forwarded-for")?.split(",")[0]?.trim()
  );
}

/**
 * Record a user request for us to add rules for a municipality.
 * Backend-only: uses the secret-key Supabase client.
 * Abuse controls: honeypot field, a unique index on (email, municipality,
 * state) that collapses duplicate submissions, and a rate limit keyed on
 * *both* email and a keyed hash of the IP (email alone is trivially
 * bypassed by varying the address entered in the form).
 */
export const createMunicipalityRequest = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => requestInputSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: true; duplicate: boolean }> => {
    // Honeypot: a real person never fills this in. Pretend success.
    if (data.website) return { ok: true, duplicate: true };

    const { getSupabaseAdmin } = await import("@/integrations/supabase/client.server");
    const supabase = getSupabaseAdmin();
    const email = data.email.toLowerCase();
    const ip = getClientIp();
    const ipHash = ip ? await hashIp(ip, process.env.APP_IP_HASH_SECRET) : undefined;
    if (ip && !ipHash) {
      console.error(
        `Skipping IP rate limit: APP_IP_HASH_SECRET is missing or shorter than ${MIN_IP_HASH_SECRET_LENGTH} characters.`,
      );
    }

    const since = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
    const { count, error: countError } = await supabase
      .from("municipality_requests")
      .select("id", { count: "exact", head: true })
      .ilike("email", email)
      .gte("created_at", since);
    if (countError) throw new Error(countError.message);
    if ((count ?? 0) >= RATE_LIMIT_MAX) throw new PublicError(RATE_LIMIT_MESSAGE);

    if (ipHash) {
      const { count: ipCount, error: ipCountError } = await supabase
        .from("municipality_requests")
        .select("id", { count: "exact", head: true })
        .eq("ip_hash", ipHash)
        .gte("created_at", since);
      // Older databases (pre-ip_hash migration) have no `ip_hash` column —
      // skip the IP check rather than breaking the endpoint.
      if (ipCountError) {
        if (!/(does not exist|schema cache)/i.test(ipCountError.message))
          throw new Error(ipCountError.message);
        console.warn(`Skipping IP rate limit: ${ipCountError.message}`);
      } else if ((ipCount ?? 0) >= RATE_LIMIT_MAX) {
        throw new PublicError(RATE_LIMIT_MESSAGE);
      }
    }

    const row = {
      municipality: data.municipality,
      state: data.state,
      email,
      details: data.details ?? null,
    };

    let { error } = await supabase
      .from("municipality_requests")
      .insert({ ...row, kind: data.kind, ip_hash: ipHash ?? null });

    // Older databases (pre-003 migration or pre-ip_hash migration) may be
    // missing `kind` and/or `ip_hash`.
    if (error && /(does not exist|schema cache)/i.test(error.message)) {
      ({ error } = await supabase
        .from("municipality_requests")
        .insert({ ...row, kind: data.kind }));
    }
    if (error && /(does not exist|schema cache)/i.test(error.message)) {
      ({ error } = await supabase.from("municipality_requests").insert(row));
    }

    if (error) {
      // 23505 = unique violation from municipality_requests_unique_idx.
      if (error.code === "23505") {
        console.warn(DUPLICATE_MESSAGE);
        return { ok: true, duplicate: true };
      }
      throw new Error(error.message);
    }
    return { ok: true, duplicate: false };
  });
