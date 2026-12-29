-- 0023_move_reminder_tone: the move reminder (D146) and the tone of the reminders (D147), both set
-- on board 58 next to the other reminder switches.
--
-- profiles.reminders may hold a sixth switch, `move`, off by default; a row without it reads as off,
-- so the writers of the five earlier switches keep working.
-- profiles.notification_tone: "Bana göre" (personal: the women's or men's wording from board 02's
-- answer) or "Nötr" (neutral). Not `tone`, which is the dietitian's tone in chat (board 59).

alter table public.profiles drop constraint profiles_reminders;
alter table public.profiles add constraint profiles_reminders check (
  jsonb_typeof(reminders) = 'object'
  and reminders - array['pre_meal', 'missed_meal', 'weigh_in', 'evening', 'water', 'move'] = '{}'::jsonb
  and coalesce(
    jsonb_typeof(reminders -> 'pre_meal') = 'boolean'
    and jsonb_typeof(reminders -> 'missed_meal') = 'boolean'
    and jsonb_typeof(reminders -> 'weigh_in') = 'boolean'
    and jsonb_typeof(reminders -> 'evening') = 'boolean'
    and jsonb_typeof(reminders -> 'water') = 'boolean'
    and coalesce(jsonb_typeof(reminders -> 'move') = 'boolean', true),
    false
  )
);
alter table public.profiles alter column reminders set default
  '{"pre_meal": true, "missed_meal": true, "weigh_in": true, "evening": true, "water": false, "move": false}';

alter table public.profiles
  add column notification_tone text not null default 'personal'
    check (notification_tone in ('personal', 'neutral'));
grant update (notification_tone) on public.profiles to authenticated;
