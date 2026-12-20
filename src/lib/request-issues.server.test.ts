import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type GitHubConfig,
  type NewRequest,
  fileRequestIssue,
  notifyNewRequest,
  readGitHubConfig,
  requestIssueBody,
  requestIssueKey,
  requestIssueTitle,
} from "./request-issues.server";

const CONFIG: GitHubConfig = { token: "github_pat_test", repo: "owner/repo" };
const ENV = { APP_GITHUB_TOKEN: CONFIG.token, APP_GITHUB_REPO: CONFIG.repo };
const API = "https://api.github.com/repos/owner/repo";

const springfield: NewRequest = {
  kind: "add",
  municipality: "Springfield",
  state: "Illinois",
  receivedAt: new Date("2026-07-04T21:30:05.123Z"),
};

type Call = { url: string; method: string; body: unknown; headers: Record<string, string> };

/** A fake GitHub API: `respond` returns each call's response; every call is recorded. */
function fakeGitHub(respond: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchImpl = vi.fn<typeof fetch>(async (input, init) => {
    const call: Call = {
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
    calls.push(call);
    return respond(call);
  });
  return { calls, fetchImpl };
}

const json = (value: unknown, status = 200) => Response.json(value, { status });

/** Answers issue lookups with `pages` (one array per page) and accepts every POST. */
function respondWith(pages: unknown[][]) {
  return (call: Call) => {
    if (call.method === "POST") return json({}, 201);
    const page = Number(new URL(call.url).searchParams.get("page"));
    return json(pages[page - 1] ?? []);
  };
}

async function openIssueFor(request: NewRequest, number = 7) {
  return { number, body: requestIssueBody(request, await requestIssueKey(request)) };
}

const errors = vi.spyOn(console, "error").mockImplementation(() => {});
const warnings = vi.spyOn(console, "warn").mockImplementation(() => {});

afterEach(() => {
  errors.mockClear();
  warnings.mockClear();
});

describe("readGitHubConfig", () => {
  it("reads the token and repo", () => {
    expect(readGitHubConfig(ENV)).toEqual(CONFIG);
  });

  it.each([
    ["the token is missing", { APP_GITHUB_REPO: "owner/repo" }],
    ["the repo is missing", { APP_GITHUB_TOKEN: "t" }],
    ["the token is blank", { APP_GITHUB_TOKEN: " ", APP_GITHUB_REPO: "owner/repo" }],
    ["the repo isn't owner/name", { APP_GITHUB_TOKEN: "t", APP_GITHUB_REPO: "owner/repo/x" }],
  ])("returns nothing when %s", (_label, env) => {
    expect(readGitHubConfig(env)).toBeUndefined();
  });
});

describe("requestIssueTitle", () => {
  it("names the town and state of an add request", () => {
    expect(requestIssueTitle(springfield)).toBe("Request to add: Springfield, Illinois");
  });

  it("names the town and state of a correction", () => {
    expect(requestIssueTitle({ ...springfield, kind: "correction" })).toBe(
      "Rules correction: Springfield, Illinois",
    );
  });

  it("puts the name on one line", () => {
    expect(requestIssueTitle({ ...springfield, municipality: "Ann\n\n  Arbor\t" })).toBe(
      "Request to add: Ann Arbor, Illinois",
    );
  });

  it("breaks mentions and issue references", () => {
    const title = requestIssueTitle({ ...springfield, municipality: "@octocat #1" });

    expect(title).not.toMatch(/@octocat|#1/);
    expect(title.replaceAll("\u200B", "")).toBe("Request to add: @octocat #1, Illinois");
  });

  it("keeps the title within GitHub's 256-character limit", () => {
    const title = requestIssueTitle({
      ...springfield,
      municipality: "a".repeat(200),
      state: "b".repeat(200),
    });

    expect([...title]).toHaveLength(256);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("requestIssueKey", () => {
  it("is the same regardless of case and spacing", async () => {
    const variant = { ...springfield, municipality: "  SPRINGFIELD ", state: "illinois" };

    expect(await requestIssueKey(variant)).toBe(await requestIssueKey(springfield));
  });

  it("differs by request type", async () => {
    expect(await requestIssueKey({ ...springfield, kind: "correction" })).not.toBe(
      await requestIssueKey(springfield),
    );
  });

  it("keeps a comma in the town name from matching a different town and state", async () => {
    const a = { ...springfield, municipality: "A, B", state: "C" };
    const b = { ...springfield, municipality: "A", state: "B, C" };

    expect(requestIssueTitle(a)).toBe(requestIssueTitle(b));
    expect(await requestIssueKey(a)).not.toBe(await requestIssueKey(b));
  });
});

describe("requestIssueBody", () => {
  it("lists the town, state, request type and time, and the hidden key", () => {
    expect(requestIssueBody(springfield, "abc123")).toBe(
      [
        "- **Town:** ` Springfield `",
        "- **State:** ` Illinois `",
        "- **Request type:** add",
        "- **Received:** 2026-07-04 21:30:05 UTC",
        "",
        "The requester's contact details are in the `municipality_requests` table. Look them up by town, state and request type.",
        "",
        "<!-- request-key: abc123 -->",
      ].join("\n"),
    );
  });

  it("keeps hostile text inside a code span it can't close", () => {
    const body = requestIssueBody(
      { ...springfield, municipality: "x `` @octocat #1 <img src=x> [a](https://e.com)\n\nmore" },
      "k",
    );

    expect(body).toContain(
      "- **Town:** ``` x `` @octocat #1 <img src=x> [a](https://e.com) more ```\n",
    );
  });
});

describe("fileRequestIssue", () => {
  it("opens a labeled issue when there's no open issue for the town", async () => {
    const { calls, fetchImpl } = fakeGitHub(respondWith([[]]));

    await fileRequestIssue(springfield, CONFIG, fetchImpl);

    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      `GET ${API}/issues?state=open&labels=add-municipality&per_page=100&page=1`,
      `POST ${API}/issues`,
    ]);
    expect(calls[1]?.body).toEqual({
      title: "Request to add: Springfield, Illinois",
      body: requestIssueBody(springfield, await requestIssueKey(springfield)),
      labels: ["add-municipality"],
    });
    expect(calls[0]?.headers.Authorization).toBe("Bearer github_pat_test");
    expect(errors).not.toHaveBeenCalled();
  });

  it("labels a correction rules-correction", async () => {
    const correction = { ...springfield, kind: "correction" as const };
    const { calls, fetchImpl } = fakeGitHub(respondWith([[]]));

    await fileRequestIssue(correction, CONFIG, fetchImpl);

    expect(new URL(calls[0]!.url).searchParams.get("labels")).toBe("rules-correction");
    expect(calls[1]?.body).toMatchObject({
      title: "Rules correction: Springfield, Illinois",
      labels: ["rules-correction"],
    });
  });

  it("comments on the open issue for the same town and state", async () => {
    const repeat = { ...springfield, municipality: "springfield " };
    const { calls, fetchImpl } = fakeGitHub(respondWith([[await openIssueFor(springfield, 7)]]));

    await fileRequestIssue(repeat, CONFIG, fetchImpl);

    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      `GET ${API}/issues?state=open&labels=add-municipality&per_page=100&page=1`,
      `POST ${API}/issues/7/comments`,
    ]);
    expect(calls[1]?.body).toEqual({
      body: "Another request received at 2026-07-04 21:30:05 UTC.",
    });
  });

  it("finds a matching issue on a later page", async () => {
    const others = Array.from({ length: 100 }, (_, i) => ({ number: 100 + i, body: "other" }));
    const { calls, fetchImpl } = fakeGitHub(
      respondWith([others, [await openIssueFor(springfield, 42)]]),
    );

    await fileRequestIssue(springfield, CONFIG, fetchImpl);

    expect(calls.at(-1)?.url).toBe(`${API}/issues/42/comments`);
  });

  it("keeps looking past the first 1,000 open issues", async () => {
    const fullPages = Array.from({ length: 10 }, (_, page) =>
      Array.from({ length: 100 }, (_, i) => ({ number: 1000 + page * 100 + i, body: "other" })),
    );
    const { calls, fetchImpl } = fakeGitHub(
      respondWith([...fullPages, [await openIssueFor(springfield, 42)]]),
    );

    await fileRequestIssue(springfield, CONFIG, fetchImpl);

    expect(calls.filter((c) => c.method === "GET")).toHaveLength(11);
    expect(calls.at(-1)?.url).toBe(`${API}/issues/42/comments`);
    expect(calls.some((c) => c.url === `${API}/issues`)).toBe(false);
  });

  it("opens a new issue when only other towns have open issues", async () => {
    const { calls, fetchImpl } = fakeGitHub(
      respondWith([[await openIssueFor({ ...springfield, municipality: "Shelbyville" })]]),
    );

    await fileRequestIssue(springfield, CONFIG, fetchImpl);

    expect(calls.at(-1)?.url).toBe(`${API}/issues`);
  });

  it("ignores pull requests that carry the key", async () => {
    const pull = { ...(await openIssueFor(springfield)), pull_request: {} };
    const { calls, fetchImpl } = fakeGitHub(respondWith([[pull]]));

    await fileRequestIssue(springfield, CONFIG, fetchImpl);

    expect(calls.at(-1)?.url).toBe(`${API}/issues`);
  });

  it("opens a new issue when the lookup fails", async () => {
    const { calls, fetchImpl } = fakeGitHub((call) =>
      call.method === "GET" ? json({ message: "boom" }, 500) : json({}, 201),
    );

    await fileRequestIssue(springfield, CONFIG, fetchImpl);

    expect(calls.at(-1)?.url).toBe(`${API}/issues`);
    expect(errors).toHaveBeenCalledWith(
      "[request-issue] Couldn't file a new add request on GitHub: GitHub returned HTTP 500 while looking for an open issue",
    );
  });

  it("logs a failed create by status code without throwing", async () => {
    const { fetchImpl } = fakeGitHub((call) =>
      call.method === "GET" ? json([]) : json({ message: "Bad credentials" }, 401),
    );

    await expect(fileRequestIssue(springfield, CONFIG, fetchImpl)).resolves.toBeUndefined();
    expect(errors).toHaveBeenCalledWith(
      "[request-issue] Couldn't file a new add request on GitHub: GitHub returned HTTP 401 while opening an issue",
    );
  });

  it("logs a network failure by error type without throwing", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));

    await expect(fileRequestIssue(springfield, CONFIG, fetchImpl)).resolves.toBeUndefined();
    expect(errors).toHaveBeenLastCalledWith(
      "[request-issue] Couldn't file a new add request on GitHub: TypeError",
    );
  });

  it("gives every call a timeout signal", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(json([]));

    await fileRequestIssue(springfield, CONFIG, fetchImpl);

    for (const [, init] of fetchImpl.mock.calls) {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
  });
});

describe("notifyNewRequest", () => {
  it("skips GitHub with a warning when it isn't configured", async () => {
    const { fetchImpl } = fakeGitHub(respondWith([[]]));

    await notifyNewRequest(springfield, { env: {}, fetch: fetchImpl });

    expect(fetchImpl).not.toHaveBeenCalled();
    expect(warnings).toHaveBeenCalledOnce();
  });

  it("files the issue before returning when there's no waitUntil", async () => {
    const { calls, fetchImpl } = fakeGitHub(respondWith([[]]));

    await notifyNewRequest(springfield, { env: ENV, fetch: fetchImpl });

    expect(calls).toHaveLength(2);
  });

  it("hands the work to waitUntil when the runtime provides it", async () => {
    const { calls, fetchImpl } = fakeGitHub(respondWith([[]]));
    const waitUntil = vi.fn<(promise: Promise<unknown>) => void>();

    await notifyNewRequest(springfield, { env: ENV, fetch: fetchImpl, waitUntil });

    expect(waitUntil).toHaveBeenCalledOnce();
    await waitUntil.mock.calls[0]?.[0];
    expect(calls).toHaveLength(2);
  });
});
