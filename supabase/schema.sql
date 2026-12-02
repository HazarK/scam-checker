-- URL database: only the site address, its rating and reasons, and when it was last reviewed.
-- Pasted messages are never stored.
create table if not exists public.url_checks (
  url               text primary key,          -- normalised, without query string
  domain            text not null,
  rating            text not null check (rating in ('low','medium','high')),
  headline          text,
  reasons           jsonb not null default '[]',
  steps             jsonb not null default '[]',
  scam_type         text,
  model             text,
  last_reviewed_at  timestamptz not null default now(),
  first_seen_at     timestamptz not null default now(),
  check_count       integer not null default 1
);
create index if not exists url_checks_domain_idx on public.url_checks (domain);
create index if not exists url_checks_rating_idx on public.url_checks (rating, last_reviewed_at desc);
-- Only the server (service key) reads and writes; no public access.
alter table public.url_checks enable row level security;
-- Newer Supabase projects don't grant table access automatically.
grant select, insert, update on public.url_checks to service_role;
