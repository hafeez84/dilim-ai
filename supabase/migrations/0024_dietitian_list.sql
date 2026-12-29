-- 0024_dietitian_list: the dietitian's list (D143, D152, D153). A user who follows a dietitian
-- photographs the list; list-read turns it into slots, options and items, matches every item to a
-- food of the shared list and computes its calories there (never the model's). The user checks and
-- confirms it; a new list replaces the confirmed one. A swap (list-swap: same exchange group,
-- energy within 10 %) is kept for the day it was chosen; the dietitian's list itself never changes.

-- The exchange group of each food (data/foods/README.md, provisional until the dietitian signs);
-- seeded by supabase/seed/foods.sql. A user's own food or a barcode product has none.
alter table public.foods
  add column exchange_group text check (exchange_group in (
    'starch', 'lean_protein', 'fatty_protein', 'milk', 'fruit', 'fat', 'free_vegetable', 'none'
  ));

-- The list's model route, beside the six of 0001 and 0017.
alter table public.ai_calls drop constraint ai_calls_route_check;
alter table public.ai_calls add constraint ai_calls_route_check
  check (route in ('plate', 'text', 'label', 'menu', 'chat', 'review', 'list'));
alter table public.ai_models drop constraint ai_models_route_check;
alter table public.ai_models add constraint ai_models_route_check
  check (route in ('plate', 'text', 'label', 'chat', 'menu', 'review', 'list'));
insert into public.ai_models (route, model) values ('list', 'nvidia/nemotron-3.5-super-vl:free');

-- dietitian_lists ------------------------------------------------------------------------------
-- One row per photographed list. `slots` is the list as list-read returns it (dietitianList.ts,
-- DietitianList.slots): slots with their times, options with their frequency, items with the text
-- as written, household amount, matched food, exchange group, multiple of the food's portion,
-- calories, fixed flag and note. `notes` are the dietitian's rules (water, sleep, tea), kept as
-- written. The photo itself is not stored.

create table public.dietitian_lists (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  week text check (char_length(week) <= 40), -- "3. hafta" as written, or null
  slots jsonb not null check (jsonb_typeof(slots) = 'array'),
  notes text[] not null default '{}',
  status text not null default 'read' check (status in ('read', 'confirmed', 'replaced')),
  confirmed_at timestamptz,
  replaced_at timestamptz,
  unique (id, user_id), -- lets list_swaps require a list of the same user
  constraint dietitian_lists_status_times check (
    (status = 'read' and confirmed_at is null and replaced_at is null)
    or (status = 'confirmed' and confirmed_at is not null and replaced_at is null)
    or (status = 'replaced' and replaced_at is not null)
  )
);

-- At most one list in force per user.
create unique index dietitian_lists_one_confirmed on public.dietitian_lists (user_id)
  where status = 'confirmed';

alter table public.dietitian_lists enable row level security;
create policy "dietitian_lists: own rows" on public.dietitian_lists
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- list_swaps -----------------------------------------------------------------------------------
-- A swap the user chose for one day: item `item` of option `option` of slot `slot` (indexes into
-- dietitian_lists.slots) is eaten as `multiple` portions of `food_id` instead.

create table public.list_swaps (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  list_id uuid not null,
  local_date date not null,
  slot smallint not null check (slot >= 0),
  option smallint not null check (option >= 0),
  item smallint not null check (item >= 0),
  food_id uuid not null references public.foods on delete cascade,
  multiple numeric(2,1) not null check (multiple in (0.5, 1)),
  foreign key (list_id, user_id) references public.dietitian_lists (id, user_id) on delete cascade,
  unique (list_id, local_date, slot, option, item)
);

create index list_swaps_day on public.list_swaps (user_id, local_date);

alter table public.list_swaps enable row level security;
create policy "list_swaps: own rows" on public.list_swaps
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
