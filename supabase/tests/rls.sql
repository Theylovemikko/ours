-- Runs as one block and always rolls back. Success = error message 'RLS_OK'.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); x uuid := gen_random_uuid();
  c public.couples; n int; err text;
begin
  insert into auth.users (id, email, aud, role) values
    (a, 'a@test.local', 'authenticated', 'authenticated'),
    (b, 'b@test.local', 'authenticated', 'authenticated'),
    (x, 'x@test.local', 'authenticated', 'authenticated');

  -- A creates the couple
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  c := public.create_couple('2024-08-24');
  begin perform public.create_couple('2024-08-24'); raise exception 'expected already_in_couple';
  exception when others then err := sqlerrm; if err <> 'already_in_couple' then raise; end if; end;
  insert into public.daily_answers (couple_id, user_id, day_index, answer) values (c.id, a, 0, 'A answer');
  insert into public.nudges (couple_id, from_user, kind) values (c.id, a, 'hug');
  execute 'reset role';

  -- B joins with lowercase code and spaces
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.join_couple('nope00'); raise exception 'expected invalid_code';
  exception when others then err := sqlerrm; if err <> 'invalid_code' then raise; end if; end;
  perform public.join_couple('  ' || lower(c.invite_code) || ' ');
  select count(*) into n from public.daily_answers where day_index = 0;
  if n <> 0 then raise exception 'B saw A''s answer before answering'; end if;
  if not public.partner_answered_daily(0) then raise exception 'partner_answered_daily should be true'; end if;
  insert into public.daily_answers (couple_id, user_id, day_index, answer) values (c.id, b, 0, 'B answer');
  select count(*) into n from public.daily_answers where day_index = 0;
  if n <> 2 then raise exception 'B should see both answers after answering, saw %', n; end if;
  select count(*) into n from public.nudges;
  if n <> 1 then raise exception 'B should see the hug'; end if;
  select count(*) into n from public.profiles;
  if n <> 2 then raise exception 'B should see 2 profiles, saw %', n; end if;
  execute 'reset role';

  -- X: outsider
  perform set_config('request.jwt.claims', json_build_object('sub', x, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin perform public.join_couple(c.invite_code); raise exception 'expected couple_full';
  exception when others then err := sqlerrm; if err <> 'couple_full' then raise; end if; end;
  select (select count(*) from public.couples) + (select count(*) from public.couple_members)
       + (select count(*) from public.daily_answers) + (select count(*) from public.nudges)
       + (select count(*) from public.profiles where id <> x) into n;
  if n <> 0 then raise exception 'outsider saw % rows', n; end if;
  begin
    insert into public.nudges (couple_id, from_user, kind) values (c.id, x, 'hug');
    raise exception 'outsider insert should fail';
  exception when insufficient_privilege then null; end;
  execute 'reset role';

  raise exception 'RLS_OK';
end $$;
