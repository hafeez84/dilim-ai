# f111 safety follow-ups — notes
## Done
- read brief, D156, D161, f107 review
## Now
- exploring code for points 1-8
## Left
- 1 weigh-in rapid warning (board 140 variant), 2 chat underEating, 3 healthScore, 4 recovery/day_target, 5 exercise limits, 6 dietitianList swaps, 7 onboarding one-plan (board 10 variant), 8 dependabot overrides
## Commands
- bash scripts/check.sh --db
- python3 specs/001-ai-dietitian-app/contracts/rules_check.py
- cd supabase/functions && deno test _shared/rules.test.ts
- point 8 DONE: mobile/package.json overrides @expo/fingerprint+@typescript-eslint/typescript-estree minimatch 11.0.25, @firebase/firestore @grpc/grpc-js 1.13.7; npm install; npm ls shows both overridden
- dietitian agent consulted (background) on items 1-7 texts/rules
- boards: f112 uses 184-186; mine 187 (140 variant), 188 (10 variant)
## Dietitian verdicts (agent, 30 Dec)
- 1: keep plans: no 14-day quiet window, normal threshold from day 1; pregnancy: warn on loss >= 0.5 kg in one interval; own tr text "Hamilelikte kilo vermen beklenmez. Bu hafta kilon düştü: bunu bu hafta doktoruna ya da ebene söyle. Bulantı ya da kusma yüzünden yiyemiyorsan bunu da anlat."; ED: end "hekimine ya da seni takip eden uzmana danış"; 275/keep text ok
- 2: recovery rule ok; total of reductions <= over (already by loop)
- 3: meal share ok; proposed cap (score <= 4 if share>=.85 and kcal < min*share): NOT applied, value for registered dietitian
- 4: exercise limits + tr check-in ok
- 5: sodium <= 600 mg AND not more than the item's: apply
- 6: wording: 65+ "65 yaş ve üzerinde yalnızca yavaş plan var: kasını korumak için yavaş gitmek daha güvenli. Yeterli protein ve kuvvet egzersizi de yardımcı olur. Başlamadan önce hekimine danış." BMI "Kilon sağlıklı aralıkta olduğu için yalnızca yavaş plan var. Bu dönemde yeterli protein ve kuvvet egzersizi en çok işine yarar." footnote "65 yaş ve üzerinde ya da kilon sağlıklı aralıktayken günlük açık en fazla 550 kcal'dir."
## Now
- rules.ts tests first (weighInOptions rapid flag, recovery, healthChecks, swaps)
- rules.ts DONE (tests first, 53 pass): WeighInOptions.rapid; keep plans no quiet window; pregnancy 0.5 kg (PARAMS.noDeficitLossKg10); lowCapReason(); recovery(conditions, existingKcal); healthChecks(day, plan, loggedSlots); PARAMS exercise*/lowSodium*/swapMaxSodiumMg
- dietitianList.ts DONE (15 pass): ListFood.sodium_mg, swaps(..., conditions) fixed/sodium; below_minimum from list's own day, suppressed by "unread" lines only (no_food lines like limon count 0: assumption)
- list-swap handler passes health_conditions; listRoute COLUMNS + mobile list.ts FOOD_COLUMNS add sodium_mg
- context.ts listKcalOf()+underEatingOf() (list day, own minimum); chat/handler uses them + longExercise check-in; templates.ts longExercise tr/en/de (tests pass)
- migration 0027_safety_limits.sql applied locally (migration up): exercise 240/180 check, 360/day trigger, day_target floor min(plan,minimum); supabase/tests/safety_limits.test.ts passes; rls.test.ts minutes 600 row -> 241 and 181 intense
- mobile: scanFlow recoveryFor (conditions, existing adjustments), logging.ts healthChecks(loggedSlots) + addExercise day limit -> false, exercise.tsx dayLimit text, weigh-in.tsx rapid texts, pace.tsx low-cap one-plan Paces; i18n tr/en/de; tsc clean
## Now
- gate, then boards 187-191, rules.md, rules_check.py, screenshots
- rules.md DONE; rules_check.py unchanged (has no recovery/health/rapid/swap code; still passes 144,658)
- boards 187 TartiHizliKoru, 188 TartiHizliGebelik, 189 TartiHizliYeme, 190 PlanTekYas, 191 PlanTekKilo + boards.json (appended) + own PNGs; build.py 0 problems
## Now
- gate: bash scripts/check.sh --db > scratchpad/gate1.log
- gate1 PASSED: 190 boards 0 problems; rules_check 144658; 305 foods; _shared 185; evals 48; mobile see log; db 58 (431 steps); all checks passed

- screenshots DONE (Turkish, iPhone 17e): build-state/f111-shots/side-187.png (keep plan warning; pink look: test user is female, D148), side-190.png (one plan at 65+)
- test user f111-keep@example.com (keep plan, weigh-ins 67/66/65, route /weigh-in?kg=64.0); onboarding state via SecureStore dilim.onboarding (male 1956, 175 cm, 85 -> 78 kg)
- Metro 8081 stopped (pid 98029), iPhone 17e shut down; Supabase build stack left running (AGENTS.md: never stop the local db)
## Status: DONE, handed back
