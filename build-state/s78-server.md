# s78-server: subscriptions, guarantee, account, privacy (server)

Tasks: T115 T116 T117 T121(server) T122 T123 T124 T126 T129 T131 + D66 dev-purchase.

## Done
- 0007_guarantee.sql, 0008_privacy.sql (incl. plan_update from plan-update builder, `create or
  replace`) applied with `supabase migration up` (NO reset). rls.test.ts 172 steps pass.
- "migrations final" sent (shapes + fixture options). DO NOT reset the DB any more.
- config.ts: products (dilim_ai_yearly/monthly), currency, supportEmail null, exportDays 7
- fixtures/reference.ts: options subscription, guarantee; CLI args --name=value

- guard.ts -> rpc subscription_access; guard.test.ts grace cases rewritten (pass)
- store-webhook handler+index+config.toml block; store-webhook.test.ts 12 steps pass
- account: index.ts + stub handler (404 all) so serve runs; config.toml block
- /tmp/dilim-stub.env has DEV_PURCHASES=1, STORE_WEBHOOK_SECRET=local-dev-webhook-secret
- serve restarted (log: scratchpad/serve.log)
- tests written (failing): account.test.ts, guarantee.test.ts

- account/handler.ts full; account.test.ts + guarantee.test.ts pass (17 steps)
- templates.ts: longDate, money, trialEndingMessage

- push-jobs: trial reminder, consent hold on nudge, purge expired exports; push-jobs.test.ts pass
- rules.test.ts guarantee edges test; templates.test.ts trial text test
- MISTAKE fixed: `deno fmt` from root (80 cols) reformatted others' tests; restored from git.
  ALWAYS run fmt from supabase/functions/ or with --config supabase/functions/deno.json

## Now
- store/guarantee.md, then HTTP runs + call shapes message, then all checks
- RULE: config.toml block only together with index.ts (serve dies otherwise)

## Left
- store-webhook (handler.ts, index.ts, config.toml block) + tests/functions/store-webhook.test.ts
- account (dev-purchase, guarantee-claim, export, delete, support) + tests account.test.ts,
  guarantee.test.ts
- push-jobs trial reminder + consent hold on nudge + expired exports purge; push-jobs.test.ts
- templates.ts trialEndingMessage; rules.test.ts boundary test
- store/guarantee.md
- add DEV_PURCHASES=1 to /tmp/dilim-stub.env; restart serve; HTTP runs; send call shapes
- checks (no check.sh --db!), report

## Decisions
- grace: 72 h after later of expires_at/verified_at, only when renewal on (not cancelled);
  claim (not rejected) ends access; all in SQL subscription_access (guard, menus_due, app)
- trial reminder = chat message template trial_ending (once per account) + push, 0..2 days
  before expires_at, amount from config.products by product id
- mail: no provider chosen -> sender that sends nothing (logs); tests inject a recorder
- export: export_user() dynamic over public tables with user_id/owner_id + profiles
- unknown account action and dev-purchase without DEV_PURCHASES=1 -> 404 not_found
- claim needs first payment (first_amount) else invalid reason no_payment; no consent needed

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/rls.test.ts
- deno run -A --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=x@example.com --guarantee=claimable
- apply SQL live: docker exec -i supabase_db_dilim-ai psql -U postgres -v ON_ERROR_STOP=1 < file.sql
