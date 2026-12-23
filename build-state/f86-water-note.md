Now: done (f86, D140); nothing in progress
Done:
- rules.ts: export type ScaleNote, export scaleNote(plan, weightKg10, onDate, history, dietStart=plan.startDate); PARAMS earlyWaterDays 14, earlyWaterMaxKgWeek 3, slowingUntilDay 28, slowingFactor 0.6, scaleNoteMinDays 5
- rules.test.ts: 2 tests (early water, slowing): windows d=0,1,14,15,28,29; L=r; L=3.0/3.1; behind plan; no early weigh-in; no deficit; gain plan
- progress.ts weighInChoices: `note` (same history/dietStart as weighInOptions)
- weigh-in.tsx hint: rapid > note > ahead > ask
- i18n tr/en/de progress.json: weighIn.rapid replaced, earlyWater, slowing added
Decided:
- kg10 units; start weight = latest weigh-in on/before dietStart (like guarantee); E's interval from that weigh-in's date
- the 5-day minimum is PARAMS.scaleNoteMinDays (used for prev and for the early weigh-in)
- no server change: weighInOptions and its callers untouched
- tests written with the code, not run red first (time box)
Checks:
- bash scripts/check.sh -> all checks passed (139 boards 0 problems; 162/48/219 passed)
- deno test -A --quiet --config supabase/functions/deno.json supabase/tests/ -> 53 passed (413 steps)
Seen (iPhone 17e, deniz-a, Turkish): build-state/f86-shots/earlyWater.png, slowing.png beside 138/139 board PNGs
- data: deniz-a recreated by reference.ts; plan start 2026-12-14 @92.5, deficit 550; weigh-ins 12-14 92.5 (+12-21 90.9, 12-28 90.2 for slowing)
- early: /(tabs)?now=2026-12-21T08:00 then /weigh-in?kg=90.9 ; slowing: /(tabs)?now=2027-01-04T08:00 then /weigh-in?kg=89.9
Left: EN/DE screens, board 140 (rapid) on screen, Android not looked at; deniz-a's data and dev clock left as arranged
Contract line for rules.md (not written, specs/ not mine): "The scale note (D140): scaleNote gives earlyWater on days 1 to 14 of dieting when the weekly loss since the latest weigh-in at least 5 days earlier is above the plan's rate and at most 3 kg; slowing on days 15 to 28 when that loss is positive, at most 0.6 times the early weekly loss (start weight to the last weigh-in of days 5 to 14) and the total loss is at least the plan's rate times the days; the rapid-loss warning comes first."
