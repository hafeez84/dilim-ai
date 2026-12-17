-- 0002_meals: the food list and what a user eats (user story 2): foods, meals, meal_items,
-- saved_meals, day_adjustments and scan_cache, the view day_totals, the function day_target and
-- the private bucket plates. Conventions as in 0001_core.

create extension if not exists pg_trgm with schema extensions;

-- foods ----------------------------------------------------------------------------------------
-- The shared list (owner_id null, seeded from data/foods/foods_tr.csv by supabase/seed/foods.sql,
-- and products stored by the barcode lookup) and each user's own foods. `slug` is the food list's
-- stable name of a shared food: the seed upserts on it and code can refer to a food by it.

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  owner_id uuid references auth.users on delete cascade, -- null: the shared list
  slug text,
  barcode text,
  name_tr text not null,
  name_en text,
  name_de text,
  category public.food_category not null,
  contains public.exclusion[] not null default '{}', -- the exclusions this food breaks
  portion_label_tr text not null,
  portion_label_en text,
  portion_label_de text,
  portion_g numeric(6,1) not null check (portion_g > 0),
  kcal integer not null, -- this and the nutrients below: per portion
  protein_g numeric(6,1) not null,
  carbs_g numeric(6,1) not null,
  fat_g numeric(6,1) not null,
  fiber_g numeric(6,1) not null,
  sugar_g numeric(6,1) not null,
  sodium_mg integer not null,
  in_season smallint[], -- null: all year
  recognised_as text, -- on a user's own food: the name the photo analysis gave before the correction
  menu_slots public.meal_slot[] not null default '{}', -- empty for products

  constraint foods_nutrients check (
    kcal >= 0 and protein_g >= 0 and carbs_g >= 0 and fat_g >= 0 and fiber_g >= 0
    and sugar_g >= 0 and sodium_mg >= 0
  ),
  constraint foods_in_season check (
    cardinality(in_season) > 0 and in_season <@ '{1,2,3,4,5,6,7,8,9,10,11,12}'::smallint[]
  ),
  constraint foods_slug_shared check (owner_id is null or slug is null),
  constraint foods_recognised_as_own check (recognised_as is null or owner_id is not null)
);

create unique index foods_shared_slug on public.foods (slug) where owner_id is null;
create unique index foods_shared_barcode on public.foods (barcode) where owner_id is null;
create index foods_owner on public.foods (owner_id);
create index foods_name_tr_trgm on public.foods using gin (name_tr extensions.gin_trgm_ops);
create index foods_name_en_trgm on public.foods using gin (name_en extensions.gin_trgm_ops);
create index foods_name_de_trgm on public.foods using gin (name_de extensions.gin_trgm_ops);

alter table public.foods enable row level security;
create policy "foods: read shared and own" on public.foods
  for select to authenticated using (owner_id is null or owner_id = (select auth.uid()));
create policy "foods: add own" on public.foods
  for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "foods: change own" on public.foods
  for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "foods: delete own" on public.foods
  for delete to authenticated using (owner_id = (select auth.uid()));

-- meals ----------------------------------------------------------------------------------------
-- Written by the app when the user confirms a meal. The advice columns are null when there was no
-- advice. menu_meal_id gets its reference to menu_meals with the menu tables (user story 4).

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  local_date date not null,
  eaten_at timestamptz not null,
  slot public.meal_slot not null,
  source public.meal_source not null,
  title text not null check (char_length(title) between 1 and 80),
  budget_kcal integer,
  advised_kcal integer,
  verdict public.verdict,
  advice_text text check (char_length(advice_text) <= 300),
  ate_as_advised boolean,
  photo_path text, -- in the bucket plates; null unless profiles.keep_photos (trigger below)
  menu_meal_id uuid,
  unique (id, user_id) -- lets meal_items and day_adjustments require a meal of the same user
);

create index meals_day on public.meals (user_id, local_date);

alter table public.meals enable row level security;
create policy "meals: own rows" on public.meals
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- A plate photo is kept only for a user who turned on "keep plate photos" (Constitution III).
create function public.meals_photo_path() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.photo_path is not null and not exists (
    select 1 from public.profiles where id = new.user_id and keep_photos
  ) then
    raise exception 'meals.photo_path is null unless profiles.keep_photos'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger meals_photo_path before insert or update of photo_path, user_id on public.meals
  for each row execute function public.meals_photo_path();

-- meal_items -----------------------------------------------------------------------------------
-- One row per item of a meal; kcal and nutrients are the full portion, eaten_fraction what was
-- eaten of it (day_totals multiplies). The reference to (meal_id, user_id) keeps every item on a
-- meal of its own user.

create table public.meal_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  meal_id uuid not null,
  food_id uuid references public.foods on delete set null,
  name text not null,
  portion_label text, -- for example "1 şiş, yaklaşık 150 g"
  grams numeric(6,1) not null check (grams > 0),
  category public.food_category not null,
  kcal integer not null,
  protein_g numeric(6,1) not null,
  carbs_g numeric(6,1) not null,
  fat_g numeric(6,1) not null,
  fiber_g numeric(6,1) not null,
  sugar_g numeric(6,1) not null,
  sodium_mg integer not null,
  advised_fraction numeric(2,1) check (advised_fraction in (0, 0.5, 1)),
  eaten_fraction numeric(3,2) not null default 1 check (eaten_fraction between 0 and 3),
  estimated boolean not null default false, -- true: nutrition from the model, not from foods

  foreign key (meal_id, user_id) references public.meals (id, user_id) on delete cascade,
  constraint meal_items_nutrients check (
    kcal >= 0 and protein_g >= 0 and carbs_g >= 0 and fat_g >= 0 and fiber_g >= 0
    and sugar_g >= 0 and sodium_mg >= 0
  )
);

create index meal_items_meal on public.meal_items (meal_id);
create index meal_items_food on public.meal_items (food_id);

alter table public.meal_items enable row level security;
create policy "meal_items: own rows" on public.meal_items
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- saved_meals ----------------------------------------------------------------------------------

create table public.saved_meals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  items jsonb not null check (jsonb_typeof(items) = 'array'), -- objects shaped like meal_items
  kcal integer not null check (kcal >= 0) -- the sum of the items
);

create index saved_meals_user on public.saved_meals (user_id);

alter table public.saved_meals enable row level security;
create policy "saved_meals: own rows" on public.saved_meals
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- day_adjustments ------------------------------------------------------------------------------
-- A smaller target on a later day, chosen after a meal over target (rules.ts `recovery`, at most
-- 500 kcal a day). day_target adds them to the plan's target.

create table public.day_adjustments (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  local_date date not null,
  delta_kcal integer not null check (delta_kcal between -500 and 0),
  source_meal_id uuid not null,
  foreign key (source_meal_id, user_id) references public.meals (id, user_id) on delete cascade
);

create index day_adjustments_day on public.day_adjustments (user_id, local_date);
create index day_adjustments_source on public.day_adjustments (source_meal_id);

alter table public.day_adjustments enable row level security;
create policy "day_adjustments: own rows" on public.day_adjustments
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- scan_cache -----------------------------------------------------------------------------------
-- The validated analysis of a photo, so the same photo gives the same result without a model
-- call. Read and written by meal-advice with the service role; rows older than 30 days are
-- deleted by a scheduled job.

create table public.scan_cache (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  photo_hash text not null check (photo_hash ~ '^[0-9a-f]{64}$'), -- SHA-256, lowercase hex
  result jsonb not null, -- the validated PlateAnalysis
  unique (user_id, photo_hash)
);

alter table public.scan_cache enable row level security; -- no policy: no access from a user session

-- day_totals -----------------------------------------------------------------------------------
-- What was eaten per user and local date: each item's value × eaten_fraction, summed. Runs with
-- the caller's rights, so a user sees only their own days; the service role sees everyone's and
-- filters by user_id. veg_fruit_items counts the vegetable and fruit items eaten at least in part
-- (rules.ts `healthScore`; decisions.md, notes).

create view public.day_totals with (security_invoker = true) as
select
  m.user_id,
  m.local_date,
  count(distinct m.id)::integer as meals,
  coalesce(round(sum(i.kcal * i.eaten_fraction)), 0)::integer as kcal,
  coalesce(round(sum(i.protein_g * i.eaten_fraction), 1), 0) as protein_g,
  coalesce(round(sum(i.carbs_g * i.eaten_fraction), 1), 0) as carbs_g,
  coalesce(round(sum(i.fat_g * i.eaten_fraction), 1), 0) as fat_g,
  coalesce(round(sum(i.fiber_g * i.eaten_fraction), 1), 0) as fiber_g,
  coalesce(round(sum(i.sugar_g * i.eaten_fraction), 1), 0) as sugar_g,
  coalesce(round(sum(i.sodium_mg * i.eaten_fraction)), 0)::integer as sodium_mg,
  count(i.id) filter (
    where i.category in ('vegetable', 'fruit') and i.eaten_fraction > 0
  )::integer as veg_fruit_items
from public.meals m
left join public.meal_items i on i.meal_id = m.id
group by m.user_id, m.local_date;

revoke all on public.day_totals from anon;

-- day_target -----------------------------------------------------------------------------------
-- The targets of a local date: the plan in force on that date (the latest start_date on or before
-- it; of plans starting the same day the newest) with that date's day_adjustments added to its
-- calories. The macros are the plan's. No row before the user's first plan. Runs with the
-- caller's rights: a user gets only their own (p_user_id defaults to the session's user), the
-- service role any user's.

create function public.day_target(p_date date, p_user_id uuid default auth.uid())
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
  select p.target_kcal + a.delta, p.target_kcal, a.delta, p.protein_g, p.carbs_g, p.fat_g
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

-- plates ---------------------------------------------------------------------------------------
-- Plate photos, private: each user reads and writes only objects under a folder named by their
-- own id ("<user id>/<file>"). Kept only with profiles.keep_photos.

insert into storage.buckets (id, name, public) values ('plates', 'plates', false);

create policy "plates: own folder" on storage.objects
  for all to authenticated
  using (bucket_id = 'plates' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'plates' and (storage.foldername(name))[1] = (select auth.uid())::text);
