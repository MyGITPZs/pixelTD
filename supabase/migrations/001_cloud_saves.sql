-- Anime Pixel Defense: Cloud Accounts, Saves & Global Leaderboards

create table if not exists public.player_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  role text not null default 'player',
  profile_data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.player_profiles enable row level security;

create policy "Users can view own profile"
  on public.player_profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.player_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id and role = 'player');

create policy "Users can update own profile"
  on public.player_profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select p.role from public.player_profiles p where p.id = (select auth.uid()))
  );

create table if not exists public.leaderboard_entries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  player_level int not null default 1,
  best_infinite_wave int not null default 0,
  best_tower_wave int not null default 0,
  pvp_rating int not null default 1000,
  updated_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_rank
  on public.leaderboard_entries (best_infinite_wave desc, pvp_rating desc);

alter table public.leaderboard_entries enable row level security;

create policy "Anyone can read leaderboard"
  on public.leaderboard_entries
  for select
  to anon, authenticated
  using (true);

create policy "Users can insert own leaderboard entry"
  on public.leaderboard_entries
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own leaderboard entry"
  on public.leaderboard_entries
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);


-- Admin access policies (read & update all player profiles from Admin Panel)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.player_profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create policy "Admins can view all profiles"
  on public.player_profiles
  for select
  to authenticated
  using (public.is_admin());

create policy "Admins can update all profiles"
  on public.player_profiles
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can update all leaderboard entries"
  on public.leaderboard_entries
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());


-- Readable columns on player_profiles for Gems, Reroll Tokens, and Units (+Traits)
alter table public.player_profiles
  add column if not exists gems int not null default 500,
  add column if not exists trait_tokens int not null default 6,
  add column if not exists units_summary jsonb not null default '[]'::jsonb;
