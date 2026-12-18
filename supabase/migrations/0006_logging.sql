-- 0006_logging: the other ways to log and the day in detail (user story 6): water_logs,
-- exercise_logs, activity_days, the brand of a barcode product, and the functions frequent_foods
-- and frequent_meals. Conventions as in 0001_core. The app writes water, exercise and activity
-- straight to the tables (contracts/api.md); exercise_logs.kcal is rules.ts `exerciseKcal`.

-- foods.brand ----------------------------------------------------------------------------------
-- The brand of a product stored by the barcode lookup (board 46: "[MARKA] · 300 ml şişe"); null
-- for the food list.

alter table public.foods add column brand text check (char_length(brand) between 1 and 60);

-- water_logs -----------------------------------------------------------------------------------
-- One row per glass (250 ml) or bottle (500 ml) the user adds (board 53); the day's water is the
-- sum of its rows. The goal is rules.ts `waterGoal`.

create table public.water_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  local_date date not null,
  ml integer not null check (ml between 50 and 2000)
);

create index water_logs_day on public.water_logs (user_id, local_date);

alter table public.water_logs enable row level security;
create policy "water_logs: own rows" on public.water_logs
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- exercise_logs --------------------------------------------------------------------------------
-- Board 52. kcal is what rules.ts exerciseKcal gives for the kind, intensity, minutes and the
-- latest weight; it is not added to the day's target (FR-075).

create table public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  local_date date not null,
  kind text not null check (kind in ('walk', 'run', 'weights', 'other')),
  minutes smallint not null check (minutes between 1 and 600),
  intensity text not null check (intensity in ('light', 'moderate', 'intense')),
  kcal integer not null check (kcal >= 0)
);

create index exercise_logs_day on public.exercise_logs (user_id, local_date);

alter table public.exercise_logs enable row level security;
create policy "exercise_logs: own rows" on public.exercise_logs
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- activity_days --------------------------------------------------------------------------------
-- The phone's step count and exercise minutes of a day (health data, user story 11), one row per
-- day, upserted on (user_id, local_date).

create table public.activity_days (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  local_date date not null,
  steps integer not null default 0 check (steps >= 0),
  exercise_minutes smallint not null default 0 check (exercise_minutes between 0 and 1440),
  unique (user_id, local_date)
);

alter table public.activity_days enable row level security;
create policy "activity_days: own rows" on public.activity_days
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- frequent_foods -------------------------------------------------------------------------------
-- The search screen's "Sık yenenler" (board 47, FR-071): the user's ten most eaten foods of the
-- 30 days up to p_today (today in the user's time zone when null). A food is one food_id, or one
-- name (case-insensitive) for items without one; an item left uneaten does not count. Each row is
-- the latest such item as meal_items stores it (the full portion), so one tap can log it again,
-- and `times`, how many items counted. Most eaten first, then most recent, then by name. Runs with
-- the caller's rights like streak: a user gets only their own (another user's id gives nothing),
-- the service role any user's.

create function public.frequent_foods(p_today date default null, p_user_id uuid default auth.uid())
returns table (
  food_id uuid,
  name text,
  portion_label text,
  grams numeric,
  category public.food_category,
  kcal integer,
  protein_g numeric,
  carbs_g numeric,
  fat_g numeric,
  fiber_g numeric,
  sugar_g numeric,
  sodium_mg integer,
  estimated boolean,
  times integer
)
language sql
stable
set search_path = ''
as $$
  with today as (
    select coalesce(p_today, (now() at time zone coalesce(
      (select pr.timezone from public.profiles pr where pr.id = p_user_id), 'Europe/Istanbul'
    ))::date) as day
  ),
  eaten as (
    select i.*, m.eaten_at,
      count(*) over w as n,
      row_number() over (w order by m.eaten_at desc, i.created_at desc) as latest
    from public.meal_items i
    join public.meals m on m.id = i.meal_id
    cross join today t
    where i.user_id = p_user_id and i.eaten_fraction > 0
      and m.local_date between t.day - 29 and t.day
    window w as (partition by coalesce(i.food_id::text, lower(i.name)))
  )
  select e.food_id, e.name, e.portion_label, e.grams, e.category, e.kcal, e.protein_g,
    e.carbs_g, e.fat_g, e.fiber_g, e.sugar_g, e.sodium_mg, e.estimated, e.n::integer
  from eaten e
  where e.latest = 1
  order by e.n desc, e.eaten_at desc, e.name
  limit 10;
$$;

revoke execute on function public.frequent_foods from public, anon;
grant execute on function public.frequent_foods to authenticated, service_role;

-- frequent_meals -------------------------------------------------------------------------------
-- The add sheet's "Bu saatte sık yediklerin" (board 39, FR-173): meals of p_slot eaten at least
-- twice under the same title (case-insensitive) in the 30 days up to p_today, at most three. Each
-- row is the latest such meal: its title, its eaten calories (as day_totals counts them), `times`,
-- and its items as meal_items rows without ids and without the old advice (advised_fraction), most
-- calories first, so one tap logs the meal again. Rights as frequent_foods.

create function public.frequent_meals(
  p_slot public.meal_slot, p_today date default null, p_user_id uuid default auth.uid()
)
returns table (title text, slot public.meal_slot, kcal integer, times integer, items jsonb)
language sql
stable
set search_path = ''
as $$
  with today as (
    select coalesce(p_today, (now() at time zone coalesce(
      (select pr.timezone from public.profiles pr where pr.id = p_user_id), 'Europe/Istanbul'
    ))::date) as day
  ),
  logged as (
    select m.id, m.title, m.slot, m.eaten_at,
      count(*) over w as n,
      row_number() over (w order by m.eaten_at desc, m.created_at desc) as latest
    from public.meals m
    cross join today t
    where m.user_id = p_user_id and m.slot = p_slot
      and m.local_date between t.day - 29 and t.day
    window w as (partition by lower(m.title))
  )
  select l.title, l.slot,
    (select coalesce(round(sum(i.kcal * i.eaten_fraction)), 0)::integer
      from public.meal_items i where i.meal_id = l.id),
    l.n::integer,
    (select coalesce(jsonb_agg(
        to_jsonb(i) - array['id', 'created_at', 'user_id', 'meal_id', 'advised_fraction']
        order by i.kcal desc, i.name
      ), '[]'::jsonb)
      from public.meal_items i where i.meal_id = l.id)
  from logged l
  where l.latest = 1 and l.n >= 2
  order by l.n desc, l.eaten_at desc
  limit 3;
$$;

revoke execute on function public.frequent_meals from public, anon;
grant execute on function public.frequent_meals to authenticated, service_role;
