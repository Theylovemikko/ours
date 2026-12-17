-- OURS v1 schema. Every row belongs to a couple; only its two members can touch it.

create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  city text not null default '' check (char_length(city) <= 80),
  lat double precision,
  lon double precision,
  tz text,
  created_at timestamptz not null default now()
);

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users on delete set null,
  started_on date,
  photo_path text,
  invite_code text not null unique
);

create table public.couple_members (
  couple_id uuid not null references public.couples on delete cascade,
  user_id uuid not null unique references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);

create table public.moods (
  couple_id uuid not null references public.couples on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  mood text not null check (mood in ('calm','miss','happy','tired','love','sad')),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table public.nudges (
  id bigint generated always as identity primary key,
  couple_id uuid not null references public.couples on delete cascade,
  from_user uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('miss','hug','think')),
  created_at timestamptz not null default now()
);
create index nudges_couple_created on public.nudges (couple_id, created_at desc);

create table public.daily_answers (
  couple_id uuid not null references public.couples on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  day_index int not null check (day_index >= 0),
  answer text not null check (char_length(answer) between 1 and 1000),
  created_at timestamptz not null default now(),
  primary key (user_id, day_index)
);

create table public.game_answers (
  couple_id uuid not null references public.couples on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  game text not null check (game in ('knows','who','choice')),
  question_id int not null,
  answer text not null check (char_length(answer) between 1 and 300),
  created_at timestamptz not null default now(),
  primary key (user_id, game, question_id)
);

create table public.moments (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  author uuid not null references auth.users on delete cascade,
  path text not null,
  caption text not null default '' check (char_length(caption) <= 300),
  taken_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index moments_couple_taken on public.moments (couple_id, taken_on desc);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples on delete cascade,
  created_by uuid references auth.users on delete set null,
  title text not null check (char_length(title) between 1 and 80),
  kind text not null check (kind in ('meeting','anniversary','birthday','date','other')),
  starts_at timestamptz not null,
  place text not null default '' check (char_length(place) <= 80),
  remind boolean not null default true,
  created_at timestamptz not null default now()
);
create index events_couple_starts on public.events (couple_id, starts_at);

create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ---------- helpers ----------
create or replace function public.my_couple_id()
returns uuid language sql stable security definer set search_path = public as $$
  select couple_id from public.couple_members where user_id = auth.uid()
$$;

create or replace function public.i_answered_daily(p_day int)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.daily_answers where user_id = auth.uid() and day_index = p_day)
$$;

create or replace function public.i_answered_game(p_game text, p_q int)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.game_answers
                 where user_id = auth.uid() and game = p_game and question_id = p_q)
$$;

-- new user -> empty profile
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.moods enable row level security;
alter table public.nudges enable row level security;
alter table public.daily_answers enable row level security;
alter table public.game_answers enable row level security;
alter table public.moments enable row level security;
alter table public.events enable row level security;
alter table public.push_subscriptions enable row level security;

create policy profiles_read on public.profiles for select to authenticated using (
  id = auth.uid()
  or id in (select user_id from public.couple_members where couple_id = public.my_couple_id())
);
create policy profiles_write on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy couples_read on public.couples for select to authenticated using (id = public.my_couple_id());
create policy couples_update on public.couples for update to authenticated
  using (id = public.my_couple_id()) with check (id = public.my_couple_id());

create policy members_read on public.couple_members for select to authenticated
  using (couple_id = public.my_couple_id());

create policy moods_read on public.moods for select to authenticated using (couple_id = public.my_couple_id());
create policy moods_insert on public.moods for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple_id());
create policy moods_update on public.moods for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and couple_id = public.my_couple_id());

create policy nudges_read on public.nudges for select to authenticated using (couple_id = public.my_couple_id());
create policy nudges_insert on public.nudges for insert to authenticated
  with check (from_user = auth.uid() and couple_id = public.my_couple_id());

create policy daily_read on public.daily_answers for select to authenticated using (
  user_id = auth.uid()
  or (couple_id = public.my_couple_id() and public.i_answered_daily(day_index))
);
create policy daily_insert on public.daily_answers for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple_id());

create policy game_read on public.game_answers for select to authenticated using (
  user_id = auth.uid()
  or (couple_id = public.my_couple_id() and public.i_answered_game(game, question_id))
);
create policy game_insert on public.game_answers for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple_id());

create policy moments_read on public.moments for select to authenticated using (couple_id = public.my_couple_id());
create policy moments_insert on public.moments for insert to authenticated
  with check (author = auth.uid() and couple_id = public.my_couple_id());
create policy moments_update on public.moments for update to authenticated
  using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy moments_delete on public.moments for delete to authenticated
  using (author = auth.uid());

create policy events_all on public.events for all to authenticated
  using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());

create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- RPCs ----------
create or replace function public.gen_invite_code()
returns text language plpgsql volatile set search_path = public as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.couples where invite_code = code);
  end loop;
  return code;
end $$;

create or replace function public.create_couple(p_started_on date)
returns public.couples language plpgsql security definer set search_path = public as $$
declare c public.couples;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.couple_members where user_id = auth.uid()) then
    raise exception 'already_in_couple';
  end if;
  insert into public.couples (created_by, started_on, invite_code)
    values (auth.uid(), p_started_on, public.gen_invite_code()) returning * into c;
  insert into public.couple_members (couple_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

create or replace function public.join_couple(p_code text)
returns public.couples language plpgsql security definer set search_path = public as $$
declare c public.couples; n int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.couple_members where user_id = auth.uid()) then
    raise exception 'already_in_couple';
  end if;
  select * into c from public.couples where invite_code = upper(trim(p_code)) for update;
  if not found then raise exception 'invalid_code'; end if;
  select count(*) into n from public.couple_members where couple_id = c.id;
  if n >= 2 then raise exception 'couple_full'; end if;
  insert into public.couple_members (couple_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

-- deletes the couple and, by cascade, everything it owns (photos are removed by the app first)
create or replace function public.leave_couple()
returns void language plpgsql security definer set search_path = public as $$
declare cid uuid := public.my_couple_id();
begin
  if cid is null then return; end if;
  delete from public.couples where id = cid;
end $$;

-- whether the partner answered, without revealing the answer
create or replace function public.partner_answered_daily(p_day int)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.daily_answers
                 where couple_id = public.my_couple_id() and user_id <> auth.uid() and day_index = p_day)
$$;

create or replace function public.partner_game_progress()
returns table (game text, answered int) language sql stable security definer set search_path = public as $$
  select game, count(*)::int from public.game_answers
  where couple_id = public.my_couple_id() and user_id <> auth.uid()
  group by game
$$;

revoke execute on all functions in schema public from anon, public;
grant execute on function public.my_couple_id(), public.i_answered_daily(int), public.i_answered_game(text,int),
  public.create_couple(date), public.join_couple(text), public.leave_couple(),
  public.partner_answered_daily(int), public.partner_game_progress() to authenticated;

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('moments', 'moments', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy moments_files_read on storage.objects for select to authenticated
  using (bucket_id = 'moments' and (storage.foldername(name))[1] = public.my_couple_id()::text);
create policy moments_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'moments' and (storage.foldername(name))[1] = public.my_couple_id()::text);
create policy moments_files_update on storage.objects for update to authenticated
  using (bucket_id = 'moments' and (storage.foldername(name))[1] = public.my_couple_id()::text);
create policy moments_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'moments' and (storage.foldername(name))[1] = public.my_couple_id()::text);

-- live updates for touches and moods
alter publication supabase_realtime add table public.nudges, public.moods;
