
-- 0002
revoke execute on function public.handle_new_user() from authenticated, anon, public;
revoke execute on function public.gen_invite_code() from authenticated, anon, public;
