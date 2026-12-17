-- Nickname-only sign-in (owner's choice: no password, no email).
-- Each nickname maps to one auth user with a synthetic address and a password derived from the nickname,
-- so whoever knows a nickname can open that account. This is intentional for OURS v1.

create or replace function public.ensure_nick_user(p_nick text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare
  nick text := lower(trim(p_nick));
  mail text;
  uid uuid;
begin
  if nick !~ '^[a-z0-9_.]{3,20}$' then
    raise exception 'bad_nick';
  end if;
  mail := nick || '@users.ours.app';
  select id into uid from auth.users where email = mail;
  if uid is null then
    uid := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail,
      crypt('ours-nick:' || nick, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', json_build_object('nick', nick)::jsonb, now(), now(),
      '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
    values (gen_random_uuid(), uid, uid::text, json_build_object('sub', uid::text, 'email', mail)::jsonb, 'email', now(), now(), now());
    update public.profiles set name = nick where id = uid and name = '';
  end if;
  return mail;
end $$;

revoke execute on function public.ensure_nick_user(text) from public;
grant execute on function public.ensure_nick_user(text) to anon, authenticated;
