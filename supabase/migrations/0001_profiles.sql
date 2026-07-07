-- Phase 1: profiles — one row per anonymous uid.
-- north_star holds the embedded NorthStar jsonb (spec §5); updated_at is app-written epoch ms (LWW).
create table if not exists public.profiles (
  user_id uuid primary key default auth.uid(),
  north_star jsonb,
  device_meta jsonb,
  data jsonb,
  updated_at bigint not null default 0
);

alter table public.profiles enable row level security;

drop policy if exists "own rows" on public.profiles;

create policy "own rows" on public.profiles for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
