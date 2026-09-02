# Less authoritative answers when we only have state rules

## What changes on the town page

1. **State-only answers get an asterisk.** When the only rule we have is the statewide one, the big answer reads `YES*` / `NO*`. The asterisk ties to the caveat below it.

2. **Bigger caveat.** The "We don't have a verified rule for <town> yet — this is the statewide <State> rule" box grows from small text to a clearly readable size (base/large, not headline-sized), with the town's name and "statewide rule" emphasized.

3. **Request municipal rules from the state-only page.** Under the caveat, a button: "Request the rules for <town>". Clicking it reveals the same request form used when we have no data at all, scrolled into view.

4. **Show both rule sets when we have both.** For a town like Detroit that has local rules and its state has statewide rules, the page renders: answer card -> "The local rules" card -> "The statewide rules" card (clearly labeled as background/context, not the operative rule).

5. **Verified date in a card footer.** Each rules card (local and statewide) gets a footer line: "Verified correct on DD/MM/YYYY." When we have no verified date on record, the footer says the date is unknown instead of inventing one.

6. **Report incorrect regulations.** At the bottom of the page, a low-key button: "Report incorrect regulations". It opens the same form styled for corrections (email + details, honeypot, same abuse controls), and the submission is stored tagged as a correction rather than an "add this town" request.

## Notes / open detail

- The verified date will render exactly as asked: `DD/MM/YYYY`. Most US visitors read `MM/DD/YYYY`; say the word if you'd rather have that.

## Technical section

- `src/lib/regulations.functions.ts`: return both rule sets instead of one — `{ municipal: RegulationBlob | null, state: RegulationBlob | null }`. Existing schema-drift fallbacks (missing `verified_on`, missing `state_regulations`) stay. Answer evaluation uses municipal when present, otherwise state.
- `src/data/regulations.ts`: add the combined result type. Keep `scope`/`stateName` on each blob.
- `src/routes/$state.$municipality.tsx`: consume the combined result; render answer -> local card -> state card; hold `showRequestForm` / `showReportForm` state for the two reveal buttons; keep `ssr: false`.
- `src/components/AnswerHero.tsx`: append `*` to YES/NO when there is no municipal blob; enlarge the state-fallback note; add the "Request the rules" button (callback prop).
- `src/components/StatuteBlock.tsx`: move freshness into a footer with the "Verified correct on DD/MM/YYYY." copy; accept a `variant` so the statewide card can read as secondary context when a local card is above it.
- `src/components/RequestForm.tsx`: add a `mode` prop (`"add" | "correction"`) that switches heading, body copy, submit label, and success copy. Same validation and honeypot.
- `src/lib/requests.schema.ts` / `requests.functions.ts`: add `kind` to the input schema and the insert.
- New `db/sql/003_request_kind.sql`: `alter table public.municipality_requests add column if not exists kind text not null default 'add' check (kind in ('add','correction'))`, and rebuild the dedupe unique index to include `kind` so a correction and an add from the same email aren't collapsed. You run it in the Supabase SQL editor as before — note `002_gaps_pass.sql` still needs to be applied for the statewide fallback and verified dates to work at all.
- No new tests needed beyond keeping `src/lib/answer.test.ts` green; add a case asserting municipal wins over state when both exist.
