-- 0008_privacy: profile and privacy (user story 8): the private bucket exports, support_messages,
-- the export of a user's rows (export_user), the exports past their 7 days (expired_exports), and
-- plan_update, the plan change without a weigh-in. Conventions as in 0001_core. The account
-- function builds the export, writes support messages and deletes accounts (contracts/api.md).

-- exports --------------------------------------------------------------------------------------
-- One JSON file per export request, at <user id>/<time>.json, reached only through the signed
-- link the account function e-mails (valid 7 days). No policy for users: a session can neither
-- list nor read the bucket, its own folder included. push-jobs removes files older than 7 days.

insert into storage.buckets (id, name, public) values ('exports', 'exports', false);

-- support_messages -----------------------------------------------------------------------------
-- FR-180: a message to support from the profile's help screen (board 107), stored by the account
-- function, which also e-mails it to support with the user's id. A user reads and writes their
-- own; answered_at is set by support, never by a session.

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  answered_at timestamptz
);

create index support_messages_user on public.support_messages (user_id, created_at);

alter table public.support_messages enable row level security;
create policy "support_messages: read own" on public.support_messages
  for select to authenticated using (user_id = (select auth.uid()));
create policy "support_messages: write own" on public.support_messages
  for insert to authenticated with check (user_id = (select auth.uid()));
revoke insert, update, delete on public.support_messages from anon, authenticated;
grant insert (user_id, body) on public.support_messages to authenticated;

-- export_user ----------------------------------------------------------------------------------
-- Every row of the user in every table, as one JSON object keyed by table name (FR-094; KVKK
-- right of access): profiles by its id, and every base table of the public schema with a user_id
-- or owner_id column by that column, so a table added later is in the export without a change
-- here. Stored files (plate photos) are not inside; meals carry their photo_path. Service role
-- only: it reads any user's rows.

create function public.export_user(p_user_id uuid)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_table record;
  v_rows jsonb;
  v_export jsonb := '{}'::jsonb;
begin
  for v_table in
    select 'profiles' as name, 'id' as owner
    union all
    select c.table_name, c.column_name
    from information_schema.columns c
    join information_schema.tables t
      on t.table_schema = c.table_schema and t.table_name = c.table_name
    where c.table_schema = 'public' and t.table_type = 'BASE TABLE'
      and c.column_name in ('user_id', 'owner_id')
    order by 1
  loop
    execute format(
      'select coalesce(jsonb_agg(to_jsonb(r)), ''[]'') '
      'from public.%I r where r.%I = $1',
      v_table.name, v_table.owner
    ) into v_rows using p_user_id;
    v_export := v_export || jsonb_build_object(v_table.name, v_rows);
  end loop;
  return v_export;
end;
$$;

revoke execute on function public.export_user from public, anon, authenticated;
grant execute on function public.export_user to service_role;

-- expired_exports ------------------------------------------------------------------------------
-- The paths of export files created before p_before, for push-jobs to remove through the storage
-- API (rows of storage.objects are not deleted directly). Security definer: the service role
-- reaches storage.objects through it; nobody else may call it.

create function public.expired_exports(p_before timestamptz)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name from storage.objects o
  where o.bucket_id = 'exports' and o.created_at < p_before
  order by o.name;
$$;

revoke execute on function public.expired_exports from public, anon, authenticated;
grant execute on function public.expired_exports to service_role;

-- plan_update ----------------------------------------------------------------------------------
-- A plan change without a weigh-in, in one transaction (data-model.md, State changes: plan
-- change): the profile fields that feed the plan or the menu, as the plan-update function
-- validated them (a key left out of p_profile keeps its value; JSON null sets null), and, when
-- p_plan is not null, the new plan the function computed with rules.ts, `overridden` when the user
-- set the targets by hand, with the active plan set inactive. Called with the service role by the
-- plan-update function only. Returns the active plan. (`or replace`: the plan-update builder
-- created it in the running local database before this migration existed.)

create or replace function public.plan_update(p_user_id uuid, p_profile jsonb, p_plan jsonb)
returns public.plans
language plpgsql
set search_path = ''
as $$
declare
  v_plan public.plans;
begin
  update public.profiles p
  set (
    sex, birth_date, height_cm, workouts, goal, target_weight_kg, health_conditions, exclusions,
    ramadan_mode
  ) = (
    select r.sex, r.birth_date, r.height_cm, r.workouts, r.goal, r.target_weight_kg,
      r.health_conditions, r.exclusions, r.ramadan_mode
    from jsonb_populate_record(p, p_profile) r
  )
  where p.id = p_user_id;

  if p_plan is not null then
    update public.plans set active = false where user_id = p_user_id and active;
    insert into public.plans (
      user_id, start_date, start_weight_kg, target_weight_kg, energy_need_kcal, deficit_kcal,
      target_kcal, protein_g, carbs_g, fat_g, target_date, overridden
    )
    select p_user_id, r.start_date, r.start_weight_kg, r.target_weight_kg, r.energy_need_kcal,
      r.deficit_kcal, r.target_kcal, r.protein_g, r.carbs_g, r.fat_g, r.target_date,
      coalesce(r.overridden, false)
    from jsonb_populate_record(null::public.plans, p_plan) r;
  end if;

  select * into strict v_plan from public.plans where user_id = p_user_id and active;
  return v_plan;
end;
$$;

revoke execute on function public.plan_update from public, anon, authenticated;
grant execute on function public.plan_update to service_role;
