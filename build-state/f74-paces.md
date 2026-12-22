# f74 paces (D134)
## Done
- read AGENTS, builder brief, D134, contract diff, boards diff
- mobile imports rules via re-export `mobile/src/lib/rules.ts` (one file, nothing to sync)
- callers of paceForDeficit: rules.ts option(), context.ts:483, mobile dietitian-notes.tsx:122, profile/index.tsx:50
- no migration stores pace name (plans store deficit_kcal only) -- recheck before end
- tests first: rules.test.ts 7 failed before impl; rules.ts done (46 passed)
- callers pass restricted: context.ts, dietitian-notes.tsx, profile/index.tsx
- DB tests updated: reference.ts pace slow, onboarding-complete.test, plan-update.test (balanced 750 cases), context.test
- evals: base pace slow in 4 sets, explicit renames keep every deficit (except p17/m10: 275 gone -> slow 550, 2,000 kcal); evals 42 passed
- server: deno check ok, lint ok, _shared 154 passed (context.test weigh-in step: 750 -> balanced)
- mobile: (onboarding)/_layout.tsx presets (deniz slow, restricted balanced), dev/components.tsx board 10 copy; tsc ok, lint ok
- mobile deno tests: 213 passed, 2 failed = welcomeStart.test.ts (f73's work in progress, not mine)
- point 3 list collected (in report)
- sim "iPhone 17e B" walked with maestro (flows in session scratchpad): Deniz -> 93/124/168 days, 25 Mar/25 Apr/8 Jun 2027 (phone date 22 Dec = boards +5), 1,600/1,850/2,050, balanced preselected+Önerilen; tapped Yavaş -> button "Yavaş planla devam et"; hypertension -> Dengeli 168 / Yavaş 336 (23 Kasım 2027), old names
- shots: build-state/f74-shots/pace-deniz.png, pace-restricted.png
- gate --db run once: 1 DB failure (onboarding-complete heart_kidney sent pace slow = restricted 275) -> fixed with pace balanced
- weather refresh after reset: {"refreshed":81,"failed":[]}
- then without a second reset: scripts/check.sh "all checks passed"; supabase/tests 52 passed (395 steps) 0 failed
## Now
- done; report sent
## Left
- rules.ts; callers; fixtures (reference.ts REFERENCE.pace balanced->slow, onboarding-complete.test, plan-update.test, context.test, evals sets);
  mobile (onboarding)/_layout.tsx presets deniz pace slow; gate --db (once, near end) + weather refresh; sim "iPhone 17e B"
## Decisions
- PARAMS.restrictedPaceKcal {slow 275, balanced 550}
- edge-value option tests via older man 170 cm (needs 2000/2050/2200/2250/2300 -> largest 500/550/700/750/800)
## Commands
- deno test --config supabase/functions/deno.json supabase/functions/_shared/rules.test.ts
