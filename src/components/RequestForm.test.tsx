import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";
import { RequestForm } from "./RequestForm";

vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/requests.functions", () => ({ createMunicipalityRequest: vi.fn() }));

const attrs = (html: string, name: string) =>
  [...html.matchAll(new RegExp(` ${name}="([^"]+)"`, "g"))].map((match) => match[1]);

function renderForm(children: ReactNode) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  return renderToStaticMarkup(
    <RouterContextProvider router={router}>{children}</RouterContextProvider>,
  );
}

describe("RequestForm", () => {
  it("keeps each form's labels on its own fields when two forms share a page", () => {
    const html = renderForm(
      <>
        <RequestForm municipality="Detroit" state="Michigan" />
        <RequestForm municipality="Detroit" state="Michigan" mode="correction" />
      </>,
    );
    const forms = html.split("</form>").slice(0, -1);
    expect(forms).toHaveLength(2);

    const allIds = attrs(html, "id");
    expect(new Set(allIds).size).toBe(allIds.length);

    for (const form of forms) {
      const ids = attrs(form, "id");
      const targets = attrs(form, "for");
      // website (honeypot), email, details
      expect(targets).toHaveLength(3);
      for (const target of targets) expect(ids).toContain(target);
    }
  });
  it.each(["add", "correction"] as const)("links the %s form to its privacy policy", (mode) => {
    const html = renderForm(<RequestForm municipality="Detroit" state="Michigan" mode={mode} />);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain("No marketing emails");
    expect(html).not.toMatch(/Never shared|we&#x27;ll notify you|we&#x27;ll email you/i);
  });
});
