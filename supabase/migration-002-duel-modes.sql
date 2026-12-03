-- =====================================================================
-- Migration 002 — duel modes: Casual / Ranked, and 1v1 · 2v2 · 4v4 · 4-player free-for-all
-- Run once AFTER schema.sql: Supabase Dashboard → SQL Editor → New query → paste → Run.
-- Safe to run again (drops and recreates only the objects below).
--
-- Adds, and never touches, the old 1v1 tables (matches / match_answers / find_match ...),
-- so phones still on the previous version keep working until they update.
--
--   duel_pool     every word id with its world (tier) and stage; the server picks harder
--                 words / closer distractors as the difficulty goes up
--   rooms         one online match of any format
--   room_players  the seats of a room: real players and (labelled) bots
--   room_answers  every answer, checked and timed by the server
--
-- Rules
--   casual  : anyone, any rating; difficulty fixed at 0.3 (easier than ranked, not trivial); no rating change
--   ranked  : rating window ±100 that widens 10 pts/s up to ±400; difficulty rises with the players' rating;
--             rating changes only when real players sit on at least two different sides
--   no one else after 20 s (casual) / 30 s (ranked): the empty seats are filled with bots (always marked BOT)
-- =====================================================================

drop function if exists public.find_room(text, text, text) cascade;
drop function if exists public.tick_room(uuid) cascade;
drop function if exists public.submit_room_answer(uuid, int, text) cascade;
drop function if exists public.leave_room(uuid) cascade;
drop function if exists public.in_room(uuid) cascade;
drop function if exists public.room_difficulty(text, int) cascade;
drop function if exists public.make_room_questions(real) cascade;
drop function if exists public.room_add_player(uuid, uuid, int) cascade;
drop function if exists public.room_refresh_avg(uuid) cascade;
drop function if exists public.room_start(uuid) cascade;
drop function if exists public.room_fill_bots(uuid) cascade;
drop function if exists public.room_merge(uuid) cascade;
drop function if exists public.room_bots_act(uuid) cascade;
drop function if exists public.room_advance(uuid) cascade;
drop function if exists public.room_finish(uuid, int) cascade;
drop function if exists public.room_points(real) cascade;
drop table if exists public.room_answers cascade;
drop table if exists public.room_players cascade;
drop table if exists public.rooms cascade;
drop table if exists public.duel_pool cascade;

-- ---------- word pool ----------
create table public.duel_pool (
  id text primary key,                 -- same id the app uses: "<stage id>:<word>"
  tier smallint not null,              -- world index 0..26 (0-2 = basics)
  stage text not null,
  bad text[] not null default '{}'     -- words that share a meaning or a written form: never offered together
);
create index duel_pool_tier on public.duel_pool (tier);
alter table public.duel_pool enable row level security;
create policy "duel pool is public" on public.duel_pool for select using (true);

-- ---------- rooms ----------
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  lang text not null check (lang in ('en-US', 'en-GB', 'zh', 'ja')),
  mode text not null check (mode in ('casual', 'ranked')),
  format text not null check (format in ('1v1', '2v2', '4v4', 'ffa4')),
  size int not null,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'done', 'cancelled')),
  avg_rating int not null,             -- average of the real players (matchmaking)
  fill_at timestamptz not null,        -- empty seats get bots from this moment
  difficulty real,                     -- 0..1, set when the match starts
  questions jsonb,                     -- [{t, type, c: [4 ids], py}]
  current_q int not null default 0,
  q_started_at timestamptz,
  real_sides int not null default 0,   -- sides with a real player at the start
  rated boolean not null default false,
  winner_team int,                     -- null = draw (team formats only; FFA always has one winner)
  created_at timestamptz not null default now(),
  ended_at timestamptz
);
create index rooms_waiting on public.rooms (lang, mode, format, status, created_at);
alter table public.rooms enable row level security;

create table public.room_players (
  room_id uuid not null references public.rooms on delete cascade,
  slot int not null,
  user_id uuid references public.profiles,   -- null = bot
  name text not null,
  flag text not null default 'TH',
  rating int not null,
  team int,                            -- set at the start; FFA: team = slot
  ans int not null default -1,         -- last question answered
  score int not null default 0,        -- only grows when a question closes
  time real not null default 0,        -- seconds spent on correct answers (tie-break)
  correct int not null default 0,
  left_at timestamptz,
  place int,                           -- FFA 1..4; teams 1 = won, 2 = lost, null = draw
  delta int,                           -- rating change (ranked)
  joined_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),   -- last tick from this player (drops closed tabs from the lobby)
  primary key (room_id, slot)
);
create unique index room_players_one_seat on public.room_players (room_id, user_id) where user_id is not null;
create index room_players_user on public.room_players (user_id);
alter table public.room_players enable row level security;

create table public.room_answers (
  room_id uuid not null references public.rooms on delete cascade,
  slot int not null,
  q int not null,
  choice text,
  correct boolean not null,
  points int not null,
  elapsed real not null,
  created_at timestamptz not null default now(),
  primary key (room_id, slot, q)
);
alter table public.room_answers enable row level security;

-- membership check used by the policies (security definer, so the policy on room_players doesn't recurse)
create function public.in_room(p_room uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from room_players where room_id = p_room and user_id = auth.uid())
$$;

create policy "members see their room" on public.rooms for select using (public.in_room(id));
create policy "members see the seats" on public.room_players for select using (public.in_room(room_id));
-- your own answers at once; everyone else's only after that question closed (no peeking)
create policy "see room answers fairly" on public.room_answers for select using (
  public.in_room(room_id) and (
    exists (select 1 from public.room_players p where p.room_id = room_answers.room_id and p.slot = room_answers.slot and p.user_id = auth.uid())
    or exists (select 1 from public.rooms r where r.id = room_answers.room_id and (room_answers.q < r.current_q or r.status = 'done'))
  )
);
-- no insert/update/delete policies: only the functions below change these tables

do $$ begin
  begin alter publication supabase_realtime add table public.rooms; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.room_players; exception when duplicate_object then null; end;
end $$;

-- =====================================================================
-- Server-side logic
-- =====================================================================
create function public.room_points(el real) returns int language sql immutable as $$
  select case when el <= 2 then 5 when el <= 4 then 4 when el <= 6 then 3 when el <= 8 then 2 when el <= 10.5 then 1 else 0 end
$$;

-- 0..1. Casual sits a little below ranked's lowest level; ranked climbs with rating (bronze 0.4 → platinum ~1).
create function public.room_difficulty(p_mode text, p_rating int) returns real language sql immutable as $$
  select case when p_mode = 'casual' then 0.3::real
              else least(1.0, greatest(0.4, 0.4 + (p_rating - 1000) / 900.0))::real end
$$;

-- 10 questions. Higher difficulty: words from later worlds, look-alike distractors from the same lesson,
-- more listening / reverse questions, and no pinyin / kana reading under the word.
create function public.make_room_questions(d real) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  qs jsonb := '[]'::jsonb; tgt record; cand record; ch text[]; excl text[]; typ text; r real;
  lo int := greatest(0, round(26 * (d - 0.45))::int);
  hi int := least(26, round(26 * (d + 0.1))::int);
  near boolean := d >= 0.5;
begin
  for tgt in select id, stage, bad from duel_pool where tier between lo and hi order by random() limit 10 loop
    ch := array[tgt.id]; excl := tgt.bad || tgt.id;
    for cand in
      select p.id, p.bad from duel_pool p
       where p.id <> all(excl) and (p.tier between lo and hi or p.stage = tgt.stage)
       order by (case when near and p.stage = tgt.stage then 0 else 1 end), random()
       limit 40
    loop
      continue when cand.id = any(excl);
      ch := ch || cand.id; excl := excl || cand.id || cand.bad;
      exit when array_length(ch, 1) = 4;
    end loop;
    continue when array_length(ch, 1) < 4;
    select array_agg(c order by random()) into ch from unnest(ch) c;
    r := random();
    typ := case when r < 0.5 - 0.3 * d then 'meaning' when r < 0.65 - 0.05 * d then 'listen' else 'reverse' end;
    qs := qs || jsonb_build_array(jsonb_build_object('t', tgt.id, 'type', typ, 'c', to_jsonb(ch), 'py', d < 0.6));
  end loop;
  return qs;
end $$;

-- average rating of the real players still seated (for matchmaking)
create function public.room_refresh_avg(p_room uuid) returns void
language sql security definer set search_path = public as $$
  update rooms set avg_rating = coalesce((select round(avg(rating))::int from room_players where room_id = p_room and user_id is not null), avg_rating)
   where id = p_room
$$;

create function public.room_add_player(p_room uuid, p_user uuid, p_rating int) returns void
language plpgsql security definer set search_path = public as $$
declare sz int; s int; nm text; fl text;
begin
  select size into sz from rooms where id = p_room;
  select min(g) into s from generate_series(0, sz - 1) g where g not in (select slot from room_players where room_id = p_room);
  if s is null then raise exception 'room full'; end if;
  select display_name, country into nm, fl from profiles where id = p_user;
  insert into room_players (room_id, slot, user_id, name, flag, rating)
  values (p_room, s, p_user, coalesce(nm, 'ผู้เล่น'), coalesce(fl, 'TH'), p_rating);
  perform room_refresh_avg(p_room);
end $$;

-- Every seat is taken: split into sides (ratings balanced by a snake draft), pick the questions, start in 5 s.
create function public.room_start(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m rooms; d real; sides int;
begin
  select * into m from rooms where id = p_room for update;
  if m.status <> 'waiting' then return; end if;
  if m.format = 'ffa4' then
    update room_players set team = slot where room_id = p_room;
  else
    update room_players p set team = x.t from (
      select slot, case when (row_number() over (order by rating desc, random()) - 1) % 4 in (0, 3) then 0 else 1 end as t
        from room_players where room_id = p_room) x
     where p.room_id = p_room and p.slot = x.slot;
  end if;
  select count(distinct team) into sides from room_players where room_id = p_room and user_id is not null;
  d := room_difficulty(m.mode, m.avg_rating);
  update rooms set status = 'active', difficulty = d, questions = make_room_questions(d), current_q = 0,
         q_started_at = now() + interval '5 seconds', real_sides = sides,
         rated = (mode = 'ranked' and sides >= 2)
   where id = p_room;
end $$;

-- Nobody else came in time: fill the empty seats with bots near the room's rating, then start.
create function public.room_fill_bots(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m rooms; g int;
  names text[] := array['KaiLearns','MeiMei88','TomoRun','Ploy.bkk','LinhVN','Arif_ID','JinSoo','Rafa.br','Nami_JP','Bao_HN','Sora77','Mali_CNX','Dewi.sb','Hyun_K','Lucas.fr','Aiko.o','Pim_KKC','Chen.L','Rizal.ph','Noor.my'];
  flags text[] := array['TH','CN','JP','VN','KR','ID','PH','MY','BR','FR'];
begin
  select * into m from rooms where id = p_room for update;
  if m.status <> 'waiting' then return; end if;
  for g in select s from generate_series(0, m.size - 1) s where s not in (select slot from room_players where room_id = p_room) loop
    insert into room_players (room_id, slot, user_id, name, flag, rating)
    values (p_room, g, null,
            coalesce((select x from unnest(names) x where x not in (select name from room_players where room_id = p_room) order by random() limit 1), 'Bot' || g),
            flags[1 + floor(random() * array_length(flags, 1))::int], m.avg_rating + floor(random() * 121)::int - 60);
  end loop;
  perform room_start(p_room);
end $$;

-- While waiting, a younger room moves its players into an older compatible room that has space,
-- so two people who opened rooms at the same moment still meet.
create function public.room_merge(p_room uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare m rooms; t rooms; n int; pl record;
begin
  select * into m from rooms where id = p_room for update skip locked;
  if not found or m.status <> 'waiting' then return p_room; end if;
  select count(*) into n from room_players where room_id = p_room;
  select r.* into t from rooms r
   where r.id <> m.id and r.status = 'waiting' and r.lang = m.lang and r.mode = m.mode and r.format = m.format
     and r.created_at < m.created_at and r.created_at > now() - interval '2 minutes'
     and exists (select 1 from room_players where room_id = r.id and user_id is not null and seen_at > now() - interval '8 seconds')
     and (select count(*) from room_players where room_id = r.id) + n <= r.size
     and (r.mode = 'casual' or abs(r.avg_rating - m.avg_rating) <= least(400, 100 + 10 * extract(epoch from now() - r.created_at)))
   order by abs(r.avg_rating - m.avg_rating), r.created_at
   limit 1 for update skip locked;
  if not found then return p_room; end if;
  for pl in select user_id, rating from room_players where room_id = p_room and user_id is not null order by slot loop
    delete from room_players where room_id = p_room and user_id = pl.user_id;
    perform room_add_player(t.id, pl.user_id, pl.rating);
  end loop;
  update rooms set status = 'cancelled' where id = p_room;
  if (select count(*) from room_players where room_id = t.id) >= t.size then perform room_start(t.id); end if;
  return t.id;
end $$;

-- Bots answer on a timetable fixed per room/question/seat; stronger bots (higher rating) are faster and
-- more accurate, harder questions make them a little less accurate. Called from every tick and answer.
create function public.room_bots_act(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m rooms; b record; t_at real; acc real; ok boolean; el real;
begin
  select * into m from rooms where id = p_room;
  if m.status <> 'active' or now() < m.q_started_at then return; end if;
  el := extract(epoch from now() - m.q_started_at);
  for b in select p.slot, p.rating from room_players p
            where p.room_id = p_room and p.user_id is null and p.left_at is null
              and not exists (select 1 from room_answers a where a.room_id = p_room and a.slot = p.slot and a.q = m.current_q)
  loop
    t_at := (1.3 + (abs(hashtext(p_room::text || m.current_q || '/' || b.slot)) % 1000) / 1000.0 * 6.5)
          * least(1.3, greatest(0.6, 1.25 - (b.rating - 900) / 800.0));
    continue when el < t_at;
    if t_at > 10 then
      insert into room_answers values (p_room, b.slot, m.current_q, null, false, 0, 10, now()) on conflict do nothing;
    else
      acc := least(0.92, greatest(0.45, 0.6 + (b.rating - 1000) / 1000.0 - 0.1 * coalesce(m.difficulty, 0.3)));
      ok := (abs(hashtext(p_room::text || m.current_q || 'ok' || b.slot)) % 1000) / 1000.0 < acc;
      insert into room_answers values (p_room, b.slot, m.current_q,
        case when ok then m.questions -> m.current_q ->> 't' else null end, ok, case when ok then room_points(t_at) else 0 end, t_at, now())
      on conflict do nothing;
    end if;
    update room_players set ans = m.current_q where room_id = p_room and slot = b.slot;
  end loop;
end $$;

-- Close the current question when every seat still playing answered or time ran out; add its points; next or finish.
create function public.room_advance(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m rooms; need int; got int;
begin
  perform room_bots_act(p_room);
  select * into m from rooms where id = p_room for update;
  if not found or m.status <> 'active' then return; end if;
  select count(*) into need from room_players where room_id = p_room and left_at is null;
  select count(*) into got from room_answers a join room_players p on p.room_id = a.room_id and p.slot = a.slot
   where a.room_id = p_room and a.q = m.current_q and p.left_at is null;
  if got < need and now() < m.q_started_at + interval '10.5 seconds' then return; end if;

  update room_players p set score = p.score + a.points,
         time = p.time + case when a.correct then a.elapsed else 0 end,
         correct = p.correct + a.correct::int
    from room_answers a
   where p.room_id = p_room and a.room_id = p_room and a.slot = p.slot and a.q = m.current_q;

  if m.current_q >= jsonb_array_length(m.questions) - 1 then
    perform room_finish(p_room, null);
  else
    update rooms set current_q = current_q + 1, q_started_at = now() + interval '2.5 seconds' where id = p_room;
  end if;
end $$;

-- Decide the result and, in ranked, update ratings (Elo against the other side's average; FFA pairwise).
create function public.room_finish(p_room uuid, p_forced_team int) returns void
language plpgsql security definer set search_path = public as $$
declare m rooms; w int; p record; o record; my_avg real; op_avg real; s real; e real; k real; n int; nr int; cur int; acc real;
begin
  select * into m from rooms where id = p_room for update;
  if not found or m.status <> 'active' then return; end if;

  if m.format = 'ffa4' then
    -- places by score, then less time on correct answers; a player who left is last. Only one winner.
    update room_players rp set place = x.pl from (
      select slot, row_number() over (order by (left_at is not null), score desc, time asc, random()) as pl
        from room_players where room_id = p_room) x
     where rp.room_id = p_room and rp.slot = x.slot;
    if p_forced_team is not null then
      update room_players set place = place + 1 where room_id = p_room and slot <> p_forced_team and place < (select place from room_players where room_id = p_room and slot = p_forced_team);
      update room_players set place = 1 where room_id = p_room and slot = p_forced_team;
    end if;
    select slot into w from room_players where room_id = p_room and place = 1;
  else
    if p_forced_team is not null then w := p_forced_team;
    else
      select case when s0 > s1 then 0 when s1 > s0 then 1 when s0 > 0 and t0 < t1 then 0 when s0 > 0 and t1 < t0 then 1 else null end into w
        from (select coalesce(sum(score) filter (where team = 0), 0) s0, coalesce(sum(score) filter (where team = 1), 0) s1,
                     coalesce(sum(time) filter (where team = 0), 0) t0, coalesce(sum(time) filter (where team = 1), 0) t1
                from room_players where room_id = p_room) z;
    end if;
    update room_players set place = case when w is null then null when team = w then 1 else 2 end where room_id = p_room;
  end if;

  if m.rated then
    k := case m.format when '1v1' then 32 when '2v2' then 28 when '4v4' then 24 else 32 end;
    select count(*) into n from room_players where room_id = p_room;
    for p in select * from room_players where room_id = p_room and user_id is not null loop
      select rating into cur from ratings where user_id = p.user_id and lang = m.lang for update;
      if cur is null then continue; end if;
      if m.format = 'ffa4' then
        acc := 0;
        for o in select * from room_players where room_id = p_room and slot <> p.slot loop
          s := case when p.left_at is not null then 0 when p.place < o.place then 1 else 0 end;
          e := 1.0 / (1 + power(10, (o.rating - p.rating) / 400.0));
          acc := acc + (s - e);
        end loop;
        nr := round(cur + k / (n - 1) * acc)::int;
      else
        select avg(rating) into my_avg from room_players where room_id = p_room and team = p.team;
        select avg(rating) into op_avg from room_players where room_id = p_room and team <> p.team;
        s := case when p.left_at is not null then 0 when w is null then 0.5 when p.team = w then 1 else 0 end;
        e := 1.0 / (1 + power(10, (op_avg - my_avg) / 400.0));
        nr := round(cur + k * (s - e))::int;
      end if;
      nr := greatest(nr, league_floor(cur));
      update ratings set rating = nr, updated_at = now(),
             wins = wins + (case when m.format = 'ffa4' then p.place = 1 and p.left_at is null else w is not null and p.team = w and p.left_at is null end)::int,
             losses = losses + (case when m.format = 'ffa4' then p.place > 1 or p.left_at is not null else (w is not null and p.team <> w) or p.left_at is not null end)::int,
             draws = draws + (m.format <> 'ffa4' and w is null and p.left_at is null)::int
       where user_id = p.user_id and lang = m.lang;
      update room_players set delta = nr - cur where room_id = p_room and slot = p.slot;
    end loop;
  end if;

  update rooms set status = 'done', winner_team = w, ended_at = now() where id = p_room;
end $$;

-- ---------- player-facing ----------
-- Join the best waiting room for this language / mode / format, or open a new one.
create function public.find_room(p_lang text, p_mode text, p_format text) returns public.rooms
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); my_rating int; m rooms; sz int; o_room record;
begin
  if me is null then raise exception 'not signed in'; end if;
  if p_mode not in ('casual', 'ranked') or p_format not in ('1v1', '2v2', '4v4', 'ffa4') then raise exception 'bad mode'; end if;
  insert into profiles (id) values (me) on conflict (id) do nothing;
  insert into ratings (user_id, lang) values (me, p_lang) on conflict do nothing;
  select rating into my_rating from ratings where user_id = me and lang = p_lang;

  -- leave any room I was still waiting in
  for o_room in select r.id from rooms r join room_players p on p.room_id = r.id where p.user_id = me and r.status = 'waiting' loop
    delete from room_players where room_id = o_room.id and user_id = me;
    if not exists (select 1 from room_players where room_id = o_room.id and user_id is not null) then
      update rooms set status = 'cancelled' where id = o_room.id;
    else perform room_refresh_avg(o_room.id); end if;
  end loop;

  sz := case p_format when '1v1' then 2 when '2v2' then 4 when '4v4' then 8 else 4 end;
  select r.* into m from rooms r
   where r.status = 'waiting' and r.lang = p_lang and r.mode = p_mode and r.format = p_format
     and r.created_at > now() - interval '2 minutes'
     and exists (select 1 from room_players where room_id = r.id and user_id is not null and seen_at > now() - interval '8 seconds')
     and (select count(*) from room_players where room_id = r.id) < r.size
     and (p_mode = 'casual' or abs(r.avg_rating - my_rating) <= least(400, 100 + 10 * extract(epoch from now() - r.created_at)))
   order by abs(r.avg_rating - my_rating), r.created_at
   limit 1 for update skip locked;

  if not found then
    insert into rooms (lang, mode, format, size, avg_rating, fill_at)
    values (p_lang, p_mode, p_format, sz, my_rating,
            now() + case when p_mode = 'ranked' then interval '30 seconds' else interval '20 seconds' end)
    returning * into m;
  end if;
  perform room_add_player(m.id, me, my_rating);
  if (select count(*) from room_players where room_id = m.id) >= m.size then perform room_start(m.id); end if;
  select * into m from rooms where id = m.id;
  return m;
end $$;

-- Clients call this about once a second: merges/fills waiting rooms, lets bots answer, closes questions on time.
-- Returns the room the player is in now (a merge can move them).
create function public.tick_room(p_room uuid) returns public.rooms
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m rooms; rid uuid := p_room;
begin
  if not exists (select 1 from room_players where room_id = p_room and user_id = me) then
    select r.id into rid from rooms r join room_players p on p.room_id = r.id
     where p.user_id = me and r.status in ('waiting', 'active') order by r.created_at desc limit 1;
    if rid is null then raise exception 'not in this room'; end if;
  end if;
  update room_players set seen_at = now() where room_id = rid and user_id = me;
  select * into m from rooms where id = rid;
  if m.status = 'waiting' then
    -- players who closed the app while waiting give their seat back
    delete from room_players where room_id = rid and user_id is not null and user_id <> me and seen_at < now() - interval '10 seconds';
    perform room_refresh_avg(rid);
    rid := room_merge(rid);
    select * into m from rooms where id = rid;
    if m.status = 'waiting' and now() >= m.fill_at then perform room_fill_bots(rid); end if;
  elsif m.status = 'active' then
    perform room_advance(rid);
  end if;
  select * into m from rooms where id = rid;
  return m;
end $$;

-- A player answers. The server checks the choice and measures the time itself.
create function public.submit_room_answer(p_room uuid, p_q int, p_choice text) returns public.room_answers
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m rooms; s int; el real; ok boolean; pts int; a room_answers;
begin
  select * into m from rooms where id = p_room;
  select slot into s from room_players where room_id = p_room and user_id = me and left_at is null;
  if not found or m.status <> 'active' or s is null then raise exception 'not in this match'; end if;
  if p_q <> m.current_q then raise exception 'question closed'; end if;
  el := extract(epoch from (now() - m.q_started_at));
  if el < 0 then raise exception 'question not open yet'; end if;
  if el > 10.5 then ok := false; pts := 0; el := 10;
  else
    ok := (m.questions -> p_q ->> 't') = p_choice;
    pts := case when ok then room_points(el) else 0 end;
  end if;
  insert into room_answers (room_id, slot, q, choice, correct, points, elapsed)
  values (p_room, s, p_q, p_choice, ok, pts, el) returning * into a;   -- primary key blocks a second answer
  update room_players set ans = p_q where room_id = p_room and slot = s;
  perform room_advance(p_room);
  return a;
end $$;

-- Leave a waiting room, or quit a running match (counts as a loss in ranked).
-- If that leaves real players on only one side of a match that had several, that side wins at once.
create function public.leave_room(p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m rooms; sides int; left_team int;
begin
  select * into m from rooms where id = p_room for update;
  if not found or not exists (select 1 from room_players where room_id = p_room and user_id = me) then return; end if;
  if m.status = 'waiting' then
    delete from room_players where room_id = p_room and user_id = me;
    if not exists (select 1 from room_players where room_id = p_room and user_id is not null) then
      update rooms set status = 'cancelled' where id = p_room;
    else perform room_refresh_avg(p_room); end if;
  elsif m.status = 'active' then
    update room_players set left_at = now() where room_id = p_room and user_id = me and left_at is null;
    select count(distinct team), min(team) into sides, left_team from room_players where room_id = p_room and user_id is not null and left_at is null;
    if sides = 0 then perform room_finish(p_room, null);
    elsif sides = 1 and m.real_sides >= 2 then perform room_finish(p_room, left_team);
    else perform room_advance(p_room); end if;
  end if;
end $$;

-- ---------- access ----------
grant select on public.duel_pool to anon, authenticated;
grant select on public.rooms, public.room_players, public.room_answers to authenticated;

revoke execute on function public.in_room(uuid) from public, anon;
grant execute on function public.in_room(uuid) to authenticated;
revoke execute on function public.room_difficulty(text, int) from public, anon, authenticated;
revoke execute on function public.make_room_questions(real) from public, anon, authenticated;
revoke execute on function public.room_add_player(uuid, uuid, int) from public, anon, authenticated;
revoke execute on function public.room_refresh_avg(uuid) from public, anon, authenticated;
revoke execute on function public.room_start(uuid) from public, anon, authenticated;
revoke execute on function public.room_fill_bots(uuid) from public, anon, authenticated;
revoke execute on function public.room_merge(uuid) from public, anon, authenticated;
revoke execute on function public.room_bots_act(uuid) from public, anon, authenticated;
revoke execute on function public.room_advance(uuid) from public, anon, authenticated;
revoke execute on function public.room_finish(uuid, int) from public, anon, authenticated;
revoke execute on function public.find_room(text, text, text) from public, anon;
revoke execute on function public.tick_room(uuid) from public, anon;
revoke execute on function public.submit_room_answer(uuid, int, text) from public, anon;
revoke execute on function public.leave_room(uuid) from public, anon;
grant execute on function public.find_room(text, text, text) to authenticated;
grant execute on function public.tick_room(uuid) to authenticated;
grant execute on function public.submit_room_answer(uuid, int, text) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;

-- ---------- seed: every word of the game (generated from packs/) ----------
insert into public.duel_pool (id, tier, stage, bad) values
('s1:hello',0,'s1','{}'),
('s1:goodbye',0,'s1','{}'),
('s1:please',0,'s1','{}'),
('s1:thank you',0,'s1','{}'),
('s1:sorry',0,'s1','{}'),
('s1:name',0,'s1','{}'),
('s1:friend',0,'s1','{}'),
('s1:morning',0,'s1','{}'),
('s1:night',0,'s1','{}'),
('s1:welcome',0,'s1','{}'),
('s2:rice',0,'s2','{}'),
('s2:water',0,'s2','{}'),
('s2:chicken',0,'s2','{}'),
('s2:egg',0,'s2','{}'),
('s2:fish',0,'s2','{}'),
('s2:spicy',0,'s2','{}'),
('s2:sweet',0,'s2','{}'),
('s2:hungry',0,'s2','{}'),
('s2:menu',0,'s2','{}'),
('s2:bill',0,'s2',array['w21-5:check']),
('s3:airport',0,'s3','{}'),
('s3:ticket',0,'s3','{}'),
('s3:hotel',0,'s3','{}'),
('s3:left',0,'s3','{}'),
('s3:right',0,'s3','{}'),
('s3:map',0,'s3','{}'),
('s3:bus',0,'s3','{}'),
('s3:station',0,'s3','{}'),
('s3:passport',0,'s3','{}'),
('s3:near',0,'s3','{}'),
('s4:wake up',0,'s4','{}'),
('s4:work',0,'s4','{}'),
('s4:study',0,'s4','{}'),
('s4:read',0,'s4','{}'),
('s4:write',0,'s4','{}'),
('s4:buy',0,'s4','{}'),
('s4:sleep',0,'s4','{}'),
('s4:cook',0,'s4','{}'),
('s4:wash',0,'s4','{}'),
('s4:walk',0,'s4','{}'),
('s5:happy',0,'s5','{}'),
('s5:sad',0,'s5','{}'),
('s5:tired',0,'s5','{}'),
('s5:angry',0,'s5','{}'),
('s5:scared',0,'s5','{}'),
('s5:excited',0,'s5','{}'),
('s5:bored',0,'s5','{}'),
('s5:busy',0,'s5','{}'),
('s5:sick',0,'s5','{}'),
('s5:proud',0,'s5','{}'),
('s6:shop',1,'s6','{}'),
('s6:price',1,'s6','{}'),
('s6:cheap',1,'s6','{}'),
('s6:expensive',1,'s6','{}'),
('s6:money',1,'s6','{}'),
('s6:size',1,'s6','{}'),
('s6:color',1,'s6','{}'),
('s6:discount',1,'s6','{}'),
('s7:head',1,'s7','{}'),
('s7:hand',1,'s7','{}'),
('s7:eye',1,'s7',array['w17-3:grandfather']),
('s7:doctor',1,'s7','{}'),
('s7:medicine',1,'s7','{}'),
('s7:pain',1,'s7','{}'),
('s7:hospital',1,'s7','{}'),
('s7:rest',1,'s7','{}'),
('s8:today',1,'s8','{}'),
('s8:tomorrow',1,'s8','{}'),
('s8:yesterday',1,'s8','{}'),
('s8:week',1,'s8','{}'),
('s8:month',1,'s8','{}'),
('s8:early',1,'s8','{}'),
('s8:late',1,'s8',array['w12-8:slow']),
('s8:hour',1,'s8','{}'),
('s9:mother',1,'s9','{}'),
('s9:father',1,'s9','{}'),
('s9:brother',1,'s9','{}'),
('s9:sister',1,'s9','{}'),
('s9:family',1,'s9','{}'),
('s9:baby',1,'s9','{}'),
('s9:parents',1,'s9','{}'),
('s9:grandmother',1,'s9','{}'),
('s10:hot',1,'s10','{}'),
('s10:cold',1,'s10','{}'),
('s10:rain',1,'s10','{}'),
('s10:sun',1,'s10','{}'),
('s10:wind',1,'s10','{}'),
('s10:cloud',1,'s10','{}'),
('s10:weather',1,'s10','{}'),
('s10:umbrella',1,'s10','{}'),
('s11:office',2,'s11','{}'),
('s11:meeting',2,'s11','{}'),
('s11:email',2,'s11','{}'),
('s11:boss',2,'s11','{}'),
('s11:job',2,'s11',array['w11-3:task']),
('s11:salary',2,'s11','{}'),
('s11:team',2,'s11','{}'),
('s11:deadline',2,'s11','{}'),
('s12:teacher',2,'s12','{}'),
('s12:student',2,'s12','{}'),
('s12:homework',2,'s12','{}'),
('s12:exam',2,'s12','{}'),
('s12:class',2,'s12','{}'),
('s12:library',2,'s12','{}'),
('s12:question',2,'s12','{}'),
('s12:answer',2,'s12','{}'),
('s13:mountain',2,'s13','{}'),
('s13:river',2,'s13','{}'),
('s13:tree',2,'s13',array['w15-7:plant']),
('s13:flower',2,'s13',array['w20-9:spend']),
('s13:sea',2,'s13','{}'),
('s13:island',2,'s13','{}'),
('s13:forest',2,'s13','{}'),
('s13:beach',2,'s13','{}'),
('s14:music',2,'s14',array['w16-4:song']),
('s14:movie',2,'s14','{}'),
('s14:game',2,'s14','{}'),
('s14:sport',2,'s14','{}'),
('s14:dance',2,'s14','{}'),
('s14:sing',2,'s14','{}'),
('s14:draw',2,'s14','{}'),
('s14:travel',2,'s14','{}'),
('s15:agree',2,'s15','{}'),
('s15:maybe',2,'s15','{}'),
('s15:of course',2,'s15','{}'),
('s15:really',2,'s15','{}'),
('s15:exactly',2,'s15',array['w13-6:correct']),
('s15:no problem',2,'s15','{}'),
('s15:see you',2,'s15','{}'),
('s15:excuse me',2,'s15','{}'),
('w4-1:coffee',3,'w4-1','{}'),
('w4-1:tea',3,'w4-1','{}'),
('w4-1:milk',3,'w4-1','{}'),
('w4-1:ice',3,'w4-1','{}'),
('w4-2:order',3,'w4-2','{}'),
('w4-2:table',3,'w4-2','{}'),
('w4-2:waiter',3,'w4-2','{}'),
('w4-2:dish',3,'w4-2','{}'),
('w4-3:delicious',3,'w4-3','{}'),
('w4-3:salty',3,'w4-3','{}'),
('w4-3:sour',3,'w4-3','{}'),
('w4-3:bitter',3,'w4-3','{}'),
('w4-4:breakfast',3,'w4-4','{}'),
('w4-4:lunch',3,'w4-4','{}'),
('w4-4:dinner',3,'w4-4','{}'),
('w4-4:snack',3,'w4-4','{}'),
('w4-5:spoon',3,'w4-5','{}'),
('w4-5:fork',3,'w4-5','{}'),
('w4-5:glass',3,'w4-5','{}'),
('w4-5:plate',3,'w4-5','{}'),
('w4-6:fruit',3,'w4-6','{}'),
('w4-6:banana',3,'w4-6','{}'),
('w4-6:mango',3,'w4-6','{}'),
('w4-6:orange',3,'w4-6','{}'),
('w4-7:pork',3,'w4-7','{}'),
('w4-7:beef',3,'w4-7','{}'),
('w4-7:shrimp',3,'w4-7','{}'),
('w4-7:noodles',3,'w4-7','{}'),
('w4-8:vegetable',3,'w4-8','{}'),
('w4-8:bread',3,'w4-8','{}'),
('w4-8:soup',3,'w4-8','{}'),
('w4-8:sugar',3,'w4-8','{}'),
('w4-9:cash',3,'w4-9','{}'),
('w4-9:receipt',3,'w4-9','{}'),
('w4-9:tip',3,'w4-9','{}'),
('w4-9:change',3,'w4-9','{}'),
('w4-10:would like',3,'w4-10','{}'),
('w4-10:take away',3,'w4-10','{}'),
('w4-10:enough',3,'w4-10','{}'),
('w4-10:more',3,'w4-10','{}'),
('w4-11:full',3,'w4-11','{}'),
('w4-11:thirsty',3,'w4-11','{}'),
('w4-11:favorite',3,'w4-11','{}'),
('w4-11:taste',3,'w4-11','{}'),
('w5-1:check in',4,'w5-1','{}'),
('w5-1:check out',4,'w5-1','{}'),
('w5-1:reservation',4,'w5-1','{}'),
('w5-1:key',4,'w5-1','{}'),
('w5-2:room',4,'w5-2','{}'),
('w5-2:bed',4,'w5-2','{}'),
('w5-2:floor',4,'w5-2','{}'),
('w5-2:elevator',4,'w5-2','{}'),
('w5-3:towel',4,'w5-3','{}'),
('w5-3:shower',4,'w5-3','{}'),
('w5-3:pillow',4,'w5-3','{}'),
('w5-3:blanket',4,'w5-3','{}'),
('w5-4:broken',4,'w5-4','{}'),
('w5-4:noisy',4,'w5-4','{}'),
('w5-4:dirty',4,'w5-4','{}'),
('w5-4:clean',4,'w5-4','{}'),
('w5-5:wifi',4,'w5-5','{}'),
('w5-5:password',4,'w5-5','{}'),
('w5-5:laundry',4,'w5-5','{}'),
('w5-5:pool',4,'w5-5','{}'),
('w5-6:reception',4,'w5-6','{}'),
('w5-6:luggage',4,'w5-6','{}'),
('w5-6:available',4,'w5-6',array['w7-2:free']),
('w5-6:included',4,'w5-6','{}'),
('w5-7:apartment',4,'w5-7','{}'),
('w5-7:rent',4,'w5-7','{}'),
('w5-7:neighbor',4,'w5-7','{}'),
('w5-7:guest',4,'w5-7','{}'),
('w5-8:door',4,'w5-8','{}'),
('w5-8:window',4,'w5-8','{}'),
('w5-8:stairs',4,'w5-8','{}'),
('w5-8:entrance',4,'w5-8','{}'),
('w5-9:air conditioner',4,'w5-9','{}'),
('w5-9:light',4,'w5-9',array['w18-5:fire']),
('w5-9:fan',4,'w5-9','{}'),
('w5-9:remote',4,'w5-9','{}'),
('w5-10:stay',4,'w5-10',array['w20-8:break']),
('w5-10:extra',4,'w5-10',array['w22-6:special']),
('w5-10:safe',4,'w5-10','{}'),
('w5-10:view',4,'w5-10','{}'),
('w5-11:comfortable',4,'w5-11','{}'),
('w5-11:quiet',4,'w5-11','{}'),
('w5-11:recommend',4,'w5-11','{}'),
('w5-11:service',4,'w5-11','{}'),
('w6-1:car',5,'w6-1','{}'),
('w6-1:taxi',5,'w6-1','{}'),
('w6-1:train',5,'w6-1','{}'),
('w6-1:motorcycle',5,'w6-1','{}'),
('w6-2:bicycle',5,'w6-2','{}'),
('w6-2:boat',5,'w6-2','{}'),
('w6-2:plane',5,'w6-2','{}'),
('w6-2:subway',5,'w6-2','{}'),
('w6-3:road',5,'w6-3','{}'),
('w6-3:traffic',5,'w6-3','{}'),
('w6-3:corner',5,'w6-3','{}'),
('w6-3:bridge',5,'w6-3','{}'),
('w6-4:straight',5,'w6-4','{}'),
('w6-4:turn',5,'w6-4','{}'),
('w6-4:far',5,'w6-4','{}'),
('w6-4:across',5,'w6-4','{}'),
('w6-5:flight',5,'w6-5','{}'),
('w6-5:gate',5,'w6-5','{}'),
('w6-5:delay',5,'w6-5','{}'),
('w6-5:boarding pass',5,'w6-5','{}'),
('w6-6:bag',5,'w6-6','{}'),
('w6-6:suitcase',5,'w6-6','{}'),
('w6-6:heavy',5,'w6-6','{}'),
('w6-6:pack',5,'w6-6','{}'),
('w6-7:fare',5,'w6-7','{}'),
('w6-7:one-way',5,'w6-7',array['w10-11:single']),
('w6-7:round trip',5,'w6-7','{}'),
('w6-7:seat',5,'w6-7','{}'),
('w6-8:arrive',5,'w6-8','{}'),
('w6-8:leave',5,'w6-8',array['w27-2:hit the road']),
('w6-8:wait',5,'w6-8','{}'),
('w6-8:miss',5,'w6-8','{}'),
('w6-9:drive',5,'w6-9','{}'),
('w6-9:park',5,'w6-9','{}'),
('w6-9:gas station',5,'w6-9','{}'),
('w6-9:license',5,'w6-9','{}'),
('w6-10:accident',5,'w6-10','{}'),
('w6-10:careful',5,'w6-10','{}'),
('w6-10:helmet',5,'w6-10','{}'),
('w6-10:dangerous',5,'w6-10','{}'),
('w6-11:trip',5,'w6-11','{}'),
('w6-11:tourist',5,'w6-11','{}'),
('w6-11:guide',5,'w6-11','{}'),
('w6-11:visit',5,'w6-11','{}'),
('w7-1:market',6,'w7-1','{}'),
('w7-1:mall',6,'w7-1','{}'),
('w7-1:cashier',6,'w7-1','{}'),
('w7-1:customer',6,'w7-1','{}'),
('w7-2:how much',6,'w7-2','{}'),
('w7-2:cost',6,'w7-2',array['w24-4:expense']),
('w7-2:sale',6,'w7-2','{}'),
('w7-2:free',6,'w7-2',array['w5-6:available']),
('w7-3:shirt',6,'w7-3','{}'),
('w7-3:pants',6,'w7-3','{}'),
('w7-3:shoes',6,'w7-3','{}'),
('w7-3:dress',6,'w7-3','{}'),
('w7-4:try on',6,'w7-4','{}'),
('w7-4:fit',6,'w7-4','{}'),
('w7-4:big',6,'w7-4','{}'),
('w7-4:small',6,'w7-4','{}'),
('w7-5:pay',6,'w7-5','{}'),
('w7-5:card',6,'w7-5','{}'),
('w7-5:coin',6,'w7-5','{}'),
('w7-5:total',6,'w7-5','{}'),
('w7-6:return',6,'w7-6','{}'),
('w7-6:refund',6,'w7-6','{}'),
('w7-6:exchange',6,'w7-6','{}'),
('w7-6:damaged',6,'w7-6','{}'),
('w7-7:hundred',6,'w7-7','{}'),
('w7-7:thousand',6,'w7-7','{}'),
('w7-7:half',6,'w7-7','{}'),
('w7-7:double',6,'w7-7','{}'),
('w7-8:online',6,'w7-8','{}'),
('w7-8:delivery',6,'w7-8','{}'),
('w7-8:package',6,'w7-8','{}'),
('w7-8:cart',6,'w7-8','{}'),
('w7-9:soap',6,'w7-9','{}'),
('w7-9:shampoo',6,'w7-9','{}'),
('w7-9:toothbrush',6,'w7-9','{}'),
('w7-9:tissue',6,'w7-9','{}'),
('w7-10:quality',6,'w7-10','{}'),
('w7-10:brand',6,'w7-10','{}'),
('w7-10:new',6,'w7-10','{}'),
('w7-10:old',6,'w7-10','{}'),
('w7-11:choose',6,'w7-11',array['w21-11:pick']),
('w7-11:decide',6,'w7-11','{}'),
('w7-11:want',6,'w7-11','{}'),
('w7-11:need',6,'w7-11','{}'),
('w8-1:kitchen',7,'w8-1','{}'),
('w8-1:bedroom',7,'w8-1','{}'),
('w8-1:bathroom',7,'w8-1','{}'),
('w8-1:living room',7,'w8-1','{}'),
('w8-2:chair',7,'w8-2','{}'),
('w8-2:sofa',7,'w8-2','{}'),
('w8-2:desk',7,'w8-2','{}'),
('w8-2:shelf',7,'w8-2','{}'),
('w8-3:fridge',7,'w8-3','{}'),
('w8-3:stove',7,'w8-3','{}'),
('w8-3:pan',7,'w8-3','{}'),
('w8-3:knife',7,'w8-3','{}'),
('w8-4:sweep',7,'w8-4','{}'),
('w8-4:dishes',7,'w8-4','{}'),
('w8-4:trash',7,'w8-4','{}'),
('w8-4:tidy',7,'w8-4','{}'),
('w8-5:mirror',7,'w8-5','{}'),
('w8-5:clock',7,'w8-5','{}'),
('w8-5:box',7,'w8-5','{}'),
('w8-5:bottle',7,'w8-5','{}'),
('w8-6:garden',7,'w8-6','{}'),
('w8-6:roof',7,'w8-6','{}'),
('w8-6:wall',7,'w8-6','{}'),
('w8-6:yard',7,'w8-6','{}'),
('w8-7:pet',7,'w8-7','{}'),
('w8-7:dog',7,'w8-7','{}'),
('w8-7:cat',7,'w8-7','{}'),
('w8-7:feed',7,'w8-7','{}'),
('w8-8:fix',7,'w8-8','{}'),
('w8-8:tool',7,'w8-8','{}'),
('w8-8:leak',7,'w8-8','{}'),
('w8-8:plug',7,'w8-8','{}'),
('w8-9:electricity',7,'w8-9','{}'),
('w8-9:switch',7,'w8-9','{}'),
('w8-9:battery',7,'w8-9','{}'),
('w8-9:charge',7,'w8-9','{}'),
('w8-10:inside',7,'w8-10','{}'),
('w8-10:outside',7,'w8-10','{}'),
('w8-10:under',7,'w8-10','{}'),
('w8-10:between',7,'w8-10','{}'),
('w8-11:behind',7,'w8-11','{}'),
('w8-11:in front of',7,'w8-11','{}'),
('w8-11:next to',7,'w8-11','{}'),
('w8-11:above',7,'w8-11','{}'),
('w9-1:fever',8,'w9-1','{}'),
('w9-1:cough',8,'w9-1','{}'),
('w9-1:headache',8,'w9-1','{}'),
('w9-1:sore throat',8,'w9-1','{}'),
('w9-2:stomachache',8,'w9-2','{}'),
('w9-2:dizzy',8,'w9-2','{}'),
('w9-2:allergy',8,'w9-2','{}'),
('w9-2:hurt',8,'w9-2','{}'),
('w9-3:leg',8,'w9-3','{}'),
('w9-3:arm',8,'w9-3','{}'),
('w9-3:back',8,'w9-3','{}'),
('w9-3:stomach',8,'w9-3','{}'),
('w9-4:mouth',8,'w9-4','{}'),
('w9-4:nose',8,'w9-4','{}'),
('w9-4:ear',8,'w9-4','{}'),
('w9-4:tooth',8,'w9-4','{}'),
('w9-5:nurse',8,'w9-5','{}'),
('w9-5:appointment',8,'w9-5','{}'),
('w9-5:emergency',8,'w9-5','{}'),
('w9-5:ambulance',8,'w9-5','{}'),
('w9-6:pill',8,'w9-6','{}'),
('w9-6:injection',8,'w9-6','{}'),
('w9-6:pharmacy',8,'w9-6','{}'),
('w9-6:prescription',8,'w9-6','{}'),
('w9-7:exercise',8,'w9-7','{}'),
('w9-7:healthy',8,'w9-7','{}'),
('w9-7:weight',8,'w9-7','{}'),
('w9-7:diet',8,'w9-7','{}'),
('w9-8:cut',8,'w9-8','{}'),
('w9-8:blood',8,'w9-8','{}'),
('w9-8:bandage',8,'w9-8','{}'),
('w9-8:burn',8,'w9-8','{}'),
('w9-9:sleepy',8,'w9-9','{}'),
('w9-9:weak',8,'w9-9','{}'),
('w9-9:strong',8,'w9-9','{}'),
('w9-9:better',8,'w9-9','{}'),
('w9-10:finger',8,'w9-10','{}'),
('w9-10:foot',8,'w9-10','{}'),
('w9-10:skin',8,'w9-10','{}'),
('w9-10:heart',8,'w9-10','{}'),
('w9-11:insurance',8,'w9-11','{}'),
('w9-11:medical certificate',8,'w9-11','{}'),
('w9-11:checkup',8,'w9-11','{}'),
('w9-11:recover',8,'w9-11','{}'),
('w10-1:kind',9,'w10-1','{}'),
('w10-1:friendly',9,'w10-1','{}'),
('w10-1:honest',9,'w10-1','{}'),
('w10-1:polite',9,'w10-1','{}'),
('w10-2:funny',9,'w10-2','{}'),
('w10-2:smart',9,'w10-2','{}'),
('w10-2:brave',9,'w10-2','{}'),
('w10-2:shy',9,'w10-2','{}'),
('w10-3:lazy',9,'w10-3','{}'),
('w10-3:rude',9,'w10-3','{}'),
('w10-3:selfish',9,'w10-3','{}'),
('w10-3:stubborn',9,'w10-3','{}'),
('w10-4:worried',9,'w10-4','{}'),
('w10-4:nervous',9,'w10-4','{}'),
('w10-4:calm',9,'w10-4','{}'),
('w10-4:relaxed',9,'w10-4','{}'),
('w10-5:lonely',9,'w10-5','{}'),
('w10-5:surprised',9,'w10-5','{}'),
('w10-5:confused',9,'w10-5','{}'),
('w10-5:jealous',9,'w10-5','{}'),
('w10-6:love',9,'w10-6','{}'),
('w10-6:like',9,'w10-6','{}'),
('w10-6:hate',9,'w10-6','{}'),
('w10-6:enjoy',9,'w10-6','{}'),
('w10-7:smile',9,'w10-7','{}'),
('w10-7:laugh',9,'w10-7','{}'),
('w10-7:cry',9,'w10-7','{}'),
('w10-7:shout',9,'w10-7','{}'),
('w10-8:don''t worry',9,'w10-8','{}'),
('w10-8:cheer up',9,'w10-8','{}'),
('w10-8:take care',9,'w10-8','{}'),
('w10-8:good luck',9,'w10-8','{}'),
('w10-9:think',9,'w10-9','{}'),
('w10-9:believe',9,'w10-9','{}'),
('w10-9:feel',9,'w10-9','{}'),
('w10-9:hope',9,'w10-9','{}'),
('w10-10:very',9,'w10-10','{}'),
('w10-10:a little',9,'w10-10','{}'),
('w10-10:so',9,'w10-10','{}'),
('w10-10:too',9,'w10-10','{}'),
('w10-11:boyfriend',9,'w10-11','{}'),
('w10-11:girlfriend',9,'w10-11','{}'),
('w10-11:married',9,'w10-11','{}'),
('w10-11:single',9,'w10-11',array['w6-7:one-way']),
('w11-1:interview',10,'w11-1','{}'),
('w11-1:resume',10,'w11-1','{}'),
('w11-1:experience',10,'w11-1','{}'),
('w11-1:skill',10,'w11-1','{}'),
('w11-2:manager',10,'w11-2','{}'),
('w11-2:employee',10,'w11-2','{}'),
('w11-2:colleague',10,'w11-2','{}'),
('w11-2:company',10,'w11-2','{}'),
('w11-3:task',10,'w11-3',array['s11:job']),
('w11-3:report',10,'w11-3','{}'),
('w11-3:project',10,'w11-3','{}'),
('w11-3:schedule',10,'w11-3','{}'),
('w11-4:agenda',10,'w11-4','{}'),
('w11-4:present',10,'w11-4','{}'),
('w11-4:discuss',10,'w11-4','{}'),
('w11-4:idea',10,'w11-4','{}'),
('w11-5:send',10,'w11-5','{}'),
('w11-5:reply',10,'w11-5','{}'),
('w11-5:attach',10,'w11-5','{}'),
('w11-5:document',10,'w11-5','{}'),
('w11-6:help',10,'w11-6','{}'),
('w11-6:ask',10,'w11-6','{}'),
('w11-6:explain',10,'w11-6','{}'),
('w11-6:understand',10,'w11-6','{}'),
('w11-7:overtime',10,'w11-7','{}'),
('w11-7:day off',10,'w11-7','{}'),
('w11-7:holiday',10,'w11-7','{}'),
('w11-7:shift',10,'w11-7','{}'),
('w11-8:bonus',10,'w11-8','{}'),
('w11-8:raise',10,'w11-8','{}'),
('w11-8:contract',10,'w11-8','{}'),
('w11-8:benefit',10,'w11-8','{}'),
('w11-9:goal',10,'w11-9','{}'),
('w11-9:success',10,'w11-9','{}'),
('w11-9:improve',10,'w11-9','{}'),
('w11-9:promote',10,'w11-9','{}'),
('w11-10:problem',10,'w11-10','{}'),
('w11-10:mistake',10,'w11-10','{}'),
('w11-10:urgent',10,'w11-10','{}'),
('w11-10:solve',10,'w11-10','{}'),
('w11-11:engineer',10,'w11-11','{}'),
('w11-11:driver',10,'w11-11','{}'),
('w11-11:chef',10,'w11-11','{}'),
('w11-11:farmer',10,'w11-11','{}'),
('w12-1:phone',11,'w12-1','{}'),
('w12-1:call',11,'w12-1','{}'),
('w12-1:message',11,'w12-1','{}'),
('w12-1:number',11,'w12-1','{}'),
('w12-2:app',11,'w12-2','{}'),
('w12-2:account',11,'w12-2','{}'),
('w12-2:log in',11,'w12-2','{}'),
('w12-2:download',11,'w12-2','{}'),
('w12-3:internet',11,'w12-3','{}'),
('w12-3:website',11,'w12-3','{}'),
('w12-3:search',11,'w12-3','{}'),
('w12-3:link',11,'w12-3','{}'),
('w12-4:computer',11,'w12-4','{}'),
('w12-4:screen',11,'w12-4','{}'),
('w12-4:keyboard',11,'w12-4','{}'),
('w12-4:file',11,'w12-4','{}'),
('w12-5:click',11,'w12-5','{}'),
('w12-5:save',11,'w12-5','{}'),
('w12-5:delete',11,'w12-5','{}'),
('w12-5:update',11,'w12-5','{}'),
('w12-6:photo',11,'w12-6','{}'),
('w12-6:video',11,'w12-6','{}'),
('w12-6:post',11,'w12-6','{}'),
('w12-6:share',11,'w12-6','{}'),
('w12-7:follow',11,'w12-7','{}'),
('w12-7:comment',11,'w12-7',array['w23-7:opinion']),
('w12-7:profile',11,'w12-7','{}'),
('w12-7:notification',11,'w12-7','{}'),
('w12-8:error',11,'w12-8','{}'),
('w12-8:restart',11,'w12-8','{}'),
('w12-8:signal',11,'w12-8','{}'),
('w12-8:slow',11,'w12-8',array['s8:late']),
('w12-9:headphones',11,'w12-9','{}'),
('w12-9:charger',11,'w12-9','{}'),
('w12-9:camera',11,'w12-9','{}'),
('w12-9:speaker',11,'w12-9','{}'),
('w12-10:private',11,'w12-10','{}'),
('w12-10:scam',11,'w12-10','{}'),
('w12-10:secure',11,'w12-10','{}'),
('w12-10:virus',11,'w12-10','{}'),
('w12-11:video call',11,'w12-11','{}'),
('w12-11:mute',11,'w12-11','{}'),
('w12-11:upload',11,'w12-11','{}'),
('w12-11:screenshot',11,'w12-11','{}'),
('w13-1:pen',12,'w13-1','{}'),
('w13-1:pencil',12,'w13-1','{}'),
('w13-1:notebook',12,'w13-1','{}'),
('w13-1:eraser',12,'w13-1','{}'),
('w13-2:lesson',12,'w13-2','{}'),
('w13-2:board',12,'w13-2','{}'),
('w13-2:page',12,'w13-2','{}'),
('w13-2:repeat',12,'w13-2','{}'),
('w13-3:math',12,'w13-3','{}'),
('w13-3:science',12,'w13-3','{}'),
('w13-3:history',12,'w13-3','{}'),
('w13-3:language',12,'w13-3','{}'),
('w13-4:learn',12,'w13-4','{}'),
('w13-4:practice',12,'w13-4','{}'),
('w13-4:remember',12,'w13-4','{}'),
('w13-4:forget',12,'w13-4','{}'),
('w13-5:test',12,'w13-5','{}'),
('w13-5:pass',12,'w13-5','{}'),
('w13-5:fail',12,'w13-5','{}'),
('w13-5:score',12,'w13-5','{}'),
('w13-6:easy',12,'w13-6','{}'),
('w13-6:difficult',12,'w13-6',array['w22-5:hard']),
('w13-6:correct',12,'w13-6',array['s15:exactly']),
('w13-6:wrong',12,'w13-6','{}'),
('w13-7:university',12,'w13-7','{}'),
('w13-7:degree',12,'w13-7','{}'),
('w13-7:graduate',12,'w13-7','{}'),
('w13-7:scholarship',12,'w13-7','{}'),
('w13-8:word',12,'w13-8','{}'),
('w13-8:sentence',12,'w13-8','{}'),
('w13-8:meaning',12,'w13-8','{}'),
('w13-8:spell',12,'w13-8','{}'),
('w13-9:speak',12,'w13-9','{}'),
('w13-9:listen',12,'w13-9','{}'),
('w13-9:say',12,'w13-9',array['w17-7:tell']),
('w13-9:pronounce',12,'w13-9','{}'),
('w13-10:example',12,'w13-10','{}'),
('w13-10:topic',12,'w13-10','{}'),
('w13-10:group',12,'w13-10','{}'),
('w13-10:research',12,'w13-10','{}'),
('w13-11:try',12,'w13-11','{}'),
('w13-11:give up',12,'w13-11','{}'),
('w13-11:focus',12,'w13-11','{}'),
('w13-11:progress',12,'w13-11','{}'),
('w14-1:Monday',13,'w14-1','{}'),
('w14-1:Tuesday',13,'w14-1','{}'),
('w14-1:Wednesday',13,'w14-1','{}'),
('w14-1:Thursday',13,'w14-1','{}'),
('w14-2:Friday',13,'w14-2','{}'),
('w14-2:Saturday',13,'w14-2','{}'),
('w14-2:Sunday',13,'w14-2','{}'),
('w14-2:weekend',13,'w14-2','{}'),
('w14-3:afternoon',13,'w14-3','{}'),
('w14-3:evening',13,'w14-3','{}'),
('w14-3:noon',13,'w14-3','{}'),
('w14-3:midnight',13,'w14-3','{}'),
('w14-4:minute',13,'w14-4','{}'),
('w14-4:second',13,'w14-4','{}'),
('w14-4:o''clock',13,'w14-4','{}'),
('w14-4:quarter',13,'w14-4','{}'),
('w14-5:always',13,'w14-5','{}'),
('w14-5:usually',13,'w14-5',array['w22-6:normal']),
('w14-5:sometimes',13,'w14-5','{}'),
('w14-5:never',13,'w14-5','{}'),
('w14-6:meet',13,'w14-6','{}'),
('w14-6:plan',13,'w14-6','{}'),
('w14-6:cancel',13,'w14-6','{}'),
('w14-6:postpone',13,'w14-6','{}'),
('w14-7:ago',13,'w14-7','{}'),
('w14-7:later',13,'w14-7','{}'),
('w14-7:soon',13,'w14-7','{}'),
('w14-7:now',13,'w14-7','{}'),
('w14-8:year',13,'w14-8','{}'),
('w14-8:birthday',13,'w14-8','{}'),
('w14-8:season',13,'w14-8','{}'),
('w14-8:century',13,'w14-8','{}'),
('w14-9:January',13,'w14-9','{}'),
('w14-9:February',13,'w14-9','{}'),
('w14-9:March',13,'w14-9','{}'),
('w14-9:April',13,'w14-9','{}'),
('w14-10:May',13,'w14-10','{}'),
('w14-10:June',13,'w14-10','{}'),
('w14-10:July',13,'w14-10','{}'),
('w14-10:August',13,'w14-10','{}'),
('w14-11:September',13,'w14-11','{}'),
('w14-11:October',13,'w14-11','{}'),
('w14-11:November',13,'w14-11','{}'),
('w14-11:December',13,'w14-11','{}'),
('w15-1:elephant',14,'w15-1','{}'),
('w15-1:tiger',14,'w15-1','{}'),
('w15-1:monkey',14,'w15-1','{}'),
('w15-1:horse',14,'w15-1','{}'),
('w15-2:cow',14,'w15-2','{}'),
('w15-2:pig',14,'w15-2','{}'),
('w15-2:bird',14,'w15-2','{}'),
('w15-2:snake',14,'w15-2','{}'),
('w15-3:insect',14,'w15-3','{}'),
('w15-3:mosquito',14,'w15-3','{}'),
('w15-3:ant',14,'w15-3','{}'),
('w15-3:butterfly',14,'w15-3','{}'),
('w15-4:dolphin',14,'w15-4','{}'),
('w15-4:shark',14,'w15-4','{}'),
('w15-4:turtle',14,'w15-4','{}'),
('w15-4:crab',14,'w15-4','{}'),
('w15-5:sky',14,'w15-5','{}'),
('w15-5:moon',14,'w15-5','{}'),
('w15-5:star',14,'w15-5','{}'),
('w15-5:rainbow',14,'w15-5','{}'),
('w15-6:lake',14,'w15-6','{}'),
('w15-6:desert',14,'w15-6','{}'),
('w15-6:waterfall',14,'w15-6','{}'),
('w15-6:cave',14,'w15-6','{}'),
('w15-7:grass',14,'w15-7','{}'),
('w15-7:leaf',14,'w15-7','{}'),
('w15-7:plant',14,'w15-7',array['s13:tree','w23-8:grow']),
('w15-7:seed',14,'w15-7','{}'),
('w15-8:storm',14,'w15-8','{}'),
('w15-8:flood',14,'w15-8','{}'),
('w15-8:thunder',14,'w15-8','{}'),
('w15-8:earthquake',14,'w15-8','{}'),
('w15-9:environment',14,'w15-9','{}'),
('w15-9:pollution',14,'w15-9','{}'),
('w15-9:recycle',14,'w15-9','{}'),
('w15-9:plastic',14,'w15-9','{}'),
('w15-10:warm',14,'w15-10','{}'),
('w15-10:cool',14,'w15-10','{}'),
('w15-10:humid',14,'w15-10','{}'),
('w15-10:temperature',14,'w15-10','{}'),
('w15-11:red',14,'w15-11','{}'),
('w15-11:blue',14,'w15-11','{}'),
('w15-11:green',14,'w15-11','{}'),
('w15-11:yellow',14,'w15-11','{}'),
('w16-1:football',15,'w16-1','{}'),
('w16-1:basketball',15,'w16-1','{}'),
('w16-1:swim',15,'w16-1','{}'),
('w16-1:run',15,'w16-1','{}'),
('w16-2:win',15,'w16-2','{}'),
('w16-2:lose',15,'w16-2','{}'),
('w16-2:match',15,'w16-2','{}'),
('w16-2:player',15,'w16-2','{}'),
('w16-3:gym',15,'w16-3','{}'),
('w16-3:coach',15,'w16-3','{}'),
('w16-3:stretch',15,'w16-3','{}'),
('w16-3:muscle',15,'w16-3','{}'),
('w16-4:guitar',15,'w16-4','{}'),
('w16-4:piano',15,'w16-4','{}'),
('w16-4:song',15,'w16-4',array['s14:music']),
('w16-4:concert',15,'w16-4','{}'),
('w16-5:paint',15,'w16-5','{}'),
('w16-5:picture',15,'w16-5','{}'),
('w16-5:art',15,'w16-5','{}'),
('w16-5:museum',15,'w16-5','{}'),
('w16-6:book',15,'w16-6','{}'),
('w16-6:story',15,'w16-6','{}'),
('w16-6:novel',15,'w16-6','{}'),
('w16-6:magazine',15,'w16-6','{}'),
('w16-7:watch',15,'w16-7','{}'),
('w16-7:series',15,'w16-7','{}'),
('w16-7:actor',15,'w16-7','{}'),
('w16-7:cinema',15,'w16-7','{}'),
('w16-8:play',15,'w16-8','{}'),
('w16-8:level',15,'w16-8','{}'),
('w16-8:rule',15,'w16-8','{}'),
('w16-8:fun',15,'w16-8','{}'),
('w16-9:camping',15,'w16-9','{}'),
('w16-9:hiking',15,'w16-9','{}'),
('w16-9:fishing',15,'w16-9','{}'),
('w16-9:picnic',15,'w16-9','{}'),
('w16-10:hobby',15,'w16-10','{}'),
('w16-10:collect',15,'w16-10','{}'),
('w16-10:bake',15,'w16-10','{}'),
('w16-10:photography',15,'w16-10','{}'),
('w16-11:free time',15,'w16-11','{}'),
('w16-11:relax',15,'w16-11','{}'),
('w16-11:party',15,'w16-11','{}'),
('w16-11:festival',15,'w16-11','{}'),
('w17-1:introduce',16,'w17-1','{}'),
('w17-1:age',16,'w17-1','{}'),
('w17-1:from',16,'w17-1','{}'),
('w17-1:live',16,'w17-1','{}'),
('w17-2:son',16,'w17-2','{}'),
('w17-2:daughter',16,'w17-2','{}'),
('w17-2:husband',16,'w17-2','{}'),
('w17-2:wife',16,'w17-2','{}'),
('w17-3:uncle',16,'w17-3','{}'),
('w17-3:aunt',16,'w17-3','{}'),
('w17-3:cousin',16,'w17-3','{}'),
('w17-3:grandfather',16,'w17-3',array['s7:eye']),
('w17-4:thanks',16,'w17-4','{}'),
('w17-4:you''re welcome',16,'w17-4','{}'),
('w17-4:pardon',16,'w17-4','{}'),
('w17-4:respect',16,'w17-4','{}'),
('w17-5:invite',16,'w17-5','{}'),
('w17-5:join',16,'w17-5','{}'),
('w17-5:together',16,'w17-5','{}'),
('w17-5:hang out',16,'w17-5','{}'),
('w17-6:wedding',16,'w17-6','{}'),
('w17-6:gift',16,'w17-6','{}'),
('w17-6:celebrate',16,'w17-6','{}'),
('w17-6:congratulations',16,'w17-6','{}'),
('w17-7:talk',16,'w17-7','{}'),
('w17-7:tell',16,'w17-7',array['w13-9:say']),
('w17-7:chat',16,'w17-7','{}'),
('w17-7:promise',16,'w17-7','{}'),
('w17-8:lend',16,'w17-8','{}'),
('w17-8:borrow',16,'w17-8','{}'),
('w17-8:support',16,'w17-8','{}'),
('w17-8:trust',16,'w17-8','{}'),
('w17-9:argue',16,'w17-9','{}'),
('w17-9:apologize',16,'w17-9','{}'),
('w17-9:forgive',16,'w17-9','{}'),
('w17-9:fault',16,'w17-9','{}'),
('w17-10:people',16,'w17-10','{}'),
('w17-10:child',16,'w17-10','{}'),
('w17-10:adult',16,'w17-10','{}'),
('w17-10:stranger',16,'w17-10','{}'),
('w17-11:how are you',16,'w17-11','{}'),
('w17-11:fine',16,'w17-11','{}'),
('w17-11:nice to meet you',16,'w17-11','{}'),
('w17-11:long time no see',16,'w17-11','{}'),
('w18-1:bank',17,'w18-1','{}'),
('w18-1:post office',17,'w18-1','{}'),
('w18-1:police station',17,'w18-1','{}'),
('w18-1:temple',17,'w18-1','{}'),
('w18-2:school',17,'w18-2','{}'),
('w18-2:stadium',17,'w18-2','{}'),
('w18-2:zoo',17,'w18-2','{}'),
('w18-2:church',17,'w18-2','{}'),
('w18-3:bakery',17,'w18-3','{}'),
('w18-3:supermarket',17,'w18-3','{}'),
('w18-3:convenience store',17,'w18-3','{}'),
('w18-3:restaurant',17,'w18-3','{}'),
('w18-4:street',17,'w18-4','{}'),
('w18-4:sidewalk',17,'w18-4','{}'),
('w18-4:crosswalk',17,'w18-4','{}'),
('w18-4:traffic light',17,'w18-4','{}'),
('w18-5:lost',17,'w18-5','{}'),
('w18-5:police',17,'w18-5','{}'),
('w18-5:thief',17,'w18-5','{}'),
('w18-5:fire',17,'w18-5',array['w5-9:light']),
('w18-6:sign',17,'w18-6','{}'),
('w18-6:exit',17,'w18-6','{}'),
('w18-6:open',17,'w18-6','{}'),
('w18-6:closed',17,'w18-6','{}'),
('w18-7:no smoking',17,'w18-7','{}'),
('w18-7:push',17,'w18-7','{}'),
('w18-7:pull',17,'w18-7','{}'),
('w18-7:toilet',17,'w18-7','{}'),
('w18-8:city',17,'w18-8','{}'),
('w18-8:village',17,'w18-8','{}'),
('w18-8:country',17,'w18-8','{}'),
('w18-8:capital',17,'w18-8','{}'),
('w18-9:building',17,'w18-9','{}'),
('w18-9:tower',17,'w18-9','{}'),
('w18-9:palace',17,'w18-9','{}'),
('w18-9:factory',17,'w18-9','{}'),
('w18-10:kilometer',17,'w18-10','{}'),
('w18-10:meter',17,'w18-10','{}'),
('w18-10:nearby',17,'w18-10','{}'),
('w18-10:distance',17,'w18-10','{}'),
('w18-11:north',17,'w18-11','{}'),
('w18-11:south',17,'w18-11','{}'),
('w18-11:east',17,'w18-11','{}'),
('w18-11:west',17,'w18-11','{}'),
('w19-1:boil',18,'w19-1','{}'),
('w19-1:fry',18,'w19-1','{}'),
('w19-1:grill',18,'w19-1','{}'),
('w19-1:steam',18,'w19-1','{}'),
('w19-2:chop',18,'w19-2','{}'),
('w19-2:mix',18,'w19-2','{}'),
('w19-2:add',18,'w19-2',array['w21-8:fill']),
('w19-2:stir',18,'w19-2','{}'),
('w19-3:salt',18,'w19-3','{}'),
('w19-3:pepper',18,'w19-3','{}'),
('w19-3:oil',18,'w19-3','{}'),
('w19-3:sauce',18,'w19-3','{}'),
('w19-4:garlic',18,'w19-4','{}'),
('w19-4:onion',18,'w19-4','{}'),
('w19-4:chili',18,'w19-4','{}'),
('w19-4:lime',18,'w19-4','{}'),
('w19-5:carrot',18,'w19-5','{}'),
('w19-5:potato',18,'w19-5','{}'),
('w19-5:tomato',18,'w19-5','{}'),
('w19-5:cabbage',18,'w19-5','{}'),
('w19-6:cheese',18,'w19-6','{}'),
('w19-6:butter',18,'w19-6','{}'),
('w19-6:flour',18,'w19-6','{}'),
('w19-6:cake',18,'w19-6','{}'),
('w19-7:juice',18,'w19-7','{}'),
('w19-7:beer',18,'w19-7','{}'),
('w19-7:wine',18,'w19-7','{}'),
('w19-7:smoothie',18,'w19-7','{}'),
('w19-8:cup',18,'w19-8','{}'),
('w19-8:piece',18,'w19-8','{}'),
('w19-8:kilo',18,'w19-8','{}'),
('w19-8:slice',18,'w19-8','{}'),
('w19-9:fresh',18,'w19-9','{}'),
('w19-9:raw',18,'w19-9','{}'),
('w19-9:cooked',18,'w19-9','{}'),
('w19-9:frozen',18,'w19-9','{}'),
('w19-10:recipe',18,'w19-10','{}'),
('w19-10:ingredient',18,'w19-10','{}'),
('w19-10:step',18,'w19-10','{}'),
('w19-10:serve',18,'w19-10','{}'),
('w19-11:smell',18,'w19-11','{}'),
('w19-11:crispy',18,'w19-11','{}'),
('w19-11:soft',18,'w19-11','{}'),
('w19-11:tasty',18,'w19-11','{}'),
('w20-1:go',19,'w20-1','{}'),
('w20-1:come',19,'w20-1','{}'),
('w20-1:get',19,'w20-1','{}'),
('w20-1:give',19,'w20-1','{}'),
('w20-2:make',19,'w20-2',array['w20-2:do']),
('w20-2:do',19,'w20-2',array['w20-2:make']),
('w20-2:have',19,'w20-2','{}'),
('w20-2:take',19,'w20-2','{}'),
('w20-3:see',19,'w20-3','{}'),
('w20-3:look',19,'w20-3','{}'),
('w20-3:hear',19,'w20-3','{}'),
('w20-3:know',19,'w20-3','{}'),
('w20-4:put',19,'w20-4',array['w21-6:wear']),
('w20-4:bring',19,'w20-4','{}'),
('w20-4:carry',19,'w20-4',array['w20-10:hold']),
('w20-4:keep',19,'w20-4','{}'),
('w20-5:start',19,'w20-5','{}'),
('w20-5:finish',19,'w20-5','{}'),
('w20-5:stop',19,'w20-5','{}'),
('w20-5:continue',19,'w20-5','{}'),
('w20-6:sit',19,'w20-6','{}'),
('w20-6:stand',19,'w20-6','{}'),
('w20-6:lie down',19,'w20-6','{}'),
('w20-6:jump',19,'w20-6','{}'),
('w20-7:find',19,'w20-7','{}'),
('w20-7:look for',19,'w20-7','{}'),
('w20-7:show',19,'w20-7','{}'),
('w20-7:hide',19,'w20-7','{}'),
('w20-8:use',19,'w20-8','{}'),
('w20-8:build',19,'w20-8','{}'),
('w20-8:break',19,'w20-8',array['w5-10:stay']),
('w20-8:move',19,'w20-8','{}'),
('w20-9:sell',19,'w20-9','{}'),
('w20-9:spend',19,'w20-9',array['s13:flower']),
('w20-9:earn',19,'w20-9','{}'),
('w20-9:owe',19,'w20-9','{}'),
('w20-10:catch',19,'w20-10','{}'),
('w20-10:throw',19,'w20-10','{}'),
('w20-10:hold',19,'w20-10',array['w20-4:carry']),
('w20-10:drop',19,'w20-10','{}'),
('w20-11:happen',19,'w20-11','{}'),
('w20-11:become',19,'w20-11','{}'),
('w20-11:seem',19,'w20-11','{}'),
('w20-11:let',19,'w20-11','{}'),
('w21-1:allow',20,'w21-1','{}'),
('w21-1:accept',20,'w21-1','{}'),
('w21-1:refuse',20,'w21-1','{}'),
('w21-1:prefer',20,'w21-1','{}'),
('w21-2:mean',20,'w21-2','{}'),
('w21-2:guess',20,'w21-2','{}'),
('w21-2:imagine',20,'w21-2','{}'),
('w21-2:realize',20,'w21-2','{}'),
('w21-3:suggest',20,'w21-3','{}'),
('w21-3:describe',20,'w21-3','{}'),
('w21-3:remind',20,'w21-3','{}'),
('w21-3:warn',20,'w21-3','{}'),
('w21-4:offer',20,'w21-4','{}'),
('w21-4:receive',20,'w21-4','{}'),
('w21-4:thank',20,'w21-4','{}'),
('w21-4:deliver',20,'w21-4','{}'),
('w21-5:protect',20,'w21-5','{}'),
('w21-5:prepare',20,'w21-5','{}'),
('w21-5:repair',20,'w21-5','{}'),
('w21-5:check',20,'w21-5',array['s2:bill']),
('w21-6:touch',20,'w21-6','{}'),
('w21-6:wear',20,'w21-6',array['w20-4:put']),
('w21-6:shake',20,'w21-6','{}'),
('w21-6:knock',20,'w21-6','{}'),
('w21-7:hurry',20,'w21-7','{}'),
('w21-7:reach',20,'w21-7','{}'),
('w21-7:cross',20,'w21-7','{}'),
('w21-7:fall',20,'w21-7','{}'),
('w21-8:fill',20,'w21-8',array['w19-2:add']),
('w21-8:pour',20,'w21-8','{}'),
('w21-8:fold',20,'w21-8','{}'),
('w21-8:hang',20,'w21-8','{}'),
('w21-9:worry',20,'w21-9','{}'),
('w21-9:wish',20,'w21-9','{}'),
('w21-9:wonder',20,'w21-9','{}'),
('w21-9:mind',20,'w21-9','{}'),
('w21-10:teach',20,'w21-10','{}'),
('w21-10:compare',20,'w21-10','{}'),
('w21-10:count',20,'w21-10','{}'),
('w21-10:notice',20,'w21-10','{}'),
('w21-11:own',20,'w21-11','{}'),
('w21-11:steal',20,'w21-11','{}'),
('w21-11:pick',20,'w21-11',array['w7-11:choose']),
('w21-11:reserve',20,'w21-11','{}'),
('w22-1:tall',21,'w22-1','{}'),
('w22-1:short',21,'w22-1','{}'),
('w22-1:long',21,'w22-1','{}'),
('w22-1:wide',21,'w22-1','{}'),
('w22-2:thin',21,'w22-2','{}'),
('w22-2:fat',21,'w22-2','{}'),
('w22-2:huge',21,'w22-2','{}'),
('w22-2:tiny',21,'w22-2','{}'),
('w22-3:beautiful',21,'w22-3','{}'),
('w22-3:handsome',21,'w22-3','{}'),
('w22-3:cute',21,'w22-3','{}'),
('w22-3:ugly',21,'w22-3','{}'),
('w22-4:good',21,'w22-4','{}'),
('w22-4:bad',21,'w22-4','{}'),
('w22-4:great',21,'w22-4','{}'),
('w22-4:terrible',21,'w22-4','{}'),
('w22-5:simple',21,'w22-5','{}'),
('w22-5:hard',21,'w22-5',array['w13-6:difficult']),
('w22-5:possible',21,'w22-5','{}'),
('w22-5:impossible',21,'w22-5','{}'),
('w22-6:important',21,'w22-6','{}'),
('w22-6:useful',21,'w22-6','{}'),
('w22-6:special',21,'w22-6',array['w5-10:extra']),
('w22-6:normal',21,'w22-6',array['w14-5:usually']),
('w22-7:fast',21,'w22-7','{}'),
('w22-7:quick',21,'w22-7','{}'),
('w22-7:sudden',21,'w22-7','{}'),
('w22-7:on time',21,'w22-7','{}'),
('w22-8:crowded',21,'w22-8','{}'),
('w22-8:empty',21,'w22-8','{}'),
('w22-8:peaceful',21,'w22-8','{}'),
('w22-8:modern',21,'w22-8','{}'),
('w22-9:rich',21,'w22-9','{}'),
('w22-9:poor',21,'w22-9','{}'),
('w22-9:valuable',21,'w22-9','{}'),
('w22-9:reasonable',21,'w22-9','{}'),
('w22-10:wet',21,'w22-10','{}'),
('w22-10:dry',21,'w22-10','{}'),
('w22-10:dark',21,'w22-10','{}'),
('w22-10:bright',21,'w22-10','{}'),
('w22-11:true',21,'w22-11','{}'),
('w22-11:false',21,'w22-11','{}'),
('w22-11:real',21,'w22-11','{}'),
('w22-11:fake',21,'w22-11','{}'),
('w23-1:news',22,'w23-1','{}'),
('w23-1:newspaper',22,'w23-1','{}'),
('w23-1:event',22,'w23-1','{}'),
('w23-1:announce',22,'w23-1','{}'),
('w23-2:government',22,'w23-2','{}'),
('w23-2:election',22,'w23-2','{}'),
('w23-2:vote',22,'w23-2','{}'),
('w23-2:law',22,'w23-2','{}'),
('w23-3:economy',22,'w23-3','{}'),
('w23-3:increase',22,'w23-3','{}'),
('w23-3:decrease',22,'w23-3','{}'),
('w23-3:business',22,'w23-3','{}'),
('w23-4:society',22,'w23-4','{}'),
('w23-4:culture',22,'w23-4','{}'),
('w23-4:tradition',22,'w23-4','{}'),
('w23-4:religion',22,'w23-4','{}'),
('w23-5:crime',22,'w23-5','{}'),
('w23-5:danger',22,'w23-5','{}'),
('w23-5:poverty',22,'w23-5','{}'),
('w23-5:disease',22,'w23-5','{}'),
('w23-6:world',22,'w23-6','{}'),
('w23-6:international',22,'w23-6','{}'),
('w23-6:foreign',22,'w23-6','{}'),
('w23-6:population',22,'w23-6','{}'),
('w23-7:opinion',22,'w23-7',array['w12-7:comment']),
('w23-7:fact',22,'w23-7','{}'),
('w23-7:reason',22,'w23-7','{}'),
('w23-7:result',22,'w23-7','{}'),
('w23-8:future',22,'w23-8','{}'),
('w23-8:past',22,'w23-8','{}'),
('w23-8:develop',22,'w23-8','{}'),
('w23-8:grow',22,'w23-8',array['w15-7:plant']),
('w23-9:volunteer',22,'w23-9','{}'),
('w23-9:donate',22,'w23-9','{}'),
('w23-9:charity',22,'w23-9','{}'),
('w23-9:community',22,'w23-9','{}'),
('w23-10:media',22,'w23-10','{}'),
('w23-10:article',22,'w23-10','{}'),
('w23-10:headline',22,'w23-10','{}'),
('w23-10:popular',22,'w23-10','{}'),
('w23-11:freedom',22,'w23-11','{}'),
('w23-11:equal',22,'w23-11','{}'),
('w23-11:citizen',22,'w23-11','{}'),
('w23-11:public',22,'w23-11','{}'),
('w24-1:bank account',23,'w24-1','{}'),
('w24-1:deposit',23,'w24-1','{}'),
('w24-1:withdraw',23,'w24-1','{}'),
('w24-1:transfer',23,'w24-1','{}'),
('w24-2:ATM',23,'w24-2','{}'),
('w24-2:balance',23,'w24-2','{}'),
('w24-2:fee',23,'w24-2','{}'),
('w24-2:PIN',23,'w24-2','{}'),
('w24-3:loan',23,'w24-3','{}'),
('w24-3:debt',23,'w24-3','{}'),
('w24-3:interest',23,'w24-3','{}'),
('w24-3:credit card',23,'w24-3','{}'),
('w24-4:budget',23,'w24-4','{}'),
('w24-4:expense',23,'w24-4',array['w7-2:cost']),
('w24-4:income',23,'w24-4','{}'),
('w24-4:tax',23,'w24-4','{}'),
('w24-5:currency',23,'w24-5','{}'),
('w24-5:exchange rate',23,'w24-5','{}'),
('w24-5:dollar',23,'w24-5','{}'),
('w24-5:baht',23,'w24-5','{}'),
('w24-6:invest',23,'w24-6','{}'),
('w24-6:profit',23,'w24-6','{}'),
('w24-6:loss',23,'w24-6','{}'),
('w24-6:risk',23,'w24-6','{}'),
('w24-7:wallet',23,'w24-7','{}'),
('w24-7:invoice',23,'w24-7','{}'),
('w24-7:QR code',23,'w24-7','{}'),
('w24-7:scan',23,'w24-7','{}'),
('w24-8:afford',23,'w24-8','{}'),
('w24-8:waste',23,'w24-8','{}'),
('w24-8:worth',23,'w24-8','{}'),
('w24-8:bargain',23,'w24-8','{}'),
('w24-9:savings',23,'w24-9','{}'),
('w24-9:owner',23,'w24-9','{}'),
('w24-9:payment',23,'w24-9','{}'),
('w24-9:late fee',23,'w24-9','{}'),
('w24-10:form',23,'w24-10','{}'),
('w24-10:signature',23,'w24-10','{}'),
('w24-10:ID card',23,'w24-10','{}'),
('w24-10:copy',23,'w24-10','{}'),
('w24-11:fraud',23,'w24-11','{}'),
('w24-11:block',23,'w24-11','{}'),
('w24-11:OTP',23,'w24-11','{}'),
('w24-11:confirm',23,'w24-11','{}'),
('w25-1:visa',24,'w25-1','{}'),
('w25-1:immigration',24,'w25-1','{}'),
('w25-1:embassy',24,'w25-1','{}'),
('w25-1:nationality',24,'w25-1','{}'),
('w25-2:address',24,'w25-2','{}'),
('w25-2:date of birth',24,'w25-2','{}'),
('w25-2:surname',24,'w25-2','{}'),
('w25-2:first name',24,'w25-2','{}'),
('w25-3:apply',24,'w25-3','{}'),
('w25-3:application',24,'w25-3','{}'),
('w25-3:submit',24,'w25-3','{}'),
('w25-3:approve',24,'w25-3','{}'),
('w25-4:queue',24,'w25-4','{}'),
('w25-4:counter',24,'w25-4','{}'),
('w25-4:officer',24,'w25-4','{}'),
('w25-4:office hours',24,'w25-4','{}'),
('w25-5:valid',24,'w25-5','{}'),
('w25-5:expire',24,'w25-5','{}'),
('w25-5:renew',24,'w25-5','{}'),
('w25-5:extend',24,'w25-5','{}'),
('w25-6:require',24,'w25-6','{}'),
('w25-6:permission',24,'w25-6','{}'),
('w25-6:penalty',24,'w25-6','{}'),
('w25-6:official',24,'w25-6','{}'),
('w25-7:information',24,'w25-7','{}'),
('w25-7:contact',24,'w25-7','{}'),
('w25-7:detail',24,'w25-7','{}'),
('w25-7:instructions',24,'w25-7','{}'),
('w25-8:complain',24,'w25-8','{}'),
('w25-8:complaint',24,'w25-8','{}'),
('w25-8:responsible',24,'w25-8','{}'),
('w25-8:solution',24,'w25-8','{}'),
('w25-9:letter',24,'w25-9','{}'),
('w25-9:stamp',24,'w25-9','{}'),
('w25-9:envelope',24,'w25-9','{}'),
('w25-9:parcel',24,'w25-9','{}'),
('w25-10:hold on',24,'w25-10','{}'),
('w25-10:speak to',24,'w25-10','{}'),
('w25-10:extension',24,'w25-10','{}'),
('w25-10:call back',24,'w25-10','{}'),
('w25-11:due date',24,'w25-11','{}'),
('w25-11:proof',24,'w25-11','{}'),
('w25-11:certificate',24,'w25-11','{}'),
('w25-11:photocopy',24,'w25-11','{}'),
('w26-1:by the way',25,'w26-1','{}'),
('w26-1:anyway',25,'w26-1','{}'),
('w26-1:actually',25,'w26-1','{}'),
('w26-1:sure',25,'w26-1','{}'),
('w26-2:what''s up',25,'w26-2','{}'),
('w26-2:not bad',25,'w26-2','{}'),
('w26-2:so-so',25,'w26-2','{}'),
('w26-2:how''s it going',25,'w26-2','{}'),
('w26-3:never mind',25,'w26-3','{}'),
('w26-3:it''s up to you',25,'w26-3','{}'),
('w26-3:it doesn''t matter',25,'w26-3','{}'),
('w26-3:whatever',25,'w26-3','{}'),
('w26-4:I''m not sure',25,'w26-4','{}'),
('w26-4:I see',25,'w26-4','{}'),
('w26-4:got it',25,'w26-4','{}'),
('w26-4:I have no idea',25,'w26-4','{}'),
('w26-5:hang on',25,'w26-5','{}'),
('w26-5:come on',25,'w26-5','{}'),
('w26-5:watch out',25,'w26-5','{}'),
('w26-5:calm down',25,'w26-5','{}'),
('w26-6:no way',25,'w26-6','{}'),
('w26-6:for real',25,'w26-6','{}'),
('w26-6:I mean it',25,'w26-6','{}'),
('w26-6:just kidding',25,'w26-6','{}'),
('w26-7:my bad',25,'w26-7','{}'),
('w26-7:no worries',25,'w26-7','{}'),
('w26-7:my pleasure',25,'w26-7','{}'),
('w26-7:after you',25,'w26-7','{}'),
('w26-8:let me know',25,'w26-8','{}'),
('w26-8:keep in touch',25,'w26-8','{}'),
('w26-8:catch up',25,'w26-8','{}'),
('w26-8:take your time',25,'w26-8','{}'),
('w26-9:sounds good',25,'w26-9','{}'),
('w26-9:good idea',25,'w26-9','{}'),
('w26-9:why not',25,'w26-9','{}'),
('w26-9:let''s',25,'w26-9','{}'),
('w26-10:I''m sorry to hear that',25,'w26-10','{}'),
('w26-10:that''s too bad',25,'w26-10','{}'),
('w26-10:bless you',25,'w26-10','{}'),
('w26-10:cheers',25,'w26-10','{}'),
('w26-11:how about',25,'w26-11','{}'),
('w26-11:what about you',25,'w26-11','{}'),
('w26-11:is it OK if',25,'w26-11','{}'),
('w26-11:could you',25,'w26-11','{}'),
('w27-1:piece of cake',26,'w27-1','{}'),
('w27-1:break a leg',26,'w27-1','{}'),
('w27-1:under the weather',26,'w27-1','{}'),
('w27-1:on my way',26,'w27-1','{}'),
('w27-2:call it a day',26,'w27-2','{}'),
('w27-2:hit the road',26,'w27-2',array['w6-8:leave']),
('w27-2:get it',26,'w27-2','{}'),
('w27-2:figure out',26,'w27-2','{}'),
('w27-3:once in a while',26,'w27-3','{}'),
('w27-3:as soon as possible',26,'w27-3','{}'),
('w27-3:at the moment',26,'w27-3','{}'),
('w27-3:in a hurry',26,'w27-3','{}'),
('w27-4:make sense',26,'w27-4','{}'),
('w27-4:make up your mind',26,'w27-4','{}'),
('w27-4:change your mind',26,'w27-4','{}'),
('w27-4:keep going',26,'w27-4','{}'),
('w27-5:well done',26,'w27-5','{}'),
('w27-5:you made it',26,'w27-5','{}'),
('w27-5:see you around',26,'w27-5','{}'),
('w27-5:never stop learning',26,'w27-5','{}')
on conflict (id) do update set tier = excluded.tier, stage = excluded.stage, bad = excluded.bad;
