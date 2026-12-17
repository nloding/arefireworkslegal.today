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

**Same-name towns**: `municipalities` is unique on `(state_code, slug)`, and a few states have distinct places sharing a name (e.g. two Centerville boroughs in Pennsylvania; Wilmington village and Wilmington city in Illinois). The generator gives every member of such a group a qualified name and slug — by place type when that separates them (`Wilmington (village)`, `/il/wilmington-village`), otherwise by county (`Centerville (Crawford County)`, `/pa/centerville-crawford-county`), otherwise both — and deletes the unqualified id (e.g. `PA:centerville`). Counties come from the Census national sub-county estimates file in `data/census/places/sub-est2025.csv`, since the per-state CSVs carry no county. The generator fails if a group still can't be told apart.
