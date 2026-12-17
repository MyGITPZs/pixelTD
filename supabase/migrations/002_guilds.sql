-- Anime Pixel Defense: Online Guilds & Members

create table if not exists public.guilds (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  leader_id uuid not null references auth.users(id) on delete cascade,
  level int not null default 1,
  xp int not null default 0,
  member_count int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_guilds_rank
  on public.guilds (level desc, xp desc, member_count desc);

create table if not exists public.guild_members (
  guild_id uuid not null references public.guilds(id) on delete cascade,
  user_id uuid unique not null references auth.users(id) on delete cascade,
  username text not null,
  role text not null default 'member',
  contribution int not null default 0,
  joined_at timestamptz not null default now(),
  primary key (guild_id, user_id)
);

alter table public.guilds enable row level security;
alter table public.guild_members enable row level security;

-- Everyone can browse guilds & members
create policy "Anyone can read guilds"
  on public.guilds
  for select
  to anon, authenticated
  using (true);

create policy "Anyone can read guild members"
  on public.guild_members
  for select
  to anon, authenticated
  using (true);

-- Authenticated users can create a guild where they are the leader
create policy "Authenticated users can create guild"
  on public.guilds
  for insert
  to authenticated
  with check ((select auth.uid()) = leader_id);

-- Members can update their guild's XP/level/member_count (via client or RPC)
create policy "Guild members can update guild progress"
  on public.guilds
  for update
  to authenticated
  using (
    exists (
      select 1 from public.guild_members gm
      where gm.guild_id = guilds.id and gm.user_id = (select auth.uid())
    )
    or leader_id = (select auth.uid())
  );

-- Users can join / leave / update their own membership
create policy "Users can insert own membership"
  on public.guild_members
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own membership"
  on public.guild_members
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own membership"
  on public.guild_members
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Atomic RPC for contributing XP & leveling up the guild safely
create or replace function public.contribute_guild_xp(p_guild_id uuid, p_xp int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_xp int;
  v_level int;
  v_next int;
begin
  if v_uid is null or p_xp <= 0 or p_xp > 500 then
    return;
  end if;

  if not exists (
    select 1 from public.guild_members
    where guild_id = p_guild_id and user_id = v_uid
  ) then
    return;
  end if;

  update public.guild_members
  set contribution = contribution + p_xp
  where guild_id = p_guild_id and user_id = v_uid;

  select xp, level into v_xp, v_level from public.guilds where id = p_guild_id for update;
  v_xp := coalesce(v_xp, 0) + p_xp;
  v_level := greatest(1, coalesce(v_level, 1));
  v_next := v_level * 120;

  while v_xp >= v_next loop
    v_xp := v_xp - v_next;
    v_level := v_level + 1;
    v_next := v_level * 120;
  end loop;

  update public.guilds
  set xp = v_xp, level = v_level, updated_at = now()
  where id = p_guild_id;
end;
$$;
