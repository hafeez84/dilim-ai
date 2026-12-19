-- 0013_security: the holes of the security review r2 (D101). Applied with `supabase migration up`.
--
-- 1 pre-registration takeover: the app signs in by e-mail code only, but the password sign-up
--   endpoint stayed open (a user made with a password is confirmed at once, and the password
--   survives into the account of the person who later signs in with the code). Auth's hooks
--   cannot tell a password sign-up from a code sign-in, so a trigger on auth.users refuses a new
--   user that comes with a password (a code sign-in creates the user without one).
-- 2 plates: only files directly in the user's folder, of type image/jpeg, up to 6 MiB.
-- 3 group_profile: a blocker is not visible to the person they blocked.
-- 5 the daily cap of AI calls: reserve_ai_call.
-- 7 exercise_logs.kcal is bounded by the minutes.

-- 1 ----------------------------------------------------------------------------------------
-- (the auth side is in config.toml: see the notes at the end of this file)

-- 2 and 8 --------------------------------------------------------------------------------------

drop policy "plates: own folder" on storage.objects;
create policy "plates: own folder" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'plates' and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  )
  with check (
    bucket_id = 'plates' and (storage.foldername(name))[1] = (select auth.uid())::text
    and array_length(storage.foldername(name), 1) = 1
  );

-- 6 MiB, above what meal-advice accepts (MAX_IMAGE_BASE64, about 5.25 MB), which keepPhoto uploads.
update storage.buckets
set file_size_limit = 6291456, allowed_mime_types = array['image/jpeg']
where id = 'plates';

-- 3 --------------------------------------------------------------------------------------------

create or replace function public.group_profile(p_user uuid)
returns table (display_name text, streak integer, lost_kg numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select p.display_name,
    case when s.shared then public.streak(null, p.id) end,
    case when s.shared and not p.hide_weight_in_groups then
      (
        select f.start_weight_kg from public.plans f
        where f.user_id = p.id
        order by f.start_date, f.created_at
        limit 1
      ) - (
        select w.weight_kg from public.weigh_ins w
        where w.user_id = p.id
        order by w.local_date desc
        limit 1
      )
    end
  from public.profiles p
  cross join lateral (
    select p.id = (select auth.uid()) or exists (
      select 1 from public.group_members mine
      join public.group_members theirs on theirs.group_id = mine.group_id
      where mine.user_id = (select auth.uid()) and theirs.user_id = p.id
    ) as shared
  ) s
  where p.id = p_user
    and (s.shared or exists (
      select 1 from public.blocks b
      where b.blocker_id = (select auth.uid()) and b.blocked_id = p.id
    ))
    -- a person who blocked the caller does not appear to them (board 97)
    and not exists (
      select 1 from public.blocks b
      where b.blocker_id = p.id and b.blocked_id = (select auth.uid())
    )
$$;

-- 5 --------------------------------------------------------------------------------------------
-- Takes the slot before the model call: counts the route's calls of the last 24 hours (the rows of
-- ai_calls, and the reservations of the last 5 minutes that no call has replaced yet) and, when
-- there is room, inserts a reservation. One caller at a time per user and route (advisory lock),
-- so parallel calls cannot pass the cap. The row a call writes to ai_calls afterwards releases one
-- reservation (release_ai_reservation); one that no call replaces (a cache hit, a refused photo)
-- stops counting after 5 minutes and is deleted with the next reservation of the day after.

create table public.ai_reservations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  route text not null
);

create index ai_reservations_user on public.ai_reservations (user_id, route, created_at);

alter table public.ai_reservations enable row level security; -- no policy: server only

create function public.reserve_ai_call(p_user_id uuid, p_route text, p_cap integer)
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
    select count(*) from public.ai_calls c
    where c.user_id = p_user_id and c.route = p_route and c.created_at > now() - interval '24 hours'
  ) + (
    select count(*) from public.ai_reservations r
    where r.user_id = p_user_id and r.route = p_route and r.created_at > now() - interval '5 minutes'
  ) >= p_cap then
    return false;
  end if;
  insert into public.ai_reservations (user_id, route) values (p_user_id, p_route);
  return true;
end;
$$;

create function public.release_ai_reservation(p_user_id uuid, p_route text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.ai_reservations
  where id = (
    select r.id from public.ai_reservations r
    where r.user_id = p_user_id and r.route = p_route
    order by r.created_at limit 1
  )
$$;

revoke execute on function public.reserve_ai_call, public.release_ai_reservation
  from public, anon, authenticated;
grant execute on function public.reserve_ai_call, public.release_ai_reservation to service_role;

-- 7 --------------------------------------------------------------------------------------------
-- The fastest activity of the table of factors is 11.5 kcal per kg an hour: at 300 kg that is
-- under 60 a minute.

alter table public.exercise_logs
  add constraint exercise_logs_kcal_max check (kcal <= 5000 and kcal <= minutes * 60);

-- 1 (the database side) -------------------------------------------------------------------------
-- The app signs in by e-mail code only. Auth's hook for password sign-in attempts refuses every
-- attempt, so a password that someone attached to an account by signing up with another person's
-- address (the pre-registration takeover of r2) opens nothing; config.toml turns the hook on and
-- requires confirmed e-mail addresses, so that such a sign-up gives no session either.

create function private.hook_refuse_password(event jsonb)
returns jsonb
language sql
as $$
  select jsonb_build_object('decision', 'reject', 'message', 'Sign in with the e-mail code.')
$$;

grant usage on schema private to supabase_auth_admin;
grant execute on function private.hook_refuse_password to supabase_auth_admin;
revoke execute on function private.hook_refuse_password from public, anon, authenticated;
