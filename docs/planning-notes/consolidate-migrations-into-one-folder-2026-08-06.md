# Consolidate migrations into one folder

## Why there are two folders right now

- `supabase/migrations/20260709222744_init_fireworks_schema.sql` is the original generated migration. It holds the first schema (states, municipalities, regulations, municipality_requests) plus all the seed municipalities and local rules.
- `db/sql/002_gaps_pass.sql` and `db/sql/003_request_kind.sql` are the follow-up changes you were asked to run manually in the Supabase SQL editor (`verified_on`, `state_regulations`, slugs, request deduplication, and the `kind` column). They ended up in `db/sql/` because they were written as ad-hoc scripts rather than being appended to the generated migration.

So the project currently has two separate places that both contain SQL that defines the database. They should be the same source of truth.

## What the plan does

1. **Make `supabase/migrations/` the single source of truth.** Keep it as the only place for schema- and seed-defining SQL.
2. **Move the two `db/sql` files into `supabase/migrations/` with proper sequence prefixes.** This makes it obvious which order to apply them in.
3. **Ensure the new files are safe to re-run.** They already use `if not exists` / `on conflict`, but we will verify the moved versions preserve that idempotency.
4. **Remove the now-empty `db/sql/` folder** so no one has to guess which folder to edit.
5. **Add a short `supabase/migrations/README.md`** explaining that this is a manual-migration workflow (applied via the Supabase SQL editor) and that files should be applied in timestamp order.

## Out of scope

- This does not add the Supabase CLI or change how migrations are applied. Since the project is BYO Supabase and migrations are applied manually through the SQL editor, we keep that workflow but make the files live in one place.
- This does not rewrite the initial migration content; we only reorganize the files.

## Technical details

- `002_gaps_pass.sql` → `supabase/migrations/20260709230000_gaps_pass.sql`
- `003_request_kind.sql` → `supabase/migrations/20260709230001_request_kind.sql`
- Keep `20260709222744_init_fireworks_schema.sql` in place as the first file.
- Update file headers to reference each other in the correct order.
- Add `supabase/migrations/README.md` with the application order.
- Delete `db/sql/`.

## Verify

After the move, the project should contain exactly one `supabase/migrations/` directory with three migrations in order. No references to `db/sql/` should remain in the repo.
