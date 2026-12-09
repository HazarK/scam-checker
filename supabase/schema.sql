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

-- Cost guardrails (src/lib/limits.ts): AI-call counters per person per hour and for the whole site per day.
-- "key" is "global" or a salted hash of the visitor's IP address, never the address itself. Rows older than 2 days are deleted.
-- Safe to run this whole file again: everything above and below only creates what is missing.
create table if not exists public.usage_counters (
  key           text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,
  primary key (key, window_start)
);
alter table public.usage_counters enable row level security;
grant select, insert, update, delete on public.usage_counters to service_role;

-- Adds p_amount to a counter in one step (safe when many checks run at once) and returns the new total.
create or replace function public.bump_usage(p_key text, p_window timestamptz, p_amount integer)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  total integer;
begin
  insert into public.usage_counters (key, window_start, count)
  values (p_key, p_window, p_amount)
  on conflict (key, window_start) do update set count = public.usage_counters.count + excluded.count
  returning count into total;
  -- Housekeeping now and then: drop counters older than 2 days.
  if random() < 0.02 then
    delete from public.usage_counters where window_start < now() - interval '2 days';
  end if;
  return total;
end;
$$;
revoke all on function public.bump_usage(text, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.bump_usage(text, timestamptz, integer) to service_role;
