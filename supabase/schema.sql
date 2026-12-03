-- =====================================================================
-- Mochi vocabulary game — Supabase schema
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again (drops and recreates the game objects).
-- Then run migration-002-duel-modes.sql (casual / ranked rooms: 1v1, 2v2, 4v4, 4-player free-for-all).
--
-- What lives here:
--   profiles      player name + country (public, for the leaderboard)
--   saves         cloud save of each player's progress (private)
--   ratings       Elo rating per learning language (public, read-only for players)
--   matches       online speed duels; scoring + timing are done ONLY by the
--   match_answers functions below, never trusted from the client
-- =====================================================================

drop function if exists public.find_match(text) cascade;
drop function if exists public.submit_answer(uuid, int, text) cascade;
drop function if exists public.tick_match(uuid) cascade;
drop function if exists public.leave_match(uuid) cascade;
drop function if exists public.my_rank(text) cascade;
drop function if exists public.server_now() cascade;
drop function if exists public.make_questions() cascade;
drop function if exists public.advance_if_ready(uuid) cascade;
drop function if exists public.finish_match(uuid, uuid) cascade;
drop function if exists public.league_floor(int) cascade;
drop function if exists public.handle_new_user() cascade;
drop table if exists public.match_answers cascade;
drop table if exists public.matches cascade;
drop table if exists public.ratings cascade;
drop table if exists public.saves cascade;
drop table if exists public.duel_words cascade;
drop table if exists public.profiles cascade;

-- ---------- players ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default 'ผู้เล่น',
  country text not null default 'TH',
  created_at timestamptz not null default now(),
  constraint name_len check (char_length(display_name) between 1 and 20),
  constraint country_code check (country ~ '^[A-Z]{2}$')
);
alter table public.profiles enable row level security;
create policy "profiles are public" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- every new account (including anonymous guests) gets a profile automatically
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, 'ผู้เล่น' || lpad((floor(random() * 10000))::int::text, 4, '0'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- cloud save ----------
create table public.saves (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  constraint save_size check (pg_column_size(data) < 300000)
);
alter table public.saves enable row level security;
create policy "read own save" on public.saves for select using (auth.uid() = user_id);
create policy "create own save" on public.saves for insert with check (auth.uid() = user_id);
create policy "update own save" on public.saves for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- ratings (one per learning language) ----------
create table public.ratings (
  user_id uuid not null references public.profiles on delete cascade,
  lang text not null check (lang in ('en-US', 'en-GB', 'zh', 'ja')),
  rating int not null default 1000,
  wins int not null default 0,
  losses int not null default 0,
  draws int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, lang)
);
create index ratings_board on public.ratings (lang, rating desc);
alter table public.ratings enable row level security;
create policy "ratings are public" on public.ratings for select using (true);
-- no insert/update policy: only the security-definer functions below change ratings

-- ---------- word pool for online duels ----------
-- Tutorial words only: the arena opens after the tutorial, so both players know all of them.
create table public.duel_words (id text primary key);
alter table public.duel_words enable row level security;
create policy "duel words are public" on public.duel_words for select using (true);

-- ---------- matches ----------
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  lang text not null check (lang in ('en-US', 'en-GB', 'zh', 'ja')),
  status text not null default 'waiting' check (status in ('waiting', 'active', 'done', 'cancelled')),
  p1 uuid not null references public.profiles,
  p2 uuid references public.profiles,
  p1_rating int, p2_rating int,
  questions jsonb,                       -- [{t: target word id, type, c: [4 choice ids]}]
  current_q int not null default 0,
  q_started_at timestamptz,              -- server time the current question opens
  p1_ans int not null default -1,        -- last question index each player answered
  p2_ans int not null default -1,
  p1_score int not null default 0, p2_score int not null default 0,   -- only updated when a question closes
  p1_time real not null default 0, p2_time real not null default 0,
  winner uuid, p1_delta int, p2_delta int,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index matches_waiting on public.matches (lang, status, created_at);
alter table public.matches enable row level security;
create policy "players see their own matches" on public.matches for select using (auth.uid() in (p1, p2));

create table public.match_answers (
  match_id uuid not null references public.matches on delete cascade,
  user_id uuid not null references public.profiles,
  q int not null,
  choice text,
  correct boolean not null,
  points int not null,
  elapsed real not null,
  created_at timestamptz not null default now(),
  primary key (match_id, user_id, q)
);
alter table public.match_answers enable row level security;
-- you always see your own answers; the opponent's only after that question has closed (no peeking)
create policy "see answers fairly" on public.match_answers for select using (
  user_id = auth.uid() or exists (
    select 1 from public.matches m
    where m.id = match_id and auth.uid() in (m.p1, m.p2) and (match_answers.q < m.current_q or m.status = 'done')
  )
);

-- live updates for duels
alter publication supabase_realtime add table public.matches;
alter publication supabase_realtime add table public.match_answers;

-- =====================================================================
-- Server-side game logic
-- =====================================================================
create function public.server_now() returns timestamptz language sql stable as $$ select now() $$;

create function public.league_floor(r int) returns int language sql immutable as $$
  select case when r >= 1500 then 1500 when r >= 1300 then 1300 when r >= 1100 then 1100 else 800 end
$$;

-- 10 questions: a target word, 3 random distractors, shuffled; choice-based types only
create function public.make_questions() returns jsonb
language plpgsql security definer set search_path = public as $$
declare qs jsonb := '[]'::jsonb; tgt text; ch text[]; typ text;
begin
  for tgt in select id from duel_words order by random() limit 10 loop
    select array_agg(id) into ch from (select id from duel_words where id <> tgt order by random() limit 3) x;
    ch := ch || tgt;
    select array_agg(c order by random()) into ch from unnest(ch) c;
    typ := (array['meaning', 'reverse', 'listen', 'meaning', 'reverse'])[1 + floor(random() * 5)::int];
    qs := qs || jsonb_build_array(jsonb_build_object('t', tgt, 'type', typ, 'c', to_jsonb(ch)));
  end loop;
  return qs;
end $$;

-- Matchmaking: join the closest waiting player (±300 rating, last 60 s) or open a new waiting match
create function public.find_match(p_lang text) returns public.matches
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); my_rating int; m public.matches;
begin
  if me is null then raise exception 'not signed in'; end if;
  insert into profiles (id) values (me) on conflict (id) do nothing;
  insert into ratings (user_id, lang) values (me, p_lang) on conflict do nothing;
  select rating into my_rating from ratings where user_id = me and lang = p_lang;
  update matches set status = 'cancelled' where p1 = me and status = 'waiting';

  select * into m from matches
   where status = 'waiting' and lang = p_lang and p1 <> me
     and created_at > now() - interval '60 seconds'
     and abs(p1_rating - my_rating) <= 300
   order by abs(p1_rating - my_rating), created_at
   limit 1 for update skip locked;

  if found then
    update matches set p2 = me, p2_rating = my_rating, status = 'active',
      questions = make_questions(), current_q = 0, q_started_at = now() + interval '5 seconds'
     where id = m.id returning * into m;
  else
    insert into matches (lang, p1, p1_rating) values (p_lang, me, my_rating) returning * into m;
  end if;
  return m;
end $$;

-- Close the current question when both answered or time ran out; add its points; move on or finish.
create function public.advance_if_ready(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.matches; n int; s1 int; s2 int; t1 real; t2 real;
begin
  select * into m from matches where id = p_match for update;
  if not found or m.status <> 'active' then return; end if;
  select count(*) into n from match_answers where match_id = p_match and q = m.current_q;
  if n < 2 and now() < m.q_started_at + interval '10.5 seconds' then return; end if;

  select coalesce(sum(points) filter (where user_id = m.p1), 0), coalesce(sum(points) filter (where user_id = m.p2), 0),
         coalesce(sum(elapsed) filter (where user_id = m.p1 and correct), 0), coalesce(sum(elapsed) filter (where user_id = m.p2 and correct), 0)
    into s1, s2, t1, t2
    from match_answers where match_id = p_match and q = m.current_q;

  update matches set p1_score = p1_score + s1, p2_score = p2_score + s2, p1_time = p1_time + t1, p2_time = p2_time + t2
   where id = p_match;

  if m.current_q >= jsonb_array_length(m.questions) - 1 then
    perform finish_match(p_match, null);
  else
    update matches set current_q = current_q + 1, q_started_at = now() + interval '2.5 seconds' where id = p_match;
  end if;
end $$;

-- Decide the winner (score, then less time on correct answers) and update Elo with league floors.
create function public.finish_match(p_match uuid, p_forced_winner uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.matches; r1 int; r2 int; s1 real; e1 real; n1 int; n2 int; w uuid;
begin
  select * into m from matches where id = p_match for update;
  if not found or m.status <> 'active' then return; end if;
  if p_forced_winner is not null then w := p_forced_winner;
  elsif m.p1_score <> m.p2_score then w := case when m.p1_score > m.p2_score then m.p1 else m.p2 end;
  elsif m.p1_score > 0 and m.p1_time <> m.p2_time then w := case when m.p1_time < m.p2_time then m.p1 else m.p2 end;
  else w := null; end if;

  s1 := case when w is null then 0.5 when w = m.p1 then 1 else 0 end;
  select rating into r1 from ratings where user_id = m.p1 and lang = m.lang for update;
  select rating into r2 from ratings where user_id = m.p2 and lang = m.lang for update;
  e1 := 1.0 / (1 + power(10, (r2 - r1) / 400.0));
  n1 := greatest(round(r1 + 32 * (s1 - e1))::int, league_floor(r1));
  n2 := greatest(round(r2 + 32 * ((1 - s1) - (1 - e1)))::int, league_floor(r2));

  update ratings set rating = n1, updated_at = now(),
    wins = wins + (s1 = 1)::int, losses = losses + (s1 = 0)::int, draws = draws + (s1 = 0.5)::int
   where user_id = m.p1 and lang = m.lang;
  update ratings set rating = n2, updated_at = now(),
    wins = wins + (s1 = 0)::int, losses = losses + (s1 = 1)::int, draws = draws + (s1 = 0.5)::int
   where user_id = m.p2 and lang = m.lang;

  update matches set status = 'done', winner = w, p1_delta = n1 - r1, p2_delta = n2 - r2, ended_at = now()
   where id = p_match;
end $$;

-- A player answers. The server checks the choice and measures the time itself.
create function public.submit_answer(p_match uuid, p_q int, p_choice text) returns public.match_answers
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.matches; el real; ok boolean; pts int; a public.match_answers;
begin
  select * into m from matches where id = p_match;
  if not found or m.status <> 'active' or me is null or me not in (m.p1, m.p2) then raise exception 'not in this match'; end if;
  if p_q <> m.current_q then raise exception 'question closed'; end if;
  el := extract(epoch from (now() - m.q_started_at));
  if el < 0 then raise exception 'question not open yet'; end if;
  if el > 10.5 then ok := false; pts := 0; el := 10;
  else
    ok := (m.questions -> p_q ->> 't') = p_choice;
    pts := case when not ok then 0 when el <= 2 then 5 when el <= 4 then 4 when el <= 6 then 3 when el <= 8 then 2 else 1 end;
  end if;
  insert into match_answers (match_id, user_id, q, choice, correct, points, elapsed)
  values (p_match, me, p_q, p_choice, ok, pts, el) returning * into a;   -- primary key blocks a second answer
  if me = m.p1 then update matches set p1_ans = p_q where id = p_match;
  else update matches set p2_ans = p_q where id = p_match; end if;
  perform advance_if_ready(p_match);
  return a;
end $$;

-- Either client calls this after a question's time runs out, so a silent player can't stall the match.
create function public.tick_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from matches where id = p_match and auth.uid() in (p1, p2)) then raise exception 'not in this match'; end if;
  perform advance_if_ready(p_match);
end $$;

-- Cancel a waiting match, or forfeit an active one (the opponent wins).
create function public.leave_match(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.matches;
begin
  select * into m from matches where id = p_match for update;
  if not found or me not in (m.p1, coalesce(m.p2, m.p1)) then return; end if;
  if m.status = 'waiting' then update matches set status = 'cancelled' where id = p_match;
  elsif m.status = 'active' then perform finish_match(p_match, case when me = m.p1 then m.p2 else m.p1 end);
  end if;
end $$;

create function public.my_rank(p_lang text) returns int
language sql stable security definer set search_path = public as $$
  select 1 + count(*)::int from ratings
   where lang = p_lang and rating > coalesce((select rating from ratings where user_id = auth.uid() and lang = p_lang), 1000)
$$;

-- Table access for the Data API (explicit, so it works even when new tables aren't auto-exposed).
-- Row Level Security above still decides which ROWS each player can see or change.
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.ratings, public.duel_words to anon, authenticated;
grant update (display_name, country) on public.profiles to authenticated;
grant select, insert, update on public.saves to authenticated;
grant select on public.matches, public.match_answers to authenticated;

-- Only the player-facing functions are callable from the app
revoke execute on function public.make_questions() from public, anon, authenticated;
revoke execute on function public.advance_if_ready(uuid) from public, anon, authenticated;
revoke execute on function public.finish_match(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.find_match(text) from public, anon;
revoke execute on function public.submit_answer(uuid, int, text) from public, anon;
revoke execute on function public.tick_match(uuid) from public, anon;
revoke execute on function public.leave_match(uuid) from public, anon;
grant execute on function public.find_match(text) to authenticated;
grant execute on function public.submit_answer(uuid, int, text) to authenticated;
grant execute on function public.tick_match(uuid) to authenticated;
grant execute on function public.leave_match(uuid) to authenticated;
grant execute on function public.my_rank(text) to anon, authenticated;
grant execute on function public.server_now() to anon, authenticated;

-- ---------- seed: tutorial word ids ----------
insert into public.duel_words (id) values
  ('s1:hello'),
  ('s1:goodbye'),
  ('s1:please'),
  ('s1:thank you'),
  ('s1:sorry'),
  ('s1:name'),
  ('s1:friend'),
  ('s1:morning'),
  ('s1:night'),
  ('s1:welcome'),
  ('s2:rice'),
  ('s2:water'),
  ('s2:chicken'),
  ('s2:egg'),
  ('s2:fish'),
  ('s2:spicy'),
  ('s2:sweet'),
  ('s2:hungry'),
  ('s2:menu'),
  ('s2:bill'),
  ('s3:airport'),
  ('s3:ticket'),
  ('s3:hotel'),
  ('s3:left'),
  ('s3:right'),
  ('s3:map'),
  ('s3:bus'),
  ('s3:station'),
  ('s3:passport'),
  ('s3:near'),
  ('s4:wake up'),
  ('s4:work'),
  ('s4:study'),
  ('s4:read'),
  ('s4:write'),
  ('s4:buy'),
  ('s4:sleep'),
  ('s4:cook'),
  ('s4:wash'),
  ('s4:walk'),
  ('s5:happy'),
  ('s5:sad'),
  ('s5:tired'),
  ('s5:angry'),
  ('s5:scared'),
  ('s5:excited'),
  ('s5:bored'),
  ('s5:busy'),
  ('s5:sick'),
  ('s5:proud'),
  ('s6:shop'),
  ('s6:price'),
  ('s6:cheap'),
  ('s6:expensive'),
  ('s6:money'),
  ('s6:size'),
  ('s6:color'),
  ('s6:discount'),
  ('s7:head'),
  ('s7:hand'),
  ('s7:eye'),
  ('s7:doctor'),
  ('s7:medicine'),
  ('s7:pain'),
  ('s7:hospital'),
  ('s7:rest'),
  ('s8:today'),
  ('s8:tomorrow'),
  ('s8:yesterday'),
  ('s8:week'),
  ('s8:month'),
  ('s8:early'),
  ('s8:late'),
  ('s8:hour'),
  ('s9:mother'),
  ('s9:father'),
  ('s9:brother'),
  ('s9:sister'),
  ('s9:family'),
  ('s9:baby'),
  ('s9:parents'),
  ('s9:grandmother'),
  ('s10:hot'),
  ('s10:cold'),
  ('s10:rain'),
  ('s10:sun'),
  ('s10:wind'),
  ('s10:cloud'),
  ('s10:weather'),
  ('s10:umbrella'),
  ('s11:office'),
  ('s11:meeting'),
  ('s11:email'),
  ('s11:boss'),
  ('s11:job'),
  ('s11:salary'),
  ('s11:team'),
  ('s11:deadline'),
  ('s12:teacher'),
  ('s12:student'),
  ('s12:homework'),
  ('s12:exam'),
  ('s12:class'),
  ('s12:library'),
  ('s12:question'),
  ('s12:answer'),
  ('s13:mountain'),
  ('s13:river'),
  ('s13:tree'),
  ('s13:flower'),
  ('s13:sea'),
  ('s13:island'),
  ('s13:forest'),
  ('s13:beach'),
  ('s14:music'),
  ('s14:movie'),
  ('s14:game'),
  ('s14:sport'),
  ('s14:dance'),
  ('s14:sing'),
  ('s14:draw'),
  ('s14:travel'),
  ('s15:agree'),
  ('s15:maybe'),
  ('s15:of course'),
  ('s15:really'),
  ('s15:exactly'),
  ('s15:no problem'),
  ('s15:see you'),
  ('s15:excuse me');
