-- 0016_followups: what the review r3 found (D109). Applied with `supabase migration up`.
--
-- 1 the AI cap counts requests: every accepted reserve_ai_call is one request, kept for 24 hours
--   in ai_reservations (now the request log). Nothing is released; ai_calls stays the cost log
--   and is no longer counted (one chat message writes up to 6 rows, a cache hit none).
-- 3 a user's own blocked list keeps the names when both blocked each other.

-- 1 ----------------------------------------------------------------------------------------

drop function public.release_ai_reservation(uuid, text);

create or replace function public.reserve_ai_call(p_user_id uuid, p_route text, p_cap integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || p_route, 0));
  delete from public.ai_reservations
  where user_id = p_user_id and created_at < now() - interval '1 day';
  if (
    select count(*) from public.ai_reservations r
    where r.user_id = p_user_id and r.route = p_route
  ) >= p_cap then
    return false;
  end if;
  insert into public.ai_reservations (user_id, route) values (p_user_id, p_route);
  return true;
end;
$$;

-- 3 --------------------------------------------------------------------------------------------
-- group_profile hides a person who blocked the caller (board 97), which also hid the name of a
-- person the caller blocked when that person had blocked the caller back. The caller's own
-- blocked list (board 98) reads the name from its own function, for the caller's blocks only.

create function public.blocked_profile(p_user uuid)
returns table (display_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name
  from public.profiles p
  where p.id = p_user
    and exists (
      select 1 from public.blocks b
      where b.blocker_id = (select auth.uid()) and b.blocked_id = p.id
    )
$$;

revoke execute on function public.blocked_profile from public, anon;
grant execute on function public.blocked_profile to authenticated;

create or replace view public.blocked_users with (security_invoker = true) as
select b.blocked_id as user_id, a.display_name, b.created_at
from public.blocks b
left join lateral public.blocked_profile(b.blocked_id) a on true;
