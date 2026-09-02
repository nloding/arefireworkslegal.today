import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client using the new secret-key auth
 * (sb_secret_...). NEVER import this from a module that ends up in the
 * client bundle — the filename `.server.ts` is enforced by the bundler.
 *
 * Always call `getSupabaseAdmin()` INSIDE a server function `.handler()` body,
 * never at module scope, so env vars are read at request time.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.APP_SUPABASE_URL;
  const secretKey = process.env.APP_SUPABASE_SECRET_KEY;
  if (!url || !secretKey) {
    throw new Error(
      "Missing APP_SUPABASE_URL or APP_SUPABASE_SECRET_KEY environment variables.",
    );
  }
  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storage: undefined,
    },
  });
}
