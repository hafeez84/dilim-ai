# s78-server: subscriptions, guarantee, account, privacy (server)

Tasks: T115 T116 T117 T121(server) T122 T123 T124 T126 T129 T131 + D66 dev-purchase.

## State: DONE, reported to the architect (all checks green, see Commands)

## Files
- supabase/migrations/0007_guarantee.sql, 0008_privacy.sql (applied with `supabase migration up`,
  no reset; export_user cast fix applied live with docker psql, file has it)
- supabase/functions/store-webhook/{handler,index}.ts, account/{handler,index}.ts
- _shared/guard.ts (rpc subscription_access), config.ts (products, currency, supportEmail,
  exportDays), templates.ts (longDate, money, trialEndingMessage), push-jobs/handler.ts
- tests: functions/{store-webhook,account,guarantee}.test.ts, push-jobs.test.ts, rls.test.ts,
  fixtures.test.ts, fixtures/reference.ts (subscription, guarantee options, CLI), guard.test.ts,
  rules.test.ts (guarantee edges), templates.test.ts (trial text)
- supabase/config.toml blocks store-webhook, account; store/guarantee.md
- /tmp/dilim-stub.env: DEV_PURCHASES=1, STORE_WEBHOOK_SECRET=local-dev-webhook-secret

## Follow-up (done)
- dayLogs moved context.ts -> rules.ts; guaranteeStart(plans, weighIns, startedOn) added to
  rules.ts (tests first in rules.test.ts); account, context, chat/handler.ts, fixtures.test.ts
  import from rules.ts; no re-export left

- guard.ts json(): no body -> no Content-Type (204 read by supabase-js invoke); tests in
  guard.test.ts and account.test.ts (delete through functions.invoke routed to the handler)

- D70 follow-up: dev-purchase trial/purchase -> 400 after a claim; webhook logs
  "GUARANTEE: <type> for user <id> ... refund by hand" on INITIAL_PURCHASE/RENEWAL after a claim;
  store/guarantee.md sentence; tests in guarantee.test.ts and store-webhook.test.ts

## Decisions (see report)
- grace: 72 h after later of expires_at/verified_at, renewal on only; claim (not rejected) ends
  access; one SQL function subscription_access (guard, menus_due, app)
- trial reminder = chat message template trial_ending once per account + push, 0..2 days before
- mail: no provider -> nothing sent (logged); config.supportEmail null
- unknown account action and dev-purchase without DEV_PURCHASES=1 -> 404
- claim needs first payment; no consent needed for account actions

## Commands
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- deno test -A --config supabase/functions/deno.json supabase/tests/   (28 passed, 331 steps)
- python3 specs/001-ai-dietitian-app/contracts/rules_check.py; supabase db lint
- NEVER `deno fmt` from the root without --config supabase/functions/deno.json (80 cols)
