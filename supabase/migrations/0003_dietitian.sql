-- 0003_dietitian: what the dietitian remembers and says (user story 3): dietitian_notes,
-- chat_messages and the scheduled job push. Conventions as in 0001_core.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- dietitian_notes ------------------------------------------------------------------------------
-- What the dietitian concluded (pattern, action: the review function) and what the user asked it
-- to remember (preference: the chat and menu functions). Written by server functions with the
-- service role only. The user reads all of their notes and deletes one by setting deleted_at:
-- the row stays with its text emptied, and its key is not written again for 30 days (FR-045).
-- A note the server retires is deleted as a row, so its key stays free.

create table public.dietitian_notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  kind public.note_kind not null,
  -- the pattern's stable name, for example dinner_over_budget; may be null on a preference
  key text check (key ~ '^[a-z][a-z0-9_]{0,59}$'),
  text text not null, -- at most 160 characters; emptied when the user deletes the note
  evidence jsonb, -- {"count": 4, "period_days": 12}, copied from the statistics sheet
  effect jsonb check (jsonb_typeof(effect) = 'object'), -- e.g. {"menu_prefer": ["chicken"]}
  deleted_at timestamptz, -- null while active; set when the user deletes the note

  constraint dietitian_notes_key check (kind = 'preference' or key is not null),
  constraint dietitian_notes_text check (
    case when deleted_at is null then char_length(text) between 1 and 160 else text = '' end
  ),
  -- A count and a period in days, each a number of 1 or more; required on a pattern.
  constraint dietitian_notes_evidence check (
    coalesce(
      jsonb_typeof(evidence -> 'count') = 'number' and evidence -> 'count' >= '1'
      and jsonb_typeof(evidence -> 'period_days') = 'number'
      and evidence -> 'period_days' >= '1',
      false
    )
    or (evidence is null and kind <> 'pattern')
  )
);

create unique index dietitian_notes_active_key on public.dietitian_notes (user_id, key)
  where deleted_at is null;
create index dietitian_notes_user_key on public.dietitian_notes (user_id, key);

alter table public.dietitian_notes enable row level security;
create policy "dietitian_notes: read own" on public.dietitian_notes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "dietitian_notes: delete own" on public.dietitian_notes
  for update to authenticated
  using (user_id = (select auth.uid()) and deleted_at is null)
  with check (user_id = (select auth.uid()) and deleted_at is not null);
revoke update on public.dietitian_notes from anon, authenticated;
grant update (deleted_at) on public.dietitian_notes to authenticated;

-- A delete takes the server's time and empties the text; a key the user deleted less than 30
-- days ago is not written again.
create function public.dietitian_notes_delete() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.deleted_at is null and new.deleted_at is not null then
    new.deleted_at := now();
  end if;
  if new.deleted_at is not null then
    new.text := '';
  elsif tg_op = 'INSERT' and exists (
    select 1 from public.dietitian_notes n
    where n.user_id = new.user_id and n.key = new.key
      and n.deleted_at > now() - interval '30 days'
  ) then
    raise exception 'dietitian_notes.key % was deleted by the user less than 30 days ago', new.key
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger dietitian_notes_delete before insert or update on public.dietitian_notes
  for each row execute function public.dietitian_notes_delete();

-- chat_messages --------------------------------------------------------------------------------
-- The conversation with the dietitian: the user's messages, its answers, and its templated
-- messages (template names which one; slot the meal of pre_meal and missed_meal). Written by
-- server functions with the service role; the user reads their own. A templated message is
-- written once per user, day, template and slot: the index treats a null slot as one value.

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 2000),
  template text check (template in ('morning', 'pre_meal', 'missed_meal', 'evening', 'nudge')),
  local_date date not null,
  slot public.meal_slot,
  action text check (action in ('open_scan', 'open_menu', 'open_weigh_in')),

  constraint chat_messages_template_role check (template is null or role = 'assistant'),
  constraint chat_messages_action_role check (action is null or role = 'assistant'),
  constraint chat_messages_slot check (
    (slot is not null) = coalesce(template in ('pre_meal', 'missed_meal'), false)
  )
);

create unique index chat_messages_template_once
  on public.chat_messages (user_id, local_date, template, slot) nulls not distinct
  where template is not null;
create index chat_messages_history on public.chat_messages (user_id, created_at desc);

alter table public.chat_messages enable row level security;
create policy "chat_messages: read own" on public.chat_messages
  for select to authenticated using (user_id = (select auth.uid()));

-- push -----------------------------------------------------------------------------------------
-- Every day at 07:00 UTC: calls push-jobs (inactivity nudges, trial-ending reminders) with the
-- cron secret, as guard.ts expects it (Authorization: Bearer <CRON_SECRET>). The functions' base
-- URL and the secret are read from Vault when the job runs, under the names project_url and
-- cron_secret, which are set once per project outside the migrations:
--   select vault.create_secret('https://<ref>.supabase.co', 'project_url');
--   select vault.create_secret('<the CRON_SECRET of the functions>', 'cron_secret');
-- While either is missing, as in the local stack, the job sends nothing.

select cron.schedule('push', '0 7 * * *', $job$
  select net.http_post(
    url := v.url || '/functions/v1/push-jobs',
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
  where v.url is not null and v.secret is not null
$job$);
