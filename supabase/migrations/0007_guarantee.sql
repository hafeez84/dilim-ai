-- 0007_guarantee: the subscription and the result guarantee (user story 7): the columns of
-- subscriptions the guarantee needs (started_at, first_amount, currency), guarantee_claims, the
-- one place that says whether a user's trial or subscription gives access (subscription_access,
-- read by guard.ts, menus_due and the app), and the chat's trial-ending reminder. Conventions as in
-- 0001_core. subscriptions is written by the store-webhook function (and, on this machine only,
-- by the development purchase of D66 through the same code), guarantee_claims by account.

-- subscriptions --------------------------------------------------------------------------------
-- started_at: when the trial or first period began, day 1 of the guarantee (FR-183); set by the
-- first store event and never moved. first_amount and currency: the first payment as the store
-- reported it, the amount a guarantee claim refunds; set by the first paid event.

alter table public.subscriptions
  add column started_at timestamptz,
  add column first_amount numeric(8,2) check (first_amount > 0),
  add column currency text check (currency ~ '^[A-Z]{3}$'),
  add constraint subscriptions_first_payment check ((first_amount is null) = (currency is null));

-- guarantee_claims -----------------------------------------------------------------------------
-- One claim per person (FR-185), written by the account function after it has recomputed
-- rules.ts `guarantee` and found it claimable. The store is asked first; if it has not refunded
-- within 14 days the publisher pays directly (store/guarantee.md) and sets the status by hand.
-- resolved_at is set exactly when the claim leaves `requested`.

create table public.guarantee_claims (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null unique references auth.users on delete cascade,
  started_on date not null, -- day 1 of the guarantee period
  amount numeric(8,2) not null check (amount > 0), -- the first payment
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'requested'
    check (status in ('requested', 'refunded_by_store', 'paid_directly', 'rejected')),
  resolved_at timestamptz,
  constraint guarantee_claims_resolved check ((resolved_at is null) = (status = 'requested'))
);

alter table public.guarantee_claims enable row level security;
create policy "guarantee_claims: read own" on public.guarantee_claims
  for select to authenticated using (user_id = (select auth.uid()));

-- subscription_access --------------------------------------------------------------------------
-- What a user's trial or subscription allows at p_now (contracts/api.md, Common rules; FR-165,
-- FR-166, FR-185), one of:
--   active   the trial or paid period runs (until expires_at, also when renewal is off);
--   grace    the period has ended while a renewal was expected (renewal on) and the store has
--            not confirmed the renewal or the end yet: full access for 72 hours after the later
--            of expires_at and verified_at, the last store confirmation. With no known period end
--            the 72 hours run from verified_at. The app shows board 106 in this state;
--   claimed  a guarantee claim (not rejected) ended the paid features (FR-185);
--   none     no trial or subscription gives access.
-- The paid features need active or grace. Security invoker: a user session reads only its own
-- rows, so for anyone else's id it answers none; the service role reads every row.
-- ponytail: the 72 hours copy config.ts subscriptionGraceHours (rules.ts PARAMS); guard.test.ts
-- checks both agree.

create function public.subscription_access(
  p_user_id uuid default auth.uid(), p_now timestamptz default now()
) returns text
language sql
stable
set search_path = ''
as $$
  select case
    when exists (
      select 1 from public.guarantee_claims g
      where g.user_id = p_user_id and g.status <> 'rejected'
    ) then 'claimed'
    when s.status in ('trial', 'active') and p_now < s.expires_at then 'active'
    when s.status in ('trial', 'active') and not s.cancelled
      and p_now < greatest(s.expires_at, s.verified_at) + interval '72 hours' then 'grace'
    else 'none'
  end
  from (select) one
  left join public.subscriptions s on s.user_id = p_user_id;
$$;

revoke execute on function public.subscription_access from public, anon;
grant execute on function public.subscription_access to authenticated, service_role;

-- menus_due ------------------------------------------------------------------------------------
-- As in 0004_menu, with the subscription check of subscription_access instead of its own copy,
-- so a user whose claim ended the paid features no longer gets a weekly menu.

create or replace function public.menus_due(p_now timestamptz default now())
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
    and public.subscription_access(p.id, p_now) in ('active', 'grace')
  order by p.id;
$$;

-- chat_messages: the trial-ending reminder -----------------------------------------------------
-- FR-083: the reminder before the first charge (board 20: "Deneme bitmeden 2 gün önce haber
-- veririm") is the dietitian's message in the chat, written once per account by push-jobs, and
-- pushed to a phone with a token, as the nudge is (D43).

alter table public.chat_messages drop constraint chat_messages_template_check;
alter table public.chat_messages add constraint chat_messages_template_check check (
  template in ('morning', 'pre_meal', 'missed_meal', 'evening', 'nudge', 'trial_ending')
);
