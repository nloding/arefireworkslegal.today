-- Only run against an empty, disposable database; never production.
\set ON_ERROR_STOP on

create table public.municipality_requests (
  id integer primary key,
  municipality text not null,
  state text not null,
  email text not null,
  details text,
  kind text not null,
  created_at timestamptz not null,
  ip_hash text
);

\ir ../scripts/schedule-ip-hash-cleanup.sql
\ir ../scripts/schedule-submission-cleanup.sql
\ir ../scripts/schedule-ip-hash-cleanup.sql
\ir ../scripts/schedule-submission-cleanup.sql

begin;

insert into public.municipality_requests
  (id, municipality, state, email, details, kind, created_at, ip_hash)
values
  (1, 'Detroit', 'MI', 'one@example.com', 'Keep these details', 'add', now() - interval '24 hours 1 second', 'old'),
  (2, 'Detroit', 'MI', 'two@example.com', null, 'correction', now() - interval '24 hours', 'boundary'),
  (3, 'Detroit', 'MI', 'three@example.com', null, 'add', now() - interval '23 hours 59 minutes', 'recent'),
  (4, 'Detroit', 'MI', 'four@example.com', null, 'add', now() - interval '48 hours', null),
  (5, 'Detroit', 'MI', 'five@example.com', null, 'add', now() - interval '12 months 1 second', 'expired'),
  (6, 'Detroit', 'MI', 'six@example.com', null, 'add', now() - interval '12 months', 'month-boundary');

create temp table original_submissions as select * from public.municipality_requests;

do $$
declare
  hash_command text;
  submission_command text;
begin
  if (select count(*) from cron.job where jobname in (
    'clear-expired-request-ip-hashes', 'delete-expired-municipality-requests'
  )) <> 2 then
    raise exception 'Repeated setup must register exactly two jobs';
  end if;

  select command into strict hash_command from cron.job
  where jobname = 'clear-expired-request-ip-hashes'
    and schedule = '0 0,12 * * *' and active;
  select command into strict submission_command from cron.job
  where jobname = 'delete-expired-municipality-requests'
    and schedule = '5 0,12 * * *' and active;

  execute hash_command;
  execute hash_command;

  if exists (
    select 1 from public.municipality_requests
    where id in (1, 4, 5, 6) and ip_hash is not null
  ) then
    raise exception 'Expired hashes must be cleared';
  end if;
  if (select ip_hash from public.municipality_requests where id = 2) is distinct from 'boundary'
    or (select ip_hash from public.municipality_requests where id = 3) is distinct from 'recent' then
    raise exception 'Hashes no older than 24 hours must be preserved';
  end if;
  if (select count(*) from public.municipality_requests) <> 6 or exists (
    select 1 from public.municipality_requests r
    join original_submissions o using (id)
    where (to_jsonb(r) - 'ip_hash') is distinct from (to_jsonb(o) - 'ip_hash')
  ) then
    raise exception 'Hash cleanup must preserve all rows and other fields';
  end if;

  execute submission_command;
  execute submission_command;
  if exists (select 1 from public.municipality_requests where id = 5)
    or (select count(*) from public.municipality_requests) <> 5
    or not exists (select 1 from public.municipality_requests where id = 6) then
    raise exception 'Submission cleanup must delete only records older than 12 months';
  end if;
end;
$$;

rollback;

select cron.unschedule('clear-expired-request-ip-hashes');
select cron.unschedule('delete-expired-municipality-requests');
drop table public.municipality_requests;
