-- Fireworks-legality schema + seed
-- Backend-only access via sb_secret_ key; no anon/authenticated grants.

create table if not exists public.states (
  code text primary key,
  name text not null
);

create table if not exists public.municipalities (
  id text primary key,
  state_code text not null references public.states(code) on delete cascade,
  name text not null,
  slug text not null,
  unique (state_code, slug)
);

create table if not exists public.regulations (
  municipality_id text primary key references public.municipalities(id) on delete cascade,
  dates jsonb not null default '[]'::jsonb,
  statute_text text not null,
  statute_link text not null
);

create table if not exists public.municipality_requests (
  id uuid primary key default gen_random_uuid(),
  municipality text not null,
  state text not null,
  email text not null,
  details text,
  created_at timestamptz not null default now()
);

-- Backend-only: only service_role has table grants.
revoke all on public.states                from anon, authenticated;
revoke all on public.municipalities        from anon, authenticated;
revoke all on public.regulations           from anon, authenticated;
revoke all on public.municipality_requests from anon, authenticated;
grant all on public.states                to service_role;
grant all on public.municipalities        to service_role;
grant all on public.regulations           to service_role;
grant all on public.municipality_requests to service_role;

alter table public.states                enable row level security;
alter table public.municipalities        enable row level security;
alter table public.regulations           enable row level security;
alter table public.municipality_requests enable row level security;

-- No policies for anon/authenticated -> fail-closed defense-in-depth.

-- Seed: states
insert into public.states (code, name) values ('AL', 'Alabama') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('AK', 'Alaska') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('AZ', 'Arizona') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('AR', 'Arkansas') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('CA', 'California') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('CO', 'Colorado') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('CT', 'Connecticut') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('DE', 'Delaware') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('DC', 'District of Columbia') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('FL', 'Florida') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('GA', 'Georgia') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('HI', 'Hawaii') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('ID', 'Idaho') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('IL', 'Illinois') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('IN', 'Indiana') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('IA', 'Iowa') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('KS', 'Kansas') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('KY', 'Kentucky') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('LA', 'Louisiana') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('ME', 'Maine') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('MD', 'Maryland') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('MA', 'Massachusetts') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('MI', 'Michigan') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('MN', 'Minnesota') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('MS', 'Mississippi') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('MO', 'Missouri') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('MT', 'Montana') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('NE', 'Nebraska') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('NV', 'Nevada') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('NH', 'New Hampshire') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('NJ', 'New Jersey') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('NM', 'New Mexico') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('NY', 'New York') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('NC', 'North Carolina') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('ND', 'North Dakota') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('OH', 'Ohio') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('OK', 'Oklahoma') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('OR', 'Oregon') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('PA', 'Pennsylvania') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('RI', 'Rhode Island') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('SC', 'South Carolina') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('SD', 'South Dakota') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('TN', 'Tennessee') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('TX', 'Texas') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('UT', 'Utah') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('VT', 'Vermont') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('VA', 'Virginia') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('WA', 'Washington') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('WV', 'West Virginia') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('WI', 'Wisconsin') on conflict (code) do update set name = excluded.name;
insert into public.states (code, name) values ('WY', 'Wyoming') on conflict (code) do update set name = excluded.name;
