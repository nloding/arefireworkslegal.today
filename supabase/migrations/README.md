# Migrations

All SQL files in this folder are applied in the order shown by their timestamp prefix, either through the Supabase SQL editor by hand, or all at once via:

```
bun run scripts/run-migrations.ts            # apply every migration in order
bun run scripts/run-migrations.ts --dry-run   # just print the order, no DB connection needed
```

The runner needs `APP_SUPABASE_DB_URL` (a direct Postgres connection string — Project Settings > Database > Connection string in the Supabase dashboard) in `.env`; see `.env.example` and the script's header comment. This is different from `APP_SUPABASE_URL`/`APP_SUPABASE_SECRET_KEY` used elsewhere in the app (those hit the REST API and can't run DDL like `create table`). Each file runs in its own transaction; a failure stops the run before touching later files and reports which file needs fixing.

Files, in order:

1. `20260709222744_init_fireworks_schema.sql` — initial tables and seed data
2. `20260709230000_gaps_pass.sql` — freshness columns, state fallback rules, slugs, indexes, and abuse controls
3. `20260709230001_request_kind.sql` — adds `kind` to request submissions
4. `20260810180049_seed_michigan_municipalities.sql` — seeds all Michigan incorporated cities/villages
5. `20260810194342_seed_alabama_municipalities.sql` through `20260810194432_seed_wyoming_municipalities.sql` — seeds all incorporated cities/villages for every other state with Census incorporated-place data (49 states + DC). Hawaii has no incorporated municipalities in the source data, so no seed file exists for it.

Files 4 and 5 are generated from `data/census/<state>.csv` (Census Bureau subcounty incorporated-places population estimates) via `scripts/seed-municipalities.ts`; see that script's header comment for the CSV format and parsing rules. Re-run it for a single state file or point it at the whole `data/census/` directory to regenerate everything.

Each file is idempotent and safe to re-run. They use `if not exists` / `on conflict` guards so re-running them does not overwrite existing data.

**Known gap**: `municipalities` is unique on `(state_code, slug)`. A small number of states have two distinct real places sharing the same name within the state (e.g. Pennsylvania has multiple boroughs both named "Centerville" in different counties; Illinois has both a "Wilmington village" and a "Wilmington city"). In those cases only one of the two ends up seeded — the generator prints a warning to stderr for each collision it drops. Resolving this would require broadening the id scheme (e.g. incorporating county or place-type), which hasn't been done yet.
