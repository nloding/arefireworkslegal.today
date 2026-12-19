import { getRequest, getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/integrations/supabase/client.server";
import { MIN_IP_HASH_SECRET_LENGTH, hashIp } from "@/lib/ip-hash";
import { PublicError } from "@/lib/public-error";
import { notifyNewRequest } from "@/lib/request-issues.server";
import {
  DUPLICATE_MESSAGE,
  RATE_LIMIT_MAX,
  RATE_LIMIT_MESSAGE,
  RATE_LIMIT_WINDOW_MS,
  type requestInputSchema,
} from "@/lib/requests.schema";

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
 * Cloudflare's `waitUntil`, which Nitro attaches to the request so work can
 * finish after the response is sent. Absent in other runtimes.
 */
function getWaitUntil(): ((promise: Promise<unknown>) => void) | undefined {
  const request = getRequest();
  if (!("waitUntil" in request) || typeof request.waitUntil !== "function") return undefined;
  const { waitUntil } = request;
  return (promise) => {
    waitUntil.call(request, promise);
  };
}

/**
 * Record a user request for us to add rules for a municipality.
 * Backend-only: uses the secret-key Supabase client.
 * Abuse controls: honeypot field, a unique index on (email, municipality,
 * state) that collapses duplicate submissions, and a rate limit keyed on
 * *both* email and a keyed hash of the IP (email alone is trivially
 * bypassed by varying the address entered in the form). The limit is checked
 * and the row inserted in a single database call.
 * Each newly saved request is also filed as a GitHub issue without the
 * requester's email or details (src/lib/request-issues.server.ts).
 */
export async function submitMunicipalityRequest(
  data: z.output<typeof requestInputSchema>,
): Promise<{ ok: true; duplicate: boolean }> {
  // Honeypot: a real person never fills this in. Pretend success.
  if (data.website) return { ok: true, duplicate: true };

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
      await notifyNewRequest(
        {
          kind: data.kind,
          municipality: data.municipality,
          state: data.state,
          receivedAt: new Date(),
        },
        { waitUntil: getWaitUntil() },
      );
      return { ok: true, duplicate: false };
  }
}
