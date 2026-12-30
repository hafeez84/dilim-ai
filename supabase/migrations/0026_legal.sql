-- 0026_legal: what the legal review requires in the database (D160; legal/tr/*.md). Conventions as
-- in 0001_core.

-- consents: two more kinds -----------------------------------------------------------------------
-- `analytics`: the switch "Kullanım istatistikleri" on board 64 (D157), off until the user turns it
-- on (KVKK cookie guide: analytics needs explicit consent), recorded with its text version.
-- `renewal`: the user confirmed the coming renewal of a yearly subscription on Today's renewal card
-- (TKHK art. 52(3), legal/tr/subscription-terms.md 4); a renewal without one is refunded on request.

alter type public.consent_kind add value if not exists 'analytics';
alter type public.consent_kind add value if not exists 'renewal';

-- chat_messages: the renewal reminder ------------------------------------------------------------
-- D160 (1): push-jobs writes it to the chat 30 and 7 days before a yearly renewal and pushes it, as
-- it does the trial-ending reminder (0007_guarantee).

alter table public.chat_messages drop constraint chat_messages_template_check;
alter table public.chat_messages add constraint chat_messages_template_check check (
  template in ('morning', 'pre_meal', 'missed_meal', 'evening', 'nudge', 'trial_ending', 'renewal')
);

-- retention ------------------------------------------------------------------------------------
-- D160 (5), legal/tr/privacy-notice.md 5: support messages are kept 2 years, ai_calls 1 year, a
-- dietitian's list 12 months after a newer one replaced it (its swaps go with it, on delete
-- cascade). The list's photo is never stored on the server (0024), so there is no file to remove.
-- Called by the daily cron job below; the service role may call it (tests). Returns the counts.

create function public.retention_sweep(p_now timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_support integer;
  v_ai_calls integer;
  v_lists integer;
begin
  delete from public.support_messages where created_at < p_now - interval '2 years';
  get diagnostics v_support = row_count;
  delete from public.ai_calls where created_at < p_now - interval '1 year';
  get diagnostics v_ai_calls = row_count;
  delete from public.dietitian_lists
  where status = 'replaced' and replaced_at < p_now - interval '12 months';
  get diagnostics v_lists = row_count;
  return jsonb_build_object(
    'support_messages', v_support, 'ai_calls', v_ai_calls, 'dietitian_lists', v_lists
  );
end;
$$;

revoke execute on function public.retention_sweep from public, anon, authenticated;
grant execute on function public.retention_sweep to service_role;

-- Every day at 03:30 UTC, beside the jobs of 0003_dietitian (push) and 0009_reference (weather).
select cron.schedule('retention', '30 3 * * *', $job$ select public.retention_sweep(now()); $job$);
