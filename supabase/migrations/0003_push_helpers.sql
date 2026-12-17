-- Partner push targets (sending still needs the server's VAPID private key).
create or replace function public.partner_push_targets()
returns table (endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = public as $$
  select s.endpoint, s.p256dh, s.auth from public.push_subscriptions s
  join public.couple_members m on m.user_id = s.user_id
  where m.couple_id = public.my_couple_id() and s.user_id <> auth.uid()
$$;

create or replace function public.drop_couple_push(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions s
  using public.couple_members m
  where s.endpoint = p_endpoint and m.user_id = s.user_id and m.couple_id = public.my_couple_id()
$$;

grant execute on function public.partner_push_targets(), public.drop_couple_push(text) to authenticated;

-- Secrets readable only through definer functions.
create table public.app_secrets (key text primary key, value text not null);
alter table public.app_secrets enable row level security;

-- Daily reminder list for the cron job: events in the next 12–36 h with remind on, and anniversaries tomorrow.
create or replace function public.due_reminders(p_secret text)
returns table (endpoint text, p256dh text, auth text, title text, starts_at timestamptz, kind text)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_secret is null or p_secret <> (select value from public.app_secrets where key = 'cron') then
    raise exception 'forbidden';
  end if;
  return query
    select s.endpoint, s.p256dh, s.auth, e.title, e.starts_at, e.kind
    from public.events e
    join public.couple_members m on m.couple_id = e.couple_id
    join public.push_subscriptions s on s.user_id = m.user_id
    where e.remind and e.starts_at >= now() + interval '12 hours' and e.starts_at < now() + interval '36 hours'
    union all
    select s.endpoint, s.p256dh, s.auth, 'Річниця'::text, (current_date + 1)::timestamptz, 'anniversary'::text
    from public.couples c
    join public.couple_members m on m.couple_id = c.id
    join public.push_subscriptions s on s.user_id = m.user_id
    where c.started_on is not null
      and extract(month from c.started_on) = extract(month from current_date + 1)
      and extract(day from c.started_on) = extract(day from current_date + 1)
      and c.started_on < current_date;
end $$;

create or replace function public.drop_push_by_secret(p_secret text, p_endpoint text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_secret is null or p_secret <> (select value from public.app_secrets where key = 'cron') then
    raise exception 'forbidden';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint;
end $$;

revoke execute on function public.due_reminders(text), public.drop_push_by_secret(text, text) from public;
grant execute on function public.due_reminders(text), public.drop_push_by_secret(text, text) to anon, authenticated;
-- the cron secret value is inserted separately, never committed:
-- insert into public.app_secrets (key, value) values ('cron', '<CRON_SECRET>');
