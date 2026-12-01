-- Away Day database. Paste this whole file into Supabase: SQL Editor > New query > Run.
-- Every player gets an anonymous account (no email needed). Row Level Security makes sure
-- people can read the shared stats but only ever write their own results, name and memberships.

-- Players: the name shown in league tables
create table if not exists public.players (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 20),
  created_at timestamptz not null default now()
);

-- One row per player per daily game
create table if not exists public.plays (
  player uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  lg text not null default 'eng' check (lg in ('eng','esp','ita','ger','fra')),
  qs int[] not null check (cardinality(qs) = 7),
  answers text[] not null check (cardinality(answers) = 7 and char_length(array_to_string(answers, '|')) < 800),
  tiers int[] not null check (cardinality(tiers) = 7),
  miles int not null check (miles between 0 and 700),
  created_at timestamptz not null default now(),
  primary key (player, day)
);
create index if not exists plays_day on public.plays (day);


-- Private leagues: a 6-character code and a name
create table if not exists public.leagues (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  name text not null check (char_length(name) between 1 and 24),
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.league_members (
  league text not null references public.leagues (code) on delete cascade,
  player uuid not null default auth.uid() references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (league, player)
);

create index if not exists league_members_player on public.league_members (player);
create index if not exists leagues_owner on public.leagues (owner);

-- Row Level Security
alter table public.players enable row level security;
alter table public.plays enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;

drop policy if exists "players read" on public.players;
drop policy if exists "players write own" on public.players;
drop policy if exists "players update own" on public.players;
create policy "players read" on public.players for select to anon, authenticated using (true);
create policy "players write own" on public.players for insert to authenticated with check (id = (select auth.uid()));
create policy "players update own" on public.players for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "plays read" on public.plays;
drop policy if exists "plays write own" on public.plays;
drop policy if exists "plays update own" on public.plays;
create policy "plays read" on public.plays for select to anon, authenticated using (true);
create policy "plays write own" on public.plays for insert to authenticated with check (player = (select auth.uid()));
create policy "plays update own" on public.plays for update to authenticated using (player = (select auth.uid())) with check (player = (select auth.uid()));

drop policy if exists "leagues read" on public.leagues;
drop policy if exists "leagues create own" on public.leagues;
create policy "leagues read" on public.leagues for select to anon, authenticated using (true);
create policy "leagues create own" on public.leagues for insert to authenticated with check (owner = (select auth.uid()));

drop policy if exists "members read" on public.league_members;
drop policy if exists "members join self" on public.league_members;
drop policy if exists "members leave self" on public.league_members;
create policy "members read" on public.league_members for select to anon, authenticated using (true);
create policy "members join self" on public.league_members for insert to authenticated with check (player = (select auth.uid()));
create policy "members leave self" on public.league_members for delete to authenticated using (player = (select auth.uid()));

-- Data API access (RLS above still decides which rows)
grant select on public.players, public.plays, public.leagues, public.league_members to anon, authenticated;
grant insert, update on public.players, public.plays to authenticated;
grant insert on public.leagues to authenticated;
grant insert, delete on public.league_members to authenticated;

-- Today's numbers in one call: players, miles, and how often each answer was given
create or replace function public.day_summary(p_day date)
returns json language sql stable security invoker set search_path = public as $$
  with p as (select qs, answers, miles from plays where day = p_day),
  qa as (select u.q, u.a from p, unnest(p.qs, p.answers) as u(q, a)),
  qn as (select q, count(*) as n from qa group by q),
  ac as (select q, a, count(*) as c from qa where a is not null group by q, a)
  select json_build_object(
    'n', (select count(*) from p),
    'miles', (select coalesce(json_agg(miles), '[]'::json) from p),
    'q', (select coalesce(json_object_agg(qn.q, json_build_object(
            'n', qn.n,
            'c', (select coalesce(json_object_agg(ac.a, ac.c), '{}'::json) from ac where ac.q = qn.q))), '{}'::json)
          from qn));
$$;

-- A league table for any date range
create or replace function public.league_table(p_code text, p_from date, p_to date, p_today date)
returns table (id uuid, name text, m bigint, n bigint, tiers int[], played boolean)
language sql stable security invoker set search_path = public as $$
  select lm.player,
         coalesce(pl.name, 'Someone'),
         coalesce(sum(p.miles) filter (where p.day between p_from and p_to), 0),
         count(p.day) filter (where p.day between p_from and p_to),
         (select t.tiers from plays t where t.player = lm.player and t.day = p_today),
         exists (select 1 from plays t where t.player = lm.player and t.day = p_today)
  from league_members lm
  left join players pl on pl.id = lm.player
  left join plays p on p.player = lm.player
  where lm.league = p_code
  group by lm.player, pl.name
  order by 3 desc, 4 desc;
$$;

grant execute on function public.day_summary(date) to anon, authenticated;
grant execute on function public.league_table(text, date, date, date) to anon, authenticated;

-- Visitors who aren't signed in can only read
revoke insert, update, delete, truncate on public.players, public.plays, public.leagues, public.league_members from anon;
revoke delete, truncate on public.players, public.plays, public.leagues from authenticated;

-- Each player's own progress (finished games, streak, grounds visited, questions seen), so it follows them
-- to any device they sign in on. Private: only the player can read or change it.
create table if not exists public.player_state (
  player uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null check (pg_column_size(data) < 1500000),
  updated_at timestamptz not null default now()
);
alter table public.player_state enable row level security;
drop policy if exists "state read own" on public.player_state;
drop policy if exists "state insert own" on public.player_state;
drop policy if exists "state update own" on public.player_state;
create policy "state read own" on public.player_state for select to authenticated using (player = (select auth.uid()));
create policy "state insert own" on public.player_state for insert to authenticated with check (player = (select auth.uid()));
create policy "state update own" on public.player_state for update to authenticated using (player = (select auth.uid())) with check (player = (select auth.uid()));
revoke all on public.player_state from anon;
revoke delete, truncate on public.player_state from authenticated;
grant select, insert, update on public.player_state to authenticated;
