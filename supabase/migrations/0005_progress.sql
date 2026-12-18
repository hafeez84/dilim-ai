-- 0005_progress: the weigh-in, the weekly review and progress (user story 5): weekly_reviews,
-- the function weigh_in, the function streak, the view badges and the scheduled job reviews.
-- Conventions as in 0001_core.

-- weekly_reviews -------------------------------------------------------------------------------
-- The dietitian's review of one Monday-to-Sunday week (board 36). Written by the review function
-- with the service role: the numbers from the user's rows and rules.ts (`adherence`), the texts
-- from the model, checked before they are written.

create table public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1), -- a Monday
  weight_change_kg numeric(3,1), -- null when there are not two weigh-ins
  avg_kcal integer check (avg_kcal >= 0), -- null when no day of the week has a logged meal (D50)
  meals_on_plan smallint not null check (meals_on_plan >= 0),
  meals_planned smallint not null check (meals_planned >= 0),
  went_well text[] not null default '{}' check (cardinality(went_well) <= 2),
  struggled text[] not null default '{}' check (cardinality(struggled) <= 2),
  -- exactly one sentence: no sentence ends before the last one
  goal text not null
    check (char_length(goal) between 1 and 120 and goal !~ '[.!?…][[:space:]]+[^[:space:]]'),
  unique (user_id, week_start),
  constraint weekly_reviews_meals check (meals_on_plan <= meals_planned)
);

alter table public.weekly_reviews enable row level security;
create policy "weekly_reviews: read own" on public.weekly_reviews
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.weekly_reviews from anon, authenticated;

-- weigh_in -------------------------------------------------------------------------------------
-- The weekly weigh-in in one transaction (data-model.md, State changes: plan change): the weight
-- of the day, replacing an earlier one of the same day, and, when p_plan is not null, the new
-- plan the weigh-in function computed with rules.ts, with the active plan set inactive. Called
-- with the service role by the weigh-in function only. Returns the active plan.

create function public.weigh_in(
  p_user_id uuid, p_local_date date, p_weight_kg numeric, p_plan jsonb
) returns public.plans
language plpgsql
set search_path = ''
as $$
declare
  v_plan public.plans;
begin
  insert into public.weigh_ins (user_id, local_date, weight_kg, source)
  values (p_user_id, p_local_date, p_weight_kg, 'manual')
  on conflict (user_id, local_date)
    do update set weight_kg = excluded.weight_kg, source = excluded.source;

  if p_plan is not null then
    update public.plans set active = false where user_id = p_user_id and active;
    insert into public.plans (
      user_id, start_date, start_weight_kg, target_weight_kg, energy_need_kcal, deficit_kcal,
      target_kcal, protein_g, carbs_g, fat_g, target_date
    )
    select p_user_id, r.start_date, r.start_weight_kg, r.target_weight_kg, r.energy_need_kcal,
      r.deficit_kcal, r.target_kcal, r.protein_g, r.carbs_g, r.fat_g, r.target_date
    from jsonb_populate_record(null::public.plans, p_plan) r;
  end if;

  select * into strict v_plan from public.plans where user_id = p_user_id and active;
  return v_plan;
end;
$$;

revoke execute on function public.weigh_in from public, anon, authenticated;
grant execute on function public.weigh_in to service_role;

-- streak ---------------------------------------------------------------------------------------
-- rules.ts `streak`: consecutive days with a logged meal, ending on p_today if it has a meal,
-- otherwise the day before. p_today defaults to today in the user's time zone. Runs with the
-- caller's rights like day_target: a user counts only their own meals (another user's id gives
-- 0), the service role any user's.

create function public.streak(p_today date default null, p_user_id uuid default auth.uid())
returns integer
language sql
stable
set search_path = ''
as $$
  with logged as (
    select distinct m.local_date from public.meals m where m.user_id = p_user_id
  ),
  today as (
    select coalesce(p_today, (now() at time zone coalesce(
      (select pr.timezone from public.profiles pr where pr.id = p_user_id), 'Europe/Istanbul'
    ))::date) as day
  ),
  last_day as ( -- the day the streak ends on
    select case when t.day in (select local_date from logged) then t.day else t.day - 1 end as day
    from today t
  )
  -- The run that holds last_day begins at the latest logged day on or before it whose previous
  -- day has no meal.
  select coalesce((
    select l.day - max(s.local_date) + 1
    from last_day l
    join logged s on s.local_date <= l.day
      and not exists (select 1 from logged b where b.local_date = s.local_date - 1)
    where l.day in (select local_date from logged)
    group by l.day
  ), 0);
$$;

revoke execute on function public.streak from public, anon;
grant execute on function public.streak to authenticated, service_role;

-- badges ---------------------------------------------------------------------------------------
-- The six badges of FR-065 (board 37), one row per user, earned for good once reached: the first
-- photographed plate, a run of 7 and of 30 days with a logged meal (the longest run, so a broken
-- streak keeps its badge), 1 and 5 kg below the first plan's start weight at some weigh-in, and
-- "Porsiyon ustası": 20 photographed meals where the user followed an advice to eat less
-- (verdict eat_part, ate_as_advised). Runs with the caller's rights, so a user sees only their
-- own row.

create view public.badges with (security_invoker = true) as
select
  p.id as user_id,
  coalesce(m.plates, 0) >= 1 as first_plate,
  coalesce(r.longest, 0) >= 7 as streak_7,
  coalesce(w.lost_kg, 0) >= 1 as first_kg,
  coalesce(r.longest, 0) >= 30 as streak_30,
  coalesce(w.lost_kg, 0) >= 5 as lost_5kg,
  coalesce(m.followed, 0) >= 20 as portion_master
from public.profiles p
left join (
  select user_id,
    count(*) filter (where source = 'photo') as plates,
    count(*) filter (where source = 'photo' and verdict = 'eat_part' and ate_as_advised)
      as followed
  from public.meals
  group by user_id
) m on m.user_id = p.id
left join (
  select user_id, max(days) as longest
  from (
    -- consecutive dates share date − rank
    select user_id, count(distinct local_date) as days
    from (
      select user_id, local_date,
        local_date - (dense_rank() over (partition by user_id order by local_date))::integer
          as run
      from public.meals
    ) d
    group by user_id, run
  ) runs
  group by user_id
) r on r.user_id = p.id
left join (
  select s.user_id, max(s.start_weight_kg - wi.weight_kg) as lost_kg
  from (
    select distinct on (user_id) user_id, start_weight_kg
    from public.plans
    order by user_id, start_date, created_at
  ) s
  join public.weigh_ins wi on wi.user_id = s.user_id
  group by s.user_id
) w on w.user_id = p.id;

revoke all on public.badges from anon;

-- reviews --------------------------------------------------------------------------------------
-- Monday at 09:00 UTC: calls review for each user without a review of last week, with the cron
-- secret, as 0003_dietitian's job push does (same Vault names; while either is missing, nothing
-- is sent). The review function refuses users without consent or subscription and answers a week
-- before the plan began without a model call. It answers after its model call, so the job waits
-- up to the edge functions' 150 seconds.

select cron.schedule('reviews', '0 9 * * 1', $job$
  select net.http_post(
    url := v.url || '/functions/v1/review',
    body := jsonb_build_object('user_id', p.id, 'week_start', l.week_start),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v.secret
    ),
    timeout_milliseconds := 150000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') as url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret
  ) v
  cross join (select date_trunc('week', now() at time zone 'UTC')::date - 7 as week_start) l
  join public.profiles p on not exists (
    select 1 from public.weekly_reviews r where r.user_id = p.id and r.week_start = l.week_start
  )
  where v.url is not null and v.secret is not null
$job$);

-- weigh-ins: the first one stays ------------------------------------------------------------------
-- D55: a user deletes any of their weigh-ins but the earliest (the sign-up weight, the plan's
-- start), which every chart and badge counts from. Restrictive, so it narrows the "own rows"
-- policy of 0001_core for deletes only; authenticated already holds the delete privilege, and the
-- service role (account deletion) bypasses row-level security. The earliest date comes from a
-- security-definer function of the caller's own rows: a subquery on weigh_ins inside its own
-- policy would recurse.

create function public.first_weigh_in() returns date
language sql
stable
security definer
set search_path = ''
as $$
  select min(local_date) from public.weigh_ins where user_id = (select auth.uid())
$$;

revoke execute on function public.first_weigh_in from public, anon;
grant execute on function public.first_weigh_in to authenticated;

create policy "weigh_ins: the first stays" on public.weigh_ins
  as restrictive for delete to authenticated
  using (local_date > (select public.first_weigh_in()));
