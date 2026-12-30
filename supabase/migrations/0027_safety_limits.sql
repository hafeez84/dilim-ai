-- 0027_safety_limits: the safer items of the harness's dietitian review that live in the database
-- (D161, f107 2 and 3f, package f111). Conventions as in 0001_core. The numbers are rules.ts PARAMS
-- (minIntakeKcal, exerciseMaxMinutes, exerciseMaxDayMinutes); supabase/tests/safety_limits.test.ts
-- reads them from there and fails when these differ.

-- exercise_logs: one entry at most 240 minutes, 180 when intense; a day at most 360 -------------
-- An entry of 600 minutes added 10,450 kcal to the day's target of a user with add_burned.

alter table public.exercise_logs drop constraint exercise_logs_minutes_check;
alter table public.exercise_logs add constraint exercise_logs_minutes_check check (
  minutes between 1 and 240 and (intensity <> 'intense' or minutes <= 180)
);

create function public.exercise_logs_day_limit() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.minutes + coalesce((
    select sum(e.minutes) from public.exercise_logs e
    where e.user_id = new.user_id and e.local_date = new.local_date and e.id <> new.id
  ), 0) > 360 then
    raise exception 'more than 360 minutes of exercise on %', new.local_date
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger exercise_logs_day_limit
  before insert or update on public.exercise_logs
  for each row execute function public.exercise_logs_day_limit();

-- day_target: adjustments never take a day under min(plan, minimum intake) ----------------------
-- As in 0011_health, but two reductions on one day (1,350 - 135 - 135 = 1,080 for a woman) stop at
-- the minimum intake (1,200 women, 1,500 men and unspecified), or at the plan itself when the plan
-- is under it (a plan that keeps the weight: no reduction at all). adjustment_kcal is the
-- adjustment that applies; burned calories are added after, as before.

create or replace function public.day_target(p_date date, p_user_id uuid default auth.uid())
returns table (
  target_kcal integer,
  plan_kcal integer,
  adjustment_kcal integer,
  protein_g integer,
  carbs_g integer,
  fat_g integer
)
language sql
stable
set search_path = ''
as $$
  select
    p.target_kcal + a.delta + case
      when coalesce(pr.add_burned, false)
        then coalesce((
          select sum(e.kcal)
          from public.exercise_logs e
          where e.user_id = p_user_id and e.local_date = p_date
        ), 0)::integer
      else 0
    end,
    p.target_kcal, a.delta, p.protein_g, p.carbs_g, p.fat_g
  from (
    select pl.target_kcal, pl.protein_g, pl.carbs_g, pl.fat_g
    from public.plans pl
    where pl.user_id = p_user_id and pl.start_date <= p_date
    order by pl.start_date desc, pl.created_at desc
    limit 1
  ) p
  left join public.profiles pr on pr.id = p_user_id
  cross join lateral (
    select greatest(
      coalesce(sum(d.delta_kcal), 0),
      least(p.target_kcal, case when pr.sex = 'female' then 1200 else 1500 end) - p.target_kcal
    )::integer as delta
    from public.day_adjustments d
    where d.user_id = p_user_id and d.local_date = p_date
  ) a;
$$;

revoke execute on function public.day_target from public, anon;
grant execute on function public.day_target to authenticated, service_role;
