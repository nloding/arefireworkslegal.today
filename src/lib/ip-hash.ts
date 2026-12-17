/** Shortest `APP_IP_HASH_SECRET` accepted; anything shorter counts as unset. */
export const MIN_IP_HASH_SECRET_LENGTH = 32;

/**
 * HMAC-SHA-256 hex digest of a submitter's IP, keyed with a server-only
 * secret. Used so we never store a raw IP, and so the stored value can't be
 * reversed by hashing every possible address without also knowing the secret.
 * Returns undefined when the secret is missing or too short — never an
 * unkeyed hash.
 */
export async function hashIp(ip: string, secret: string | undefined): Promise<string | undefined> {
  if (secret === undefined || secret.length < MIN_IP_HASH_SECRET_LENGTH) return undefined;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(ip));
  return [...new Uint8Array(signature)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
