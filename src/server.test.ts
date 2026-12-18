import { afterEach, describe, expect, it, vi } from "vitest";
import { SECURITY_HEADERS } from "./lib/security-headers";

const entryFetch = vi.fn<(request: Request) => Promise<Response>>();

vi.mock("@tanstack/react-start/server-entry", () => ({
  default: { fetch: (request: Request) => entryFetch(request) },
}));

const { default: server } = await import("./server");

function expectSecurityHeaders(response: Response) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    expect(response.headers.get(name), name).toBe(value);
  }
}

describe("server fetch", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  afterEach(() => {
    entryFetch.mockReset();
    logged.mockClear();
  });

  it("adds security headers to a rendered page", async () => {
    entryFetch.mockResolvedValue(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
    );

    const response = await server.fetch(new Request("https://example.com/"), {}, {});

    expect(response.status).toBe(200);
    expectSecurityHeaders(response);
  });

  it("adds security headers to a redirect", async () => {
    entryFetch.mockResolvedValue(Response.redirect("https://example.com/ny/albany", 307));

    const response = await server.fetch(new Request("https://example.com/old"), {}, {});

    expect(response.status).toBe(307);
    expectSecurityHeaders(response);
  });

  it("adds security headers to the error page when rendering throws", async () => {
    entryFetch.mockRejectedValue(new Error("boom"));

    const response = await server.fetch(new Request("https://example.com/"), {}, {});

    expect(response.status).toBe(500);
    expect(await response.text()).toContain("This page didn't load");
    expectSecurityHeaders(response);
  });

  it("adds security headers to the error page that replaces an h3 swallowed error", async () => {
    entryFetch.mockResolvedValue(
      Response.json({ unhandled: true, message: "HTTPError" }, { status: 500 }),
    );

    const response = await server.fetch(new Request("https://example.com/"), {}, {});

    expect(response.status).toBe(500);
    expect(response.headers.get("content-type")).toContain("text/html");
    expectSecurityHeaders(response);
  });
});
