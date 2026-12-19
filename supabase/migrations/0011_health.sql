-- 0011_health: the day's target adds the calories the user burned in the exercises they logged,
-- only when they turned that preference on (profiles.add_burned; story 11, T149, D89). Steps and
-- the health store's exercise minutes (activity_days) never count: only a logged exercise has
-- calories, from rules.ts exerciseKcal when it was logged. Conventions as in 0001_core.

-- day_target -----------------------------------------------------------------------------------
-- As in 0002_meals, with the burned calories added to target_kcal when profiles.add_burned is
-- true: the sum of exercise_logs.kcal of the user on that local date. plan_kcal and
-- adjustment_kcal keep their meaning (the plan in force and the day's adjustments), so the burned
-- calories are not counted twice.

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
      when coalesce((select pr.add_burned from public.profiles pr where pr.id = p_user_id), false)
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
  cross join (
    select coalesce(sum(d.delta_kcal), 0)::integer as delta
    from public.day_adjustments d
    where d.user_id = p_user_id and d.local_date = p_date
  ) a;
$$;

revoke execute on function public.day_target from public, anon;
grant execute on function public.day_target to authenticated, service_role;
