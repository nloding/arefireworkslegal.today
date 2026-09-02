-- Request kinds: "add" (please add this town) vs "correction" (these rules are
-- wrong). Run after 20260709230000_gaps_pass.sql. Safe to re-run.

alter table public.municipality_requests
  add column if not exists kind text not null default 'add';

alter table public.municipality_requests
  drop constraint if exists municipality_requests_kind_check;
alter table public.municipality_requests
  add constraint municipality_requests_kind_check
  check (kind in ('add', 'correction'));

-- Dedupe per (email, town, kind) so a correction isn't collapsed into an
-- earlier "add" request from the same person.
drop index if exists municipality_requests_unique_idx;
create unique index if not exists municipality_requests_unique_idx
  on public.municipality_requests (lower(email), lower(municipality), lower(state), kind);
