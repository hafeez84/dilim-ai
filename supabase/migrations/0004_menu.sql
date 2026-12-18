-- 0004_menu: the weekly menu (user story 4): weekly_menus, menu_meals, the reference of
-- meals.menu_meal_id, and the scheduled job menus. Conventions as in 0001_core.

-- weekly_menus ---------------------------------------------------------------------------------
-- One menu per user and week (Monday to Sunday). Written by the menu function with the service
-- role: generate (the app's first menu, D46, and cron's weekly one), change (changes_used counts
-- the three changes of the week), rebuild and dislike (not counted). The app reads status while
-- the menu is being prepared.

create table public.weekly_menus (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1), -- a Monday
  target_kcal integer not null, -- the plan's target when built
  changes_used smallint not null default 0 check (changes_used between 0 and 3),
  status text not null default 'preparing' check (status in ('preparing', 'ready', 'failed')),
  -- set by the menu function on every change of the row: a menu preparing for longer than the
  -- function's limit counts as failed
  updated_at timestamptz not null default now(),
  unique (user_id, week_start),
  unique (id, user_id) -- lets menu_meals require a menu of the same user
);

alter table public.weekly_menus enable row level security;
create policy "weekly_menus: read own" on public.weekly_menus
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.weekly_menus from anon, authenticated;

-- menu_meals -----------------------------------------------------------------------------------
-- One meal of a menu per day and slot; items are the WeekMenu items of contracts/agent.md, kcal
-- their sum. A change or rebuild replaces the meals not yet logged (an upsert on menu_id, day and
-- slot does it in one statement); a logged meal keeps its menu_meal_id. The title becomes
-- meals.title when the meal is logged from the menu, so it has the same 1 to 80 characters.

create table public.menu_meals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  menu_id uuid not null,
  day date not null, -- inside the menu's week (trigger below)
  slot public.meal_slot not null,
  title text not null check (char_length(title) between 1 and 80),
  -- [{food_id, name, portion_label, grams, kcal, protein_g, carbs_g, fat_g}]
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  kcal integer not null check (kcal >= 0), -- the sum of the items
  note text check (char_length(note) <= 200), -- the dietitian's cooking note

  foreign key (menu_id, user_id) references public.weekly_menus (id, user_id) on delete cascade,
  unique (menu_id, day, slot),
  unique (id, user_id) -- lets meals require a menu meal of the same user
);

alter table public.menu_meals enable row level security;
create policy "menu_meals: read own" on public.menu_meals
  for select to authenticated using (user_id = (select auth.uid()));
-- Refused before the trigger below runs, which as the caller cannot see another user's menu.
revoke insert, update, delete on public.menu_meals from anon, authenticated;

create function public.menu_meals_day() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.weekly_menus w
    where w.id = new.menu_id and new.day between w.week_start and w.week_start + 6
  ) then
    raise exception 'menu_meals.day % is not inside the week of its menu', new.day
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger menu_meals_day before insert or update of day, menu_id on public.menu_meals
  for each row execute function public.menu_meals_day();

-- meals.menu_meal_id ---------------------------------------------------------------------------
-- A meal logged from the menu refers to its menu meal, of the same user. Replacing or deleting
-- the menu meal (a change, a rebuild, a dislike, a deleted menu) only clears the reference: the
-- logged meal stays.

alter table public.meals
  add foreign key (menu_meal_id, user_id) references public.menu_meals (id, user_id)
  on delete set null (menu_meal_id);

create index meals_menu_meal on public.meals (menu_meal_id);

-- menus_due ------------------------------------------------------------------------------------
-- Who gets next week's menu from the job below: users who already have a menu (the first one is
-- asked for by the app, D46), none for the week after p_now's UTC week, and who would pass the
-- menu function's checks before an AI call: newest health-data consent granted and a trial or
-- subscription active as guard.ts reads it. Without these, a user the function refuses would
-- keep no menu and be picked again on every run. Service role only.
-- ponytail: the grace of 72 hours copies config.ts subscriptionGraceHours; read it from a table
-- if it ever becomes configurable at run time.

create function public.menus_due(p_now timestamptz default now())
returns table (user_id uuid, week_start date)
language sql
stable
set search_path = ''
as $$
  select p.id, n.week_start
  from public.profiles p
  cross join (select date_trunc('week', p_now at time zone 'UTC')::date + 7 as week_start) n
  where exists (
      select 1 from public.weekly_menus w where w.user_id = p.id and w.week_start < n.week_start
    )
    and not exists (
      select 1 from public.weekly_menus w where w.user_id = p.id and w.week_start = n.week_start
    )
    and coalesce((
      select c.granted from public.consents c
      where c.user_id = p.id and c.kind = 'health_data'
      order by c.created_at desc
      limit 1
    ), false)
    and exists (
      select 1 from public.subscriptions s
      where s.user_id = p.id and s.status in ('trial', 'active')
        and (p_now < s.expires_at or p_now < s.verified_at + interval '72 hours')
    )
  order by p.id;
$$;

revoke execute on function public.menus_due from public, anon, authenticated;
grant execute on function public.menus_due to service_role;

-- menus ----------------------------------------------------------------------------------------
-- Sunday from 21:00 UTC (midnight in Istanbul) every 10 minutes: calls menu (generate) for up to
-- 200 users of menus_due, with the cron secret, as 0003_dietitian's job push does (same Vault
-- names; while either is missing, as in the local stack, nothing is sent). The menu function
-- writes the weekly_menus row of that week when it accepts the call, so the next run takes the
-- next 200 users.
-- ponytail: 18 runs of 200 reach 3,600 users by 23:50 UTC; widen the hours or the batch beyond.

select cron.schedule('menus', '*/10 21-23 * * 0', $job$
  select net.http_post(
    url := v.url || '/functions/v1/menu',
    body := jsonb_build_object(
      'action', 'generate', 'user_id', d.user_id, 'week_start', d.week_start
    ),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v.secret
    ),
    timeout_milliseconds := 60000
  )
  from (
    select
      (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') as url,
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret') as secret
  ) v
  cross join (select * from public.menus_due() limit 200) d
  where v.url is not null and v.secret is not null
$job$);
