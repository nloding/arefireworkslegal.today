import { z } from "zod";
import type { RequestKind } from "@/lib/requests.schema";

/**
 * Opens a public GitHub issue for each new town request, so requests get
 * noticed without anyone watching the database. Issues never carry the
 * requester's email, details or IP hash: those stay in `municipality_requests`.
 */

/** Labels to filter issues by. They must exist in the repo (see .dev.vars.example). */
export const REQUEST_ISSUE_LABELS = {
  add: "add-municipality",
  correction: "rules-correction",
} as const satisfies Record<RequestKind, string>;

const TITLE_PREFIXES = {
  add: "Request to add",
  correction: "Rules correction",
} as const satisfies Record<RequestKind, string>;

/** Total time allowed for every GitHub call made for one request. */
export const GITHUB_TIMEOUT_MS = 5_000;

const GITHUB_API = "https://api.github.com";
/** GitHub rejects longer issue titles. */
const MAX_TITLE_LENGTH = 256;
const PAGE_SIZE = 100;
const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;

/** The non-personal parts of a newly saved request. */
export type NewRequest = {
  readonly kind: RequestKind;
  readonly municipality: string;
  readonly state: string;
  readonly receivedAt: Date;
};

export type GitHubConfig = { readonly token: string; readonly repo: string };

type Env = Readonly<Record<string, string | undefined>>;
type WaitUntil = (promise: Promise<unknown>) => void;

/** Reads the GitHub settings, or returns undefined when they're missing or invalid. */
export function readGitHubConfig(env: Env): GitHubConfig | undefined {
  const token = env.APP_GITHUB_TOKEN?.trim();
  const repo = env.APP_GITHUB_REPO?.trim();
  if (!token || !repo || !REPO_PATTERN.test(repo)) return undefined;
  return { token, repo };
}

/** Visitor text on one line: control characters and runs of whitespace become one space. */
function toSingleLine(text: string): string {
  return text.replace(/[\p{Cc}\p{Cf}\p{Z}\s]+/gu, " ").trim();
}

/**
 * Identifies repeat requests: a SHA-256 hex digest of the request kind, town
 * and state, ignoring case and spacing. Hashing the parts as a JSON array keeps
 * "A, B" + "C" distinct from "A" + "B, C".
 */
export async function requestIssueKey(request: NewRequest): Promise<string> {
  const normalize = (text: string) => toSingleLine(text).normalize("NFC").toLowerCase();
  const data = new TextEncoder().encode(
    JSON.stringify([request.kind, normalize(request.municipality), normalize(request.state)]),
  );
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function keyMarker(key: string): string {
  return `<!-- request-key: ${key} -->`;
}

/** Breaks @mentions and #references in plain-text titles with a zero-width space. */
function defuseTitleText(text: string): string {
  return toSingleLine(text).replace(/[@#]/g, "$&\u200B");
}

export function requestIssueTitle(request: NewRequest): string {
  const title = `${TITLE_PREFIXES[request.kind]}: ${defuseTitleText(request.municipality)}, ${defuseTitleText(request.state)}`;
  const codePoints = [...title];
  return codePoints.length <= MAX_TITLE_LENGTH
    ? title
    : `${codePoints.slice(0, MAX_TITLE_LENGTH - 1).join("")}…`;
}

/**
 * An inline code span GitHub shows literally, so visitor text can't mention
 * anyone or add references, links, images or HTML. The fence is longer than
 * any backtick run in the text, so the text can't close it.
 */
function codeSpan(text: string): string {
  const line = toSingleLine(text);
  const runs = line.match(/`+/g) ?? [];
  const fence = "`".repeat(Math.max(0, ...runs.map((run) => run.length)) + 1);
  return `${fence} ${line} ${fence}`;
}

function formatUtc(date: Date): string {
  return `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

export function requestIssueBody(request: NewRequest, key: string): string {
  return [
    `- **Town:** ${codeSpan(request.municipality)}`,
    `- **State:** ${codeSpan(request.state)}`,
    `- **Request type:** ${request.kind}`,
    `- **Received:** ${formatUtc(request.receivedAt)}`,
    "",
    "The requester's contact details are in the `municipality_requests` table. Look them up by town, state and request type.",
    "",
    keyMarker(key),
  ].join("\n");
}

class GitHubError extends Error {
  override name = "GitHubError";
  constructor(
    readonly status: number,
    readonly step: string,
  ) {
    super(`GitHub returned HTTP ${status} while ${step}`);
  }
}

const issueListSchema = z.array(
  z.object({
    number: z.number().int(),
    body: z.string().nullish(),
    pull_request: z.unknown().optional(),
  }),
);

/** Logs a failure by status code or error type only, never the request's contents. */
function logFailure(kind: RequestKind, error: unknown): void {
  const reason =
    error instanceof GitHubError
      ? error.message
      : error instanceof Error
        ? error.name
        : "unknown error";
  console.error(`[request-issue] Couldn't file a new ${kind} request on GitHub: ${reason}`);
}

type GitHubClient = (path: string, init?: { method: "POST"; body: unknown }) => Promise<Response>;

function createClient(config: GitHubConfig, fetchImpl: typeof fetch): GitHubClient {
  const signal = AbortSignal.timeout(GITHUB_TIMEOUT_MS);
  return (path, init) =>
    fetchImpl(`${GITHUB_API}/repos/${config.repo}${path}`, {
      method: init?.method ?? "GET",
      body: init ? JSON.stringify(init.body) : undefined,
      signal,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
        "User-Agent": "arefireworkslegal.today",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
}

/**
 * The open issue with this label whose body carries this key, if any. Reads
 * every page. GITHUB_TIMEOUT_MS bounds this together with the comment or new
 * issue that follows, so a lookup that runs out of time files nothing (the
 * failure is logged).
 */
async function findOpenIssue(
  github: GitHubClient,
  label: string,
  key: string,
): Promise<number | undefined> {
  const marker = keyMarker(key);
  for (let page = 1; ; page++) {
    const params = new URLSearchParams({
      state: "open",
      labels: label,
      per_page: String(PAGE_SIZE),
      page: String(page),
    });
    const response = await github(`/issues?${params}`);
    if (!response.ok) throw new GitHubError(response.status, "looking for an open issue");
    const issues = issueListSchema.parse(await response.json());
    const match = issues.find(
      (issue) => issue.pull_request === undefined && issue.body?.includes(marker),
    );
    if (match) return match.number;
    if (issues.length < PAGE_SIZE) return undefined;
  }
}

/**
 * Comments on the open issue for the same town, state and kind, or opens a new
 * issue. If the lookup fails, opens a new issue rather than guess. Never
 * rejects: failures are logged.
 */
export async function fileRequestIssue(
  request: NewRequest,
  config: GitHubConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  try {
    const github = createClient(config, fetchImpl);
    const label = REQUEST_ISSUE_LABELS[request.kind];
    const key = await requestIssueKey(request);

    let existing: number | undefined;
    try {
      existing = await findOpenIssue(github, label, key);
    } catch (error) {
      logFailure(request.kind, error);
    }

    if (existing !== undefined) {
      const response = await github(`/issues/${existing}/comments`, {
        method: "POST",
        body: { body: `Another request received at ${formatUtc(request.receivedAt)}.` },
      });
      if (!response.ok) throw new GitHubError(response.status, "commenting on an issue");
      return;
    }

    const response = await github("/issues", {
      method: "POST",
      body: {
        title: requestIssueTitle(request),
        body: requestIssueBody(request, key),
        labels: [label],
      },
    });
    if (!response.ok) throw new GitHubError(response.status, "opening an issue");
  } catch (error) {
    logFailure(request.kind, error);
  }
}

/**
 * Files a new request on GitHub without failing the visitor's submission. With
 * `waitUntil` the work continues after the response is sent; without it, the
 * response waits at most GITHUB_TIMEOUT_MS. Skipped, with a warning, when
 * GitHub isn't configured.
 */
export async function notifyNewRequest(
  request: NewRequest,
  options: { waitUntil?: WaitUntil; env?: Env; fetch?: typeof fetch } = {},
): Promise<void> {
  const config = readGitHubConfig(options.env ?? process.env);
  if (!config) {
    console.warn(
      "Skipping the GitHub issue for a new request: APP_GITHUB_TOKEN or APP_GITHUB_REPO is missing or invalid.",
    );
    return;
  }
  const task = fileRequestIssue(request, config, options.fetch);
  if (options.waitUntil) options.waitUntil(task);
  else await task;
}
