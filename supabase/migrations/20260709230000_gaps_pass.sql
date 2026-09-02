-- Gaps pass migration. Run this in the Supabase SQL editor after
-- 20260709222744_init_fireworks_schema.sql. Safe to re-run.
-- Backend-only access via sb_secret_ key; no anon/authenticated grants anywhere.

-- 1. Freshness columns on regulations ---------------------------------------
alter table public.regulations add column if not exists verified_on date;
alter table public.regulations add column if not exists updated_at timestamptz not null default now();
update public.regulations set verified_on = current_date where verified_on is null;

-- 2. State-level fallback rules ---------------------------------------------
create table if not exists public.state_regulations (
  state_code   text primary key references public.states(code) on delete cascade,
  dates        jsonb not null default '[]'::jsonb,
  statute_text text not null,
  statute_link text not null,
  verified_on  date,
  updated_at   timestamptz not null default now()
);

revoke all on public.state_regulations from anon, authenticated;
grant all on public.state_regulations to service_role;
alter table public.state_regulations enable row level security;
-- No policies for anon/authenticated -> fail-closed defense-in-depth.

-- 3. updated_at trigger ------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists regulations_set_updated_at on public.regulations;
create trigger regulations_set_updated_at
  before update on public.regulations
  for each row execute function public.set_updated_at();

drop trigger if exists state_regulations_set_updated_at on public.state_regulations;
create trigger state_regulations_set_updated_at
  before update on public.state_regulations
  for each row execute function public.set_updated_at();

-- 4. Shareable URL slugs on municipalities -----------------------------------
-- Ids look like "MI:ann-arbor"; the slug is the part after the colon and is
-- what appears in /mi/ann-arbor.
alter table public.municipalities add column if not exists slug text;
update public.municipalities set slug = split_part(id, ':', 2) where slug is null;
alter table public.municipalities alter column slug set not null;
create unique index if not exists municipalities_state_slug_idx
  on public.municipalities (state_code, slug);

-- 5. Indexes -----------------------------------------------------------------
create index if not exists municipalities_state_code_idx
  on public.municipalities (state_code);
create index if not exists municipality_requests_created_at_idx
  on public.municipality_requests (created_at desc);
create index if not exists municipality_requests_email_created_idx
  on public.municipality_requests (lower(email), created_at desc);

-- 6. Request abuse controls --------------------------------------------------
-- One request per (email, town). Collapse older duplicates first so this is
-- re-runnable against existing data.
delete from public.municipality_requests r
using public.municipality_requests keep
where lower(r.email) = lower(keep.email)
  and lower(r.municipality) = lower(keep.municipality)
  and lower(r.state) = lower(keep.state)
  and r.created_at < keep.created_at;

create unique index if not exists municipality_requests_unique_idx
  on public.municipality_requests (lower(email), lower(municipality), lower(state));
