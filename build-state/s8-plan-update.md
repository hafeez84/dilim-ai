# s8-plan-update (T128, T130)

## Done
- read brief + docs (decisions, spec US8, api, rules, data-model, weigh-in, menu, guard, onboarding)
- SQL plan_update created in dev db (scratchpad plan_update.sql), sent to architect (main)
- test written, failed (no module); handler.ts + index.ts written; 15/15 steps pass (--no-check:
  another builder's half-written fixtures/reference.ts has 3 unused-symbol errors)

## Now
- config.toml block, review handler, HTTP check

## Left
- HTTP check on shared serve (restart serve for a new function), one line to architect
- checks, report

## Decisions (documents silent)
- body: either profile fields (+ `pace`) or `{override}` / `{override:null}`; strict; Body in handler.ts
- date: server's local date (localDateOf), `now` injectable for tests; weight = latest weigh-in <= date
- consent: 403 consent_required when health-data consent withdrawn (US8 sc.7)
- energy-need inputs / conditions changed: `same` of weighInOptions with the deficit of the latest
  non-overridden plan (an override ends: board 56 "yeniden hesaplanır"); restricted mode caps it
- goal/target changed or pace given: paceOptions (sign-up rules); pace given -> that option; else
  the option with the calculated deficit if offered, else recommended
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
