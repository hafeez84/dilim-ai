# s8-plan-update (T128, T130)

## Follow-up (architect, after acceptance) - done
- [x] rules.ts exports maxDeficit(profile, need) and overrideFloor(profile, weightKg10, onDate)
      (= need - maxDeficit); 2 tests in rules.test.ts; plan-update uses overrideFloor (detour gone)
- [x] weigh-in: checkConsent first (403, nothing written); test step added first, failed, passes;
      mayReview no longer re-checks consent
- [x] signatures sent to architect; HTTP: floor 1590 refused / 1610 ok, weigh-in 403 with consent off
- note: `deno fmt` from the repo root uses width 80; tests must be formatted with
  `--config supabase/functions/deno.json` (weigh-in.test.ts restored from HEAD + my step)

## Done (all)
- SQL plan_update created in dev db (no reset); text sent to architect (main) for the migration;
  copy: scratchpad plan_update.sql (see report)
- supabase/tests/functions/plan-update.test.ts: written first, failed (no module), 15/15 steps pass
- supabase/functions/plan-update/{handler.ts,index.ts}; [functions.plan-update] in config.toml
- HTTP on the shared serve (no restart needed): height, override, refused override, override null,
  exclusions, heart_kidney, target+pace, keep, weight_kg refused; menu called, no errors logged
- one line with the request shapes sent to architect
- checks: deno check . ok (54 files), deno lint ok, fmt --check fails only on other builders'
  _shared/guard.test.ts and store-webhook/handler.ts, _shared tests 122 passed, plan-update 15 steps,
  all tests but store-webhook/account 23 passed (298 steps); whole folder fails type check on
  account.test.ts (other builder, in progress)

## Decisions (documents silent)
- body: either profile fields (+ `pace`) or `{override}` / `{override:null}`; strict; Body in handler.ts
- date: server's local date (localDateOf), `now` injectable for tests; weight = latest weigh-in <= date
- consent: 403 consent_required when health-data consent withdrawn (US8 sc.7)
- energy-need inputs / conditions changed: `same` of weighInOptions with the deficit of the latest
  non-overridden plan (an override ends: board 56 "yeniden hesaplanır"); restricted mode caps it
- goal/target changed, pace given, or recalculation of a keep plan while goal lose/gain: paceOptions;
  pace given -> that option; else option with the calculated deficit if offered, else recommended
- override: deficit = need - kcal; refused above largest deficit (min intake, 1000, 550 restricted,
  0 no-deficit) or surplus > 550; macros as typed, each <= the day's kcal, heart_kidney protein
  <= macros() (D54); target date from weighInOptions same when it keeps the deficit, else null
- override:null -> same with deficit of latest non-overridden plan
- plan line continues when deficit unchanged (as weigh-in); start never before active start
- menu rebuild (cron secret, background, 400 quiet) when target_kcal or protein_g changed, or
  exclusions / ramadan_mode changed
- weight on board 56 goes through weigh-in (choice same), not plan-update (api.md)
- add_burned: user writes it directly (granted column); effect = T149 (US11) in day.ts; no rule in
  rules.md -> gap, not built

## Commands
- deno test -A --config supabase/functions/deno.json supabase/tests/functions/plan-update.test.ts
- SQL in db: docker exec supabase_db_dilim-ai psql -U postgres -tAc "select proname from pg_proc where proname='plan_update'"
