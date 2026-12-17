-- IP-based rate limiting for municipality_requests, in addition to the
-- existing per-email limit (which is trivially bypassed by varying the
-- email). Stores an HMAC-SHA-256 of the submitter's IP, keyed with the
-- APP_IP_HASH_SECRET server secret (src/lib/ip-hash.ts), never the raw IP.
-- Safe to re-run.

alter table public.municipality_requests
  add column if not exists ip_hash text;

create index if not exists municipality_requests_ip_hash_created_at_idx
  on public.municipality_requests (ip_hash, created_at);
