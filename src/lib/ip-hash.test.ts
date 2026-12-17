import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MIN_IP_HASH_SECRET_LENGTH, hashIp } from "./ip-hash";

const SECRET = "a".repeat(MIN_IP_HASH_SECRET_LENGTH);
const OTHER_SECRET = "b".repeat(MIN_IP_HASH_SECRET_LENGTH);
const IP = "203.0.113.7";

describe("hashIp", () => {
  it("returns the same 64-character hex digest for the same IP and secret", async () => {
    const first = await hashIp(IP, SECRET);

    expect(first).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashIp(IP, SECRET)).toBe(first);
  });

  it("returns a different digest for a different secret", async () => {
    expect(await hashIp(IP, OTHER_SECRET)).not.toBe(await hashIp(IP, SECRET));
  });

  it("returns a different digest for a different IP", async () => {
    expect(await hashIp("2001:db8::1", SECRET)).not.toBe(await hashIp(IP, SECRET));
  });

  it("does not match the plain SHA-256 of the IP", async () => {
    const unkeyed = createHash("sha256").update(IP).digest("hex");

    expect(await hashIp(IP, SECRET)).not.toBe(unkeyed);
  });

  it("matches a known HMAC-SHA-256 value", async () => {
    const expected = createHmac("sha256", SECRET).update(IP).digest("hex");

    expect(await hashIp(IP, SECRET)).toBe(expected);
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["one character short", "a".repeat(MIN_IP_HASH_SECRET_LENGTH - 1)],
  ])("returns no hash when the secret is %s", async (_label, secret) => {
    expect(await hashIp(IP, secret)).toBeUndefined();
  });
});
