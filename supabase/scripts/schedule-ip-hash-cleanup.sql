-- Run as postgres in the Supabase SQL editor after applying migrations.
-- Safe to rerun as the same role: cron.schedule upserts the named job.
begin;

create extension if not exists pg_cron with schema pg_catalog;

-- The job must use UTC so its twice-daily runs stay 12 hours apart across DST.
do $$
begin
  if coalesce(current_setting('cron.timezone', true), 'GMT') not in ('GMT', 'UTC', 'Etc/UTC') then
    raise exception 'Expected cron.timezone to be UTC/GMT; check the pg_cron configuration before scheduling cleanup.';
  end if;
end;
$$;

select cron.schedule(
  'clear-expired-request-ip-hashes',
  '0 0,12 * * *', -- 00:00 and 12:00 UTC
  $$
    update public.municipality_requests
    set ip_hash = null
    where ip_hash is not null
      and created_at < now() - interval '24 hours';
  $$
);

commit;
