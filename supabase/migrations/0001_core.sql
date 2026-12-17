-- 0001_core: every enumeration of data-model.md and the core tables profiles, consents, plans,
-- weigh_ins, subscriptions and ai_calls, with their checks and row-level security.
--
-- Conventions (data-model.md): `id uuid` primary key, `created_at`, and `user_id` referencing
-- auth.users with on delete cascade, so deleting the auth user deletes every row. Weights are
-- numeric(4,1) kg, calories integer. Policies call `(select auth.uid())` so it runs once per
-- statement, not once per row.

-- Enumerations ---------------------------------------------------------------------------------
-- All of data-model.md, also those used only by later tables.

create type public.sex as enum ('male', 'female', 'unspecified');
create type public.workouts as enum ('0-2', '3-5', '6+');
create type public.goal as enum ('lose', 'keep', 'gain');
create type public.health_condition as enum (
  'diabetes', 'hypertension', 'heart_kidney', 'thyroid', 'pregnancy_breastfeeding',
  'eating_disorder_history'
);
create type public.obstacle as enum ('consistency', 'portions', 'eating_out', 'sweets', 'cooking');
create type public.exclusion as enum ('meat_poultry', 'seafood', 'gluten', 'lactose', 'nuts');
create type public.meal_slot as enum (
  'breakfast', 'lunch', 'snack', 'dinner', 'evening_snack', 'iftar', 'sahur'
);
create type public.meal_source as enum (
  'photo', 'menu', 'barcode', 'label', 'search', 'manual', 'voice'
);
create type public.food_category as enum (
  'protein', 'vegetable', 'fruit', 'bread', 'grain', 'dairy', 'fat', 'sweet', 'sugary_drink',
  'drink', 'mixed'
);
create type public.verdict as enum ('eat_all', 'eat_part');
create type public.theme as enum ('auto', 'spring', 'summer', 'autumn', 'winter');
create type public.units as enum ('metric', 'imperial');
create type public.consent_kind as enum ('terms', 'health_data', 'marketing');
create type public.note_kind as enum ('pattern', 'preference', 'action');
create type public.subscription_status as enum ('none', 'trial', 'active', 'expired');
create type public.weather_condition as enum ('clear', 'cloudy', 'rain', 'snow');
create type public.tone as enum ('gentle', 'direct');

-- The 81 provinces of Turkey by their official Turkish names, in plate-code order (01 Adana to
-- 81 Düzce). profiles.city uses it now; the later city columns can use it too.
create domain public.province as text check (value in (
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Amasya', 'Ankara', 'Antalya', 'Artvin',
  'Aydın', 'Balıkesir', 'Bilecik', 'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale',
  'Çankırı', 'Çorum', 'Denizli', 'Diyarbakır', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum',
  'Eskişehir', 'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari', 'Hatay', 'Isparta', 'Mersin',
  'İstanbul', 'İzmir', 'Kars', 'Kastamonu', 'Kayseri', 'Kırklareli', 'Kırşehir', 'Kocaeli',
  'Konya', 'Kütahya', 'Malatya', 'Manisa', 'Kahramanmaraş', 'Mardin', 'Muğla', 'Muş',
  'Nevşehir', 'Niğde', 'Ordu', 'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas',
  'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Şanlıurfa', 'Uşak', 'Van', 'Yozgat', 'Zonguldak',
  'Aksaray', 'Bayburt', 'Karaman', 'Kırıkkale', 'Batman', 'Şırnak', 'Bartın', 'Ardahan',
  'Iğdır', 'Yalova', 'Karabük', 'Kilis', 'Osmaniye', 'Düzce'
));

-- profiles -------------------------------------------------------------------------------------
-- One row per user, keyed by the auth user. Written by onboarding-complete with the service role
-- (no insert from a user session). The user changes only the settings columns granted below;
-- the fields that change the plan go through plan-update, free_advice_used is set by
-- meal-advice, invited_by by onboarding-complete, and the row goes when the auth user is deleted.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  display_name text check (char_length(display_name) between 1 and 40),
  sex public.sex not null,
  birth_date date not null, -- age 18 or over: checked by the function that writes it
  height_cm smallint not null check (height_cm between 120 and 230),
  workouts public.workouts not null,
  goal public.goal not null,
  target_weight_kg numeric(4,1),
  health_conditions public.health_condition[] not null default '{}',
  obstacles public.obstacle[] not null default '{}',
  exclusions public.exclusion[] not null default '{}',
  meal_times jsonb not null
    default '{"breakfast": "08:00", "lunch": "13:00", "snack": "16:30", "dinner": "19:30"}',
  reminders jsonb not null
    default '{"pre_meal": true, "missed_meal": true, "weigh_in": true, "evening": true, "water": false}',
  language text not null default 'tr' check (language in ('tr', 'en', 'de')),
  units public.units not null default 'metric',
  timezone text not null default 'Europe/Istanbul',
  city public.province,
  theme public.theme not null default 'auto',
  weather_motion boolean not null default true,
  keep_photos boolean not null default false,
  add_burned boolean not null default false,
  show_health_score boolean not null default true,
  ramadan_mode boolean not null default false,
  tone public.tone not null default 'gentle',
  free_advice_used boolean not null default false,
  rating_prompted_at timestamptz,
  hide_weight_in_groups boolean not null default true,
  expo_push_token text,
  -- ponytail: 8 random hex characters, about 4 billion codes; on the rare collision the insert
  -- fails on the unique index and the writer retries. A friendlier alphabet if users type it.
  invite_code text not null unique
    default upper(substr(md5(gen_random_uuid()::text), 1, 8))
    check (invite_code ~ '^[0-9A-Z]{8}$'),
  invited_by uuid references public.profiles on delete set null,

  -- A target weight exactly when losing or gaining, at a body mass index of 18.5 or over (to one
  -- decimal, as rules.ts `bmi` computes it).
  constraint profiles_target_weight_goal check ((goal = 'keep') = (target_weight_kg is null)),
  constraint profiles_target_weight_bmi
    check (round(target_weight_kg / ((height_cm / 100.0) ^ 2), 1) >= 18.5),
  -- Exactly the four keys breakfast, lunch, snack and dinner, each "HH:MM".
  constraint profiles_meal_times check (
    jsonb_typeof(meal_times) = 'object'
    and meal_times - array['breakfast', 'lunch', 'snack', 'dinner'] = '{}'::jsonb
    and coalesce(
      meal_times ->> 'breakfast' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      and meal_times ->> 'lunch' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      and meal_times ->> 'snack' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
      and meal_times ->> 'dinner' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$',
      false
    )
  ),
  -- Exactly the five reminder switches, each true or false.
  constraint profiles_reminders check (
    jsonb_typeof(reminders) = 'object'
    and reminders - array['pre_meal', 'missed_meal', 'weigh_in', 'evening', 'water'] = '{}'::jsonb
    and coalesce(
      jsonb_typeof(reminders -> 'pre_meal') = 'boolean'
      and jsonb_typeof(reminders -> 'missed_meal') = 'boolean'
      and jsonb_typeof(reminders -> 'weigh_in') = 'boolean'
      and jsonb_typeof(reminders -> 'evening') = 'boolean'
      and jsonb_typeof(reminders -> 'water') = 'boolean',
      false
    )
  )
);

create index profiles_invited_by on public.profiles (invited_by);

alter table public.profiles enable row level security;
create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke update on public.profiles from anon, authenticated;
grant update (
  display_name, obstacles, meal_times, reminders, language, units, timezone, city, theme,
  weather_motion, keep_photos, add_burned, show_health_score, tone, rating_prompted_at,
  hide_weight_in_groups, expo_push_token
) on public.profiles to authenticated;

-- consents -------------------------------------------------------------------------------------
-- Append-only; the newest row of each kind is the current state.

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  kind public.consent_kind not null,
  granted boolean not null,
  text_version text not null
);

create index consents_newest on public.consents (user_id, kind, created_at desc);

alter table public.consents enable row level security;
create policy "consents: read own" on public.consents
  for select to authenticated using (user_id = (select auth.uid()));
create policy "consents: add own" on public.consents
  for insert to authenticated with check (user_id = (select auth.uid()));

-- plans ----------------------------------------------------------------------------------------
-- Written by server functions only; a plan change sets the active plan inactive and inserts a
-- new active one.

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  start_date date not null,
  start_weight_kg numeric(4,1) not null check (start_weight_kg between 30.0 and 300.0),
  target_weight_kg numeric(4,1), -- null when keeping
  energy_need_kcal integer not null,
  deficit_kcal integer not null check (deficit_kcal between -550 and 1000), -- negative: surplus
  target_kcal integer not null,
  protein_g integer not null,
  carbs_g integer not null,
  fat_g integer not null,
  target_date date, -- null when keeping
  overridden boolean not null default false,
  active boolean not null default true,

  constraint plans_target_kcal check (target_kcal = energy_need_kcal - deficit_kcal),
  -- ponytail: sex-blind floor, the lowest minimum intake of contracts/rules.md (women 1,200 kcal);
  -- rules.ts applies the per-sex minimum before a plan is written. A trigger reading profiles.sex
  -- if the database itself must hold the per-sex minimum.
  constraint plans_minimum_intake check (deficit_kcal <= 0 or target_kcal >= 1200)
);

create unique index plans_one_active on public.plans (user_id) where active;

alter table public.plans enable row level security;
create policy "plans: read own" on public.plans
  for select to authenticated using (user_id = (select auth.uid()));

-- weigh_ins ------------------------------------------------------------------------------------

create table public.weigh_ins (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  local_date date not null,
  weight_kg numeric(4,1) not null check (weight_kg between 30.0 and 300.0),
  source text not null check (source in ('manual', 'health')),
  unique (user_id, local_date)
);

alter table public.weigh_ins enable row level security;
create policy "weigh_ins: own rows" on public.weigh_ins
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- subscriptions --------------------------------------------------------------------------------
-- One row per user, written by the store webhook function. started_at, first_amount and
-- currency come with the result guarantee (0007_guarantee).

create table public.subscriptions (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  status public.subscription_status not null default 'none',
  product text,
  expires_at timestamptz,
  cancelled boolean not null default false, -- renewal is off but the period is still running
  verified_at timestamptz -- last store confirmation; access continues for 72 hours after it
);

alter table public.subscriptions enable row level security;
create policy "subscriptions: read own" on public.subscriptions
  for select to authenticated using (user_id = (select auth.uid()));

-- ai_calls -------------------------------------------------------------------------------------
-- One row per model call (route, model, tokens, latency) for cost per user and the daily cap.
-- Written by server functions; not readable from the app.

create table public.ai_calls (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  route text not null check (route in ('plate', 'text', 'label', 'menu', 'chat', 'review')),
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  latency_ms integer not null,
  ok boolean not null,
  local_date date not null -- for the daily cap
);

create index ai_calls_daily_cap on public.ai_calls (user_id, route, local_date);

alter table public.ai_calls enable row level security; -- no policy: no access from a user session

-- onboarding_complete --------------------------------------------------------------------------
-- Sign-up in one transaction (data-model.md, State changes): the profile, the consents, the plan
-- and the first weigh-in, which is the plan's start date and weight. Called with the service role
-- by the onboarding-complete function, which has validated the answers and computed the plan with
-- rules.ts; a user session cannot call it. The arguments are rows of the tables as JSON. A user
-- who already has a profile gets the active plan back and nothing is written (D23).

create function public.onboarding_complete(
  p_user_id uuid, p_profile jsonb, p_consents jsonb, p_plan jsonb
) returns public.plans
language plpgsql
set search_path = ''
as $$
declare
  v_plan public.plans;
begin
  insert into public.profiles (
    id, display_name, sex, birth_date, height_cm, workouts, goal, target_weight_kg,
    health_conditions, language, timezone
  )
  select p_user_id, r.display_name, r.sex, r.birth_date, r.height_cm, r.workouts, r.goal,
    r.target_weight_kg, r.health_conditions, r.language, r.timezone
  from jsonb_populate_record(null::public.profiles, p_profile) r
  on conflict (id) do nothing;

  if not found then
    select * into strict v_plan from public.plans where user_id = p_user_id and active;
    return v_plan;
  end if;

  -- Asked later in context (D22): a key left out keeps the column default.
  update public.profiles p
  set (obstacles, exclusions, meal_times) =
    (select r.obstacles, r.exclusions, r.meal_times from jsonb_populate_record(p, p_profile) r)
  where p.id = p_user_id;

  insert into public.consents (user_id, kind, granted, text_version)
  select p_user_id, r.kind, r.granted, r.text_version
  from jsonb_populate_recordset(null::public.consents, p_consents) r;

  insert into public.plans (
    user_id, start_date, start_weight_kg, target_weight_kg, energy_need_kcal, deficit_kcal,
    target_kcal, protein_g, carbs_g, fat_g, target_date
  )
  select p_user_id, r.start_date, r.start_weight_kg, r.target_weight_kg, r.energy_need_kcal,
    r.deficit_kcal, r.target_kcal, r.protein_g, r.carbs_g, r.fat_g, r.target_date
  from jsonb_populate_record(null::public.plans, p_plan) r
  returning * into v_plan;

  insert into public.weigh_ins (user_id, local_date, weight_kg, source)
  values (p_user_id, v_plan.start_date, v_plan.start_weight_kg, 'manual');

  return v_plan;
end;
$$;

revoke execute on function public.onboarding_complete from public, anon, authenticated;
grant execute on function public.onboarding_complete to service_role;
