import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicError } from "./public-error";
import { requestInputSchema } from "./requests.schema";

const rpc = vi.fn();
const notifyNewRequest = vi.fn();
const waitUntil = vi.fn();

vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: () => undefined,
  getRequest: () => Object.assign(new Request("https://example.com/"), { waitUntil }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  getSupabaseAdmin: () => ({ rpc }),
}));
vi.mock("@/lib/request-issues.server", () => ({
  notifyNewRequest: (...args: unknown[]) => notifyNewRequest(...args),
}));

const { submitMunicipalityRequest } = await import("./requests.server");

const input = requestInputSchema.parse({
  municipality: "Springfield",
  state: "Illinois",
  kind: "add",
  email: "Someone@Example.com",
  details: "Ordinance 12-3 bans fireworks",
});

describe("submitMunicipalityRequest", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});

  afterEach(() => {
    rpc.mockReset();
    notifyNewRequest.mockReset();
    waitUntil.mockReset();
  });

  it("files a new request on GitHub without the email or details", async () => {
    rpc.mockResolvedValue({ data: "inserted", error: null });

    await expect(submitMunicipalityRequest(input)).resolves.toEqual({
      ok: true,
      duplicate: false,
    });

    expect(notifyNewRequest).toHaveBeenCalledOnce();
    const [request, options] = notifyNewRequest.mock.calls[0] as [
      Record<string, unknown>,
      { waitUntil?: (promise: Promise<unknown>) => void },
    ];
    expect(request).toEqual({
      kind: "add",
      municipality: "Springfield",
      state: "Illinois",
      receivedAt: expect.any(Date),
    });
    expect(JSON.stringify(request)).not.toMatch(/example\.com|Ordinance/i);

    const work = Promise.resolve();
    options.waitUntil?.(work);
    expect(waitUntil).toHaveBeenCalledWith(work);
  });

  it("doesn't file a duplicate", async () => {
    rpc.mockResolvedValue({ data: "duplicate", error: null });

    await expect(submitMunicipalityRequest(input)).resolves.toEqual({
      ok: true,
      duplicate: true,
    });
    expect(notifyNewRequest).not.toHaveBeenCalled();
  });

  it("doesn't file a rate-limited request", async () => {
    rpc.mockResolvedValue({ data: "rate_limited", error: null });

    await expect(submitMunicipalityRequest(input)).rejects.toBeInstanceOf(PublicError);
    expect(notifyNewRequest).not.toHaveBeenCalled();
  });

  it("doesn't save or file a honeypot submission", async () => {
    await expect(
      submitMunicipalityRequest({ ...input, website: "https://spam.example" }),
    ).resolves.toEqual({ ok: true, duplicate: true });
    expect(rpc).not.toHaveBeenCalled();
    expect(notifyNewRequest).not.toHaveBeenCalled();
  });

  it("doesn't file a request the database rejected", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    await expect(submitMunicipalityRequest(input)).rejects.toThrow("boom");
    expect(notifyNewRequest).not.toHaveBeenCalled();
  });
});
