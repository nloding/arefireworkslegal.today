-- Separate from IP-hash cleanup: enforces the privacy policy's submission retention.
-- Run as postgres in the Supabase SQL editor after applying migrations.
-- Safe to rerun as the same role: cron.schedule upserts the named job.
begin;

create extension if not exists pg_cron with schema pg_catalog;

do $$
begin
  if coalesce(current_setting('cron.timezone', true), 'GMT') not in ('GMT', 'UTC', 'Etc/UTC') then
    raise exception 'Expected cron.timezone to be UTC/GMT; check the pg_cron configuration before scheduling cleanup.';
  end if;
end;
$$;

select cron.schedule(
  'delete-expired-municipality-requests',
  '5 0,12 * * *', -- 00:05 and 12:05 UTC
  $$
    delete from public.municipality_requests
    where created_at < now() - interval '12 months';
  $$
);

commit;
