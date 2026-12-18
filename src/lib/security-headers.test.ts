import { describe, expect, it } from "vitest";
import staticHeadersFile from "../../public/_headers?raw";
import { SECURITY_HEADERS, withSecurityHeaders } from "./security-headers";

function expectSecurityHeaders(response: Response) {
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    expect(response.headers.get(name), name).toBe(value);
  }
}

describe("withSecurityHeaders", () => {
  it("adds every header to a normal response without touching status or body", async () => {
    const response = new Response("<p>hi</p>", {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });

    const result = withSecurityHeaders(response);

    expectSecurityHeaders(result);
    expect(result.status).toBe(404);
    expect(result.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(await result.text()).toBe("<p>hi</p>");
  });

  it("copies a redirect whose headers are immutable", () => {
    const redirect = Response.redirect("https://example.com/ny/albany", 307);
    expect(() => redirect.headers.set("x-test", "1")).toThrow(TypeError);

    const result = withSecurityHeaders(redirect);

    expectSecurityHeaders(result);
    expect(result.status).toBe(307);
    expect(result.headers.get("location")).toBe("https://example.com/ny/albany");
  });

  it("passes a streaming body through without reading it", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("chunk"));
        controller.close();
      },
    });
    const response = new Response(stream);

    const result = withSecurityHeaders(response);

    expect(result.bodyUsed).toBe(false);
    expect(await result.text()).toBe("chunk");
  });

  it("keeps a value a handler already set", () => {
    const response = new Response(null, { headers: { "X-Frame-Options": "SAMEORIGIN" } });

    const result = withSecurityHeaders(response);

    expect(result.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(result.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });
});

describe("public/_headers", () => {
  it("applies exactly SECURITY_HEADERS to every static path", () => {
    const [path, ...lines] = staticHeadersFile.trimEnd().split("\n");
    const parsed = Object.fromEntries(
      lines.map((line) => {
        const separator = line.indexOf(":");
        return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
      }),
    );

    expect(path).toBe("/*");
    expect(parsed).toEqual(SECURITY_HEADERS);
  });
});
