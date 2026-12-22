-- 0019_chat_tools: the dietitian acts from the chat (decisions.md D136, step 1; contracts/agent.md,
-- chat; board 137). Applied with `supabase migration up`. Conventions as in 0001_core.
--
-- meal_proposals holds what propose_meal stored: a meal of today the user has not logged yet. The
-- user's tap on "Kaydet" logs it through log_meal_proposal; a new proposal replaces the open one;
-- it lapses at the end of its day. chat_messages points to the proposal of an answer and says how
-- many glasses of water log_water added, so the app draws the card and the chip from the history.

alter type public.meal_source add value if not exists 'chat';

-- meal_proposals -------------------------------------------------------------------------------
-- Written by the chat function with the service role; the user reads their own and logs one with
-- log_meal_proposal. `items` are meal_items rows without user and meal (food list values times
-- the portions, as the app's itemRow scales them); `kcal` is their sum. state: open (no tap yet),
-- logged (meal_id is the meal), replaced (a newer proposal took its place).

create table public.meal_proposals (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  local_date date not null,
  slot public.meal_slot not null,
  title text not null check (char_length(title) between 1 and 80),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 6),
  kcal integer not null check (kcal >= 0),
  state text not null default 'open' check (state in ('open', 'logged', 'replaced')),
  meal_id uuid references public.meals on delete set null -- null again when the meal is deleted
);

-- One open proposal per user.
create unique index meal_proposals_open on public.meal_proposals (user_id) where state = 'open';

alter table public.meal_proposals enable row level security;
create policy "meal_proposals: read own" on public.meal_proposals
  for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.meal_proposals from anon, authenticated;

-- chat_messages: the new buttons, the proposal and the water of an answer ----------------------

alter table public.chat_messages drop constraint chat_messages_action_check;
alter table public.chat_messages add constraint chat_messages_action_check check (
  action in ('open_scan', 'open_menu', 'open_weigh_in', 'open_plan', 'open_add')
);
alter table public.chat_messages
  add column proposal_id uuid references public.meal_proposals on delete set null,
  add column water_glasses smallint check (water_glasses between 1 and 4),
  add constraint chat_messages_tools_role check (
    (proposal_id is null and water_glasses is null) or role = 'assistant'
  );

-- log_meal_proposal ----------------------------------------------------------------------------
-- "Kaydet" on board 137: logs the caller's open proposal as a meal of its day, source chat, with
-- the stored items, as the app's entry from the food search writes them (foods.ts logPortion), in
-- one transaction. The proposal is claimed first, so a second tap or a replayed request logs
-- nothing. p_local_date is the user's date now, p_eaten_at the moment, both from the phone as for
-- every meal it logs. Returns logged, or why nothing was logged: used (logged before), replaced,
-- lapsed (its day is over) or not_found (no such proposal of the caller).

create function public.log_meal_proposal(p_proposal uuid, p_local_date date, p_eaten_at timestamptz)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_proposal public.meal_proposals;
  v_meal uuid;
begin
  update public.meal_proposals set state = 'logged'
  where id = p_proposal and user_id = v_user and state = 'open' and local_date = p_local_date
  returning * into v_proposal;
  if not found then
    select * into v_proposal from public.meal_proposals where id = p_proposal and user_id = v_user;
    if not found then return 'not_found'; end if;
    return case v_proposal.state
      when 'logged' then 'used'
      when 'replaced' then 'replaced'
      else 'lapsed'
    end;
  end if;

  insert into public.meals (user_id, local_date, eaten_at, slot, source, title)
  values (v_user, v_proposal.local_date, p_eaten_at, v_proposal.slot, 'chat', v_proposal.title)
  returning id into v_meal;
  insert into public.meal_items (
    user_id, meal_id, food_id, name, portion_label, grams, category, kcal, protein_g, carbs_g,
    fat_g, fiber_g, sugar_g, sodium_mg, eaten_fraction, estimated
  )
  select v_user, v_meal, i.food_id, i.name, i.portion_label, i.grams, i.category, i.kcal,
    i.protein_g, i.carbs_g, i.fat_g, i.fiber_g, i.sugar_g, i.sodium_mg, 1, false
  from jsonb_populate_recordset(null::public.meal_items, v_proposal.items) i;
  update public.meal_proposals set meal_id = v_meal where id = p_proposal;
  return 'logged';
end;
$$;

revoke execute on function public.log_meal_proposal from public, anon;
grant execute on function public.log_meal_proposal to authenticated;
