import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { GENERIC_ERROR_MESSAGE, PublicError, toClientError } from "./public-error";
import { RATE_LIMIT_MESSAGE } from "./requests.schema";

describe("toClientError", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  afterEach(() => logged.mockClear());

  it("replaces a database error with the generic message and logs the original", () => {
    const original = new Error('relation "municipalities" does not exist');

    const result = toClientError(original, "getMunicipalityBySlug");

    expect(result.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(logged).toHaveBeenCalledWith("[getMunicipalityBySlug] failed:", original);
  });

  it("does not reveal missing configuration to the client", () => {
    const original = new Error(
      "Missing APP_SUPABASE_URL or APP_SUPABASE_SECRET_KEY environment variables.",
    );

    const result = toClientError(original, "getRegulation");

    expect(result.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(result.message).not.toMatch(/APP_SUPABASE/);
    expect(logged).toHaveBeenCalledWith("[getRegulation] failed:", original);
  });

  it("replaces input validation failures with the generic message", () => {
    const parsed = z.object({ email: z.string().email() }).safeParse({ email: "nope" });
    if (parsed.success) throw new Error("expected validation to fail");

    const result = toClientError(parsed.error, "createMunicipalityRequest");

    expect(result.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(logged).toHaveBeenCalledOnce();
  });

  it("replaces thrown non-Error values with the generic message", () => {
    const result = toClientError({ code: "XX000" }, "getMunicipalitiesForState");

    expect(result.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(logged).toHaveBeenCalledOnce();
  });

  it("still returns the generic message when logging the original error throws", () => {
    const original = new Error("db exploded");
    logged.mockImplementationOnce(() => {
      throw new TypeError("Cannot read properties of undefined (reading 'value')");
    });

    const result = toClientError(original, "getRegulation");

    expect(result.message).toBe(GENERIC_ERROR_MESSAGE);
    expect(logged).toHaveBeenLastCalledWith("[getRegulation] failed:", "Error: db exploded");
  });

  it("passes the rate-limit message through without logging it as a failure", () => {
    const result = toClientError(new PublicError(RATE_LIMIT_MESSAGE), "createMunicipalityRequest");

    expect(result.message).toBe(RATE_LIMIT_MESSAGE);
    expect(logged).not.toHaveBeenCalled();
  });
});
