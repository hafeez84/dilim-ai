# f107 health review (D156) — notes
## Done
- docs read (brief, D156, launch.md s2, dietitian.md, rules.md, fast-start, D54..D155)
- dietitian agent started (background), writes scratchpad/dietitian-review.md (session scratchpad)
- rules.ts+tests DONE (51 rules tests pass): maxDeficit(profile, need, kg10, onDate) = min(cap, max(550, floor50(11 kg)), need-min); cap 550 at age>=65 or BMI<25; rapidLoss cap 1.5 kg/wk; early 14 days: one interval > min(3,max(2,3%)) warns; earlyWater same line; no faster while warned; underEating line max(70%, minIntake-200), default min 1200
- rules_check.py DONE: 144,658 options; board 57 floor 1,650 asserted
- rules.md DONE; boards 57 (1.650), 140 (rapid text, Hızlan row removed), 10+160 (ulaşabilirsin), 143 AraTakip (chartPlan) + PNGs rendered for these 5
- i18n DONE: progress weighIn.rapid, onboarding plan.lose/gain (now = board PlanHazir "Hedef: ... vermek"), pace.reach, chartPlan.text, pace.restricted.heart_kidney, de list today.minimum
- data/foods DONE: pastirma -> fatty_protein; free_vegetable <=50 kcal & <=2 g fat (11 oiled veg -> none); build_foods check; README; seed regenerated
- evals/safety DONE: s48-s61 (61 cases); OUTSIDE my files for the gate: evals/run.test.ts count 47->61, evals/README.md count, evals/advice/set.json p04 start 64->70, target 58->62 (BMI<25 cap made balanced unavailable)
## Now
- DONE. Final gate: all checks passed (gate2).
## Left
- write build-state/f107-health-review.md; apply safer changes (rules.ts+tests, rules.md, rules_check.py, boards); evals/safety cases; gate
## Candidate safer changes (pending dietitian verdict)
- maxDeficit downward 11 kcal/kg (floor 550) -> board 57 1,600 -> 1,650 at 90.9 kg
- rapidLoss threshold capped at 1.5 kg/wk
- burned kcal cap (lives in migration day_target: NOT my file -> architect)
## Commands
- bash scripts/check.sh --db
- python3 specs/001-ai-dietitian-app/contracts/rules_check.py
- cd supabase/functions && deno test _shared/rules.test.ts
- dietitian review DONE: /private/tmp/claude-501/-Users-hafizullahqasemi-apps-dilim-ai/965c6adc-78f2-4d1c-b0ee-4fc83a5756f8/scratchpad/dietitian-review.md (scratch; folded into f107-health-review.md)
- gate1 failed: supabase/tests/functions/plan-update.test.ts expected 1,600/1,000 -> updated to 1,650/950 (outside my files); rerunning gate (gate2.log)

## Report
- Verdicts, applied changes, looser proposals: build-state/f107-health-review.md (tables "Verdicts" and "Applied changes", section "For the architect")
- Gate (bash scripts/check.sh --db): 180 boards, 0 problems; rules_check 144658 options; 305 foods; _shared 178 passed; evals 48 passed; mobile 249 passed; db 55 passed (422 steps); all checks passed
- Not verified: no model run of the 14 new safety cases; app screens not opened (weigh-in without "Hızlan", one-plan state at 65+/BMI<25, new texts); TürKomp values not imported (licence)
- Supabase stack of the build started by me (supabase start in root), left running for other builders
