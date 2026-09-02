## Remaining gaps (excluding the Supabase key swap and SSR topics)

Grouped by how much they affect real users. Nothing here is built yet — tell me which groups to do and I'll turn them into a build plan.

### 1. Data coverage is the biggest gap

- 224 municipalities are seeded, but only **15 have regulation rows**. ~93% of picks land on the "we don't have verified data" screen.
- No `states`-level fallback: many states have a statewide default (permitted days/hours) that would be a better answer than nothing.
- Proposal: add a `state_default` regulation row concept — if no municipal row exists, fall back to the state rule and label the answer clearly as "statewide rule, your town may be stricter."

### 2. Answer correctness

`src/lib/answer.ts` has three real bugs waiting:

- **Midnight wrap** — a window like 2100–0100 evaluates as `nowInside === false` for the entire evening, since it compares minutes numerically.
- **Date ranges** — the schema only supports single `MM-DD` entries. Las Vegas' seeded statute text says "June 28 through July 4" but only `07-04` is encoded. Needs either a `dateEnd` field or expanded rows.
- **Timezone** — `todayKey()` uses whatever clock is running (server tz during SSR, visitor tz on the client). Should be resolved against the municipality's timezone; at minimum store a `timezone` column and evaluate against it.

### 3. Missing legal disclaimer

There is no "this is informational, not legal advice, verify with your local fire marshal" text anywhere in the app. For an app that people act on, this is the highest-risk omission. Should appear under the answer and in the footer.

### 4. No freshness signal

`regulations` has no `updated_at` / `verified_on`. Users get a confident YES/NO with no idea whether the row was checked last week or two years ago. Add the column, surface "Last verified {date}" under the statute.

### 5. No shareable URLs

Selection lives entirely in `useState` in `src/routes/index.tsx`. Consequences: can't link someone to `/mi/detroit`, browser back doesn't step back through the flow, refresh loses the answer, and there are no per-town pages for search traffic. Moving to route params (`/$state/$municipality`) fixes all four at once.

### 6. SEO gaps on the main route

- `src/routes/index.tsx` has **no `head()`** at all — it inherits the generic root title. Every content route needs its own.
- No JSON-LD. Per-town pages (from item 5) would be strong `FAQPage` / `GovernmentService` candidates.

### 7. Request form has no abuse controls

- No rate limiting on `createMunicipalityRequest` — the endpoint is public and inserts unbounded rows.
- No uniqueness constraint, so the same person can spam duplicates for one town.
- No admin surface: submitted emails sit in a table nobody reads, and nobody who requested a town ever hears back.

### 8. Database hygiene

- No index on `municipalities.state_code`, which is the one column every dropdown query filters on.
- No `updated_at` triggers on any table.

### 9. Zero tests

`answer.ts` is pure, deterministic, and the single place a bug produces a wrong legal answer — it's the obvious first test target (window matching, midnight wrap, empty `dates`).

### Suggested order

1. Legal disclaimer (item 3) — smallest, highest risk reduction.
2. `answer.ts` fixes + tests (items 2, 9).
3. Freshness column + display (item 4).
4. Route params / shareable URLs + per-route `head()` (items 5, 6).
5. State-level fallback + broader seeding (item 1).
6. Rate limiting, index, admin view (items 7, 8).
7. **Remove SSR** — render the app client-side only.

### Step 7 detail: removing SSR

Decision: the app renders in the browser only. Rationale (yours): timezone
correctness is much simpler when the only clock involved is the visitor's, and
the app is small enough that SSR buys little.

What this means concretely:

- Set `ssr: false` on the content routes (`/`, `/why`), so the server ships a
  shell and React renders everything after hydration. Server functions keep
  working exactly as they do now — they are plain RPC endpoints, unaffected by
  SSR being off.
- The Supabase secret key stays server-side. Nothing about the backend-only
  data access changes; only where the HTML is produced changes.
- Keep `src/server.ts` and the error-page wrapper: they still handle request
  errors and server-function failures.
- `head()` metadata still emits from the route config, but crawlers that don't
  run JS will see less content. That is the tradeoff being accepted here, and it
  conflicts with item 6 (SEO) and the per-town-pages benefit in item 5 — worth
  flagging, but I'll follow your call.
- Any evaluation logic in `answer.ts` can then safely assume the browser clock,
  which removes the server/client divergence noted in item 2 (per-municipality
  timezone data is still worth having for travelers, but is no longer required
  for correctness).

