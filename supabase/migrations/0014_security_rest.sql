-- 0014_security_rest: the rest of the security review r2 that needs no account (D105).
-- 1 meals.photo_path only in the user's own folder.
-- 2 weigh_ins: written directly only by insert (health import) and delete; never updated; no date
--   more than one day after the server's date (the weigh-in function refuses the same).
-- 3 take_rate_slot: the rolling 24-hour limit of export, support and barcode.

-- 1 --------------------------------------------------------------------------------------------

alter table public.meals
  add constraint meals_photo_path_own_folder
  check (photo_path is null or photo_path like user_id::text || '/%');

-- 2 --------------------------------------------------------------------------------------------
-- The restrictive delete policy of 0005 ("the first stays") stays.

drop policy "weigh_ins: own rows" on public.weigh_ins;
create policy "weigh_ins: read own" on public.weigh_ins
  for select to authenticated using (user_id = (select auth.uid()));
create policy "weigh_ins: insert own" on public.weigh_ins
  for insert to authenticated
  with check (user_id = (select auth.uid()) and local_date <= current_date + 1);
create policy "weigh_ins: delete own" on public.weigh_ins
  for delete to authenticated using (user_id = (select auth.uid()));
revoke update on public.weigh_ins from authenticated;

-- 3 --------------------------------------------------------------------------------------------
-- As reserve_ai_call, for actions that write no ai_calls row: takes the slot before the work (one
-- caller at a time per user and action), counts the last 24 hours, refuses at the cap.

create table public.rate_slots (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  action text not null
);

create index rate_slots_user on public.rate_slots (user_id, action, created_at);

alter table public.rate_slots enable row level security; -- no policy: server only

create function public.take_rate_slot(p_user_id uuid, p_action text, p_cap integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || p_action, 0));
  delete from public.rate_slots
  where user_id = p_user_id and created_at < now() - interval '1 day';
  if (
    select count(*) from public.rate_slots r
    where r.user_id = p_user_id and r.action = p_action
  ) >= p_cap then
    return false;
  end if;
  insert into public.rate_slots (user_id, action) values (p_user_id, p_action);
  return true;
end;
$$;

revoke execute on function public.take_rate_slot from public, anon, authenticated;
grant execute on function public.take_rate_slot to service_role;
