# f93 onboarding build — notes
Status: started 2026-12-29. Reading docs.
Done: -
Now: reading brief, boards, existing onboarding code
Left: all steps 0-8
## Plan (decided)
- order/progress: steps list in onboardingFlow.ts STEPS (26 + sign-up 27/28); % = round((i+1)/28)
- branches: keep skips target-weight, plan-start, pace; plan-start only when pace screen shows a choice and no no-deficit reason
- 11-15 in onboarding = new (onboarding)/ routes storing answers locally; app/setup/* untouched (profile entries, return there, D142)
- answers sent at sign-up: obstacles, exclusions, meal_times (server already takes them), add_burned + onboarding_answers {source, other_apps, expert, accomplish} (migration 0022 + handler)
- ramadan toggle (13) and health connect (14): stored locally, applied after the plan is saved (saveRamadanMode / setHealthConnected)
- invite code: client checks format (codeFrom); bad format -> note under field, Geç continues; unknown code ignored by server (D87)
- D148: accent only through tokens
## Done
- step 0 tokens: season date lines, accentInkOnSelected/textMutedOnSelected/textOnChip, pills.half #92400E
- Icon.tsx: onboarding icon paths; OptionRow: icon/height/square props (icon look), AA text on selected tint
- onboardingFlow.ts: QUESTIONS = 26 barred steps, skipped(), generating, new answers; api.ts onboardingRequest sends obstacles/exclusions/meal_times/add_burned/onboarding_answers
- migration 0022_onboarding_answers.sql (column + onboarding_complete redefined); handler zod; server test step added; _shared/onboardingAnswers.test.ts (passes)
- src/components/Onboarding.tsx (Rise, Pop, Wheel, Ruler, DrawIn, ChartDot, ChartCard, SpinRing, ChoiceScreen, WeightValue)
- screens written: sex, workouts, birth-date, source, other-apps, chart-plan, height, weight, expert, goal, target-weight, health-conditions, plan-start, pace (slider + cards kept), accomplish, chart-habit, thanks, all-set, generating
## Now
- obstacles, exclusions, meal-times, burned-calories, health-sync, notifications, invite-code, plan-ready, welcome, sign-up; then i18n (tr/en/de), then photo-quicker after git pull
- all screens except photo-quicker written; welcome (index.tsx) + assets/welcome-today.png (Bugun2 rendered 2x); sign-up: progress 27/28, health+ramadan after save
- i18n tr/en/de onboarding + welcome patched (scratchpad script); i18n tests 21 pass
- NOTE reminders.json diffs are NOT mine (another builder)
## Next
- remove old tests expectations (welcomeStart.test.ts), tsc/lint, photo-quicker after pull, spec FR-160/161/SC-001, stack + sim walk
- photo-quicker built from f92's committed board (D145, three bars); spec FR-160/161/SC-001 edited
- tests: mobile/src/lib/inviteCode.test.ts (2 pass); welcomeStart.test.ts updated; flow behaviour checked once with --sloppy-imports (28 steps, progress 4..93, 96)
## Now: stack + tsc/lint + gate + simulator walk
- applied migrations with 'supabase migration up --local' (no reset: other builders share the stack); this also applied f95's 0023_move_reminder_tone.sql
- tsc clean, expo lint clean, mobile deno tests 232 pass, _shared 163 pass, onboarding-complete test 10 steps pass
- Metro started by me: `CI=1 npx expo start --port 8081` (pids via pgrep -f "expo start --port 8081"); supabase stack was ALREADY running (not mine: do not stop)
## Now: iOS build on "iPhone 17e" (npx expo run:ios --device "iPhone 17e")
- SIM walk done (maestro flows in scratchpad f93/walk*.yaml; field 151 not in XCTest tree: tapped by point). User f93-deniz-*.example.com saved: plan 2050/140/220/68 to 2027-06-03, answers {source friends, other_apps false, expert false, accomplish energy}, add_burned t, obstacles {portions}, exclusions {seafood}; ZZZZZZZZ invite ignored (invited_by null), sign-up not blocked; "ABCD-123" shows the note
## Now: compose shots, look at each, fix, recordings (chart + generating)
- 19:38 supabase stack found STOPPED by someone else; I started it (mine to stop)
- board 156 offered after save when health granted: verified (user f93-deniz5, reminders.move=true); needed an app relaunch, HMR had kept the old sign-up
- fixed: easing made in render restarted Pop (generating ticks never showed); wheels off by one after placing (guarded); ruler blank until scrolled (placed off-and-back; no contentOffset prop)
- recordings: build-state/f93-shots/rec-chart-plan.mp4, rec-generating.mp4
## Now: gate check.sh --db (stack is mine since I restarted it)
- GATE: bash scripts/check.sh --db -> all checks passed (179 boards 0 problems; _shared 163; evals 48; mobile 232; supabase/tests 54 (414 steps))
- variants 84-87, 89 shot (build-state/f93-shots/84..89)
- stopped: Metro (mine), simulator iPhone 17e, supabase stack (mine since restart)
## Status: DONE, not committed (architect commits with f95)
