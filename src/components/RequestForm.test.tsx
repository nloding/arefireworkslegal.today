import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RequestForm } from "./RequestForm";

vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/requests.functions", () => ({ createMunicipalityRequest: vi.fn() }));

const attrs = (html: string, name: string) =>
  [...html.matchAll(new RegExp(` ${name}="([^"]+)"`, "g"))].map((match) => match[1]);

describe("RequestForm", () => {
  it("keeps each form's labels on its own fields when two forms share a page", () => {
    const html = renderToStaticMarkup(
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
});
