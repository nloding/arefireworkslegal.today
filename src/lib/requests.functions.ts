import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  DUPLICATE_MESSAGE,
  RATE_LIMIT_MAX,
  RATE_LIMIT_MESSAGE,
  RATE_LIMIT_WINDOW_MS,
  requestInputSchema,
} from "@/lib/requests.schema";
import { PublicError } from "@/lib/public-error";
import { MIN_IP_HASH_SECRET_LENGTH, hashIp } from "@/lib/ip-hash";

/** What `submit_municipality_request` reports back. */
const submitOutcomeSchema = z.enum(["inserted", "duplicate", "rate_limited"]);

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
 * bypassed by varying the address entered in the form). The limit is checked
 * and the row inserted in a single database call.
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

    // Counts and inserts in one transaction so simultaneous submissions can't
    // all pass the limit (see 20261217000000_atomic_request_rate_limit.sql).
    const { data: outcome, error } = await supabase.rpc("submit_municipality_request", {
      p_municipality: data.municipality,
      p_state: data.state,
      p_email: email,
      p_details: data.details ?? null,
      p_kind: data.kind,
      p_ip_hash: ipHash ?? null,
      p_max: RATE_LIMIT_MAX,
      p_window_seconds: RATE_LIMIT_WINDOW_MS / 1000,
    });
    if (error) throw new Error(error.message);

    switch (submitOutcomeSchema.parse(outcome)) {
      case "rate_limited":
        throw new PublicError(RATE_LIMIT_MESSAGE);
      case "duplicate":
        console.warn(DUPLICATE_MESSAGE);
        return { ok: true, duplicate: true };
      case "inserted":
        return { ok: true, duplicate: false };
    }
  });
