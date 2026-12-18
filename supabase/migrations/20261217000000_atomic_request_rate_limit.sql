-- Atomic rate-limited insert for municipality_requests. The app used to count
-- recent submissions and insert afterward in separate requests, so several
-- submissions sent at once could all pass the count. This function takes a
-- transaction-scoped advisory lock per email and per IP hash, then counts and
-- inserts while holding them, so concurrent submissions that share either key
-- run one at a time. Requires 20260825000000_request_ip_hash.sql.
-- Safe to re-run.

create or replace function public.submit_municipality_request(
  p_municipality text,
  p_state text,
  p_email text,
  p_details text,
  p_kind text,
  p_ip_hash text,
  p_max integer,
  p_window_seconds integer
)
returns text -- 'inserted' | 'duplicate' | 'rate_limited'
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_since timestamptz := now() - make_interval(secs => p_window_seconds);
begin
  -- Separate lock namespaces (1 = email, 2 = IP hash), always taken in that
  -- order, so two submissions can't deadlock on each other's keys.
  perform pg_advisory_xact_lock(1, hashtext(lower(p_email)));
  if p_ip_hash is not null then
    perform pg_advisory_xact_lock(2, hashtext(p_ip_hash));
  end if;

  -- A repeat of an existing request is reported as a duplicate even when a
  -- quota is full. Same-email submissions hold the same lock, so this can't race.
  if exists (
    select 1 from public.municipality_requests
    where lower(email) = lower(p_email)
      and lower(municipality) = lower(p_municipality)
      and lower(state) = lower(p_state)
      and kind = p_kind
  ) then
    return 'duplicate';
  end if;

  if (
    select count(*) from public.municipality_requests
    where lower(email) = lower(p_email) and created_at >= v_since
  ) >= p_max then
    return 'rate_limited';
  end if;

  if p_ip_hash is not null and (
    select count(*) from public.municipality_requests
    where ip_hash = p_ip_hash and created_at >= v_since
  ) >= p_max then
    return 'rate_limited';
  end if;

  begin
    insert into public.municipality_requests
      (municipality, state, email, details, kind, ip_hash)
    values
      (p_municipality, p_state, p_email, p_details, p_kind, p_ip_hash);
  exception when unique_violation then
    -- Backstop for municipality_requests_unique_idx.
    return 'duplicate';
  end;
  return 'inserted';
end;
$$;

-- Backend-only, like the tables: Postgres (and Supabase's default privileges)
-- let other roles execute new functions unless revoked.
revoke all on function public.submit_municipality_request(text, text, text, text, text, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.submit_municipality_request(text, text, text, text, text, text, integer, integer)
  to service_role;
