# s5-progress-screens (builder, US5 screens T096-T101 + expo-store-review)

## Done
- read brief, docs, boards 34-38, 93, 94, 108; shapes in build-state/s45-shapes.md
- expo-store-review ~58.0.3 installed; no config plugin needed
- rebuild done once: prebuild --clean, run:ios "iPhone 17e B", simctl install+launch "iPhone 17e"
  - pbxproj: no DEVELOPMENT_TEAM; app signature adhoc, TeamIdentifier not set; both sims answer --session
  - told coordinator (SendMessage main)
- mobile/src/lib/progressView.ts (+ .test.ts, 9 tests pass): chart, lastWeek, needsConfirmation, planSegments, weekDots, ratingDue
- mobile/src/lib/progress.ts: loaders (journey, streak(p_today), badges, logged days, review), useFocusLoad, formats
- i18n progress.json tr/en/de
- NumberStepper: optional `below` prop (TextField.tsx)
- api.ts: weighIn typed call appended
- screens written: weigh-in.tsx, target-reached.tsx, weekly-review.tsx, (tabs)/progress.tsx, badges.tsx

## Now
- weight-history.tsx, then _layout routes, wirings, tsc/lint, shots

## Left
- wirings: Today streak pill -> badges, chat open_weigh_in -> weigh-in, weigh-in reminder -> weigh-in
- compare boards 34-38, 93, 94; rating request check; walk when weigh-in function served; review fixture option
- checks: tsc, expo lint, expo-doctor, deno test -A mobile/src/

## Decisions
- rating request asked when a stored review with progress is shown (board 108 links back to 36), not on close (spec US5 #9): report
- review screen waits (spinner + "Değerlendirmen hazırlanıyor", polls 3 s x 40) when no row; weigh-in goes to review unless review_status "none"
- weight deletion: no board control -> not built (report)
- "Yeni bir hedef belirle" inert (T130/T132)
- dev presets: weekly-review ?preset=board|preparing; weigh-in ?kg=85.9

## Commands
- user: deno eval --config supabase/functions/deno.json "import { createReference, signInCode } from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-b@example.com', { history: true }); console.log(await signInCode('deniz-b@example.com'));"
- DILIM_SIM="iPhone 17e B" python3 scripts/shot.py --signin deniz-b@example.com CODE
- story day: DILIM_SIM="iPhone 17e B" python3 scripts/shot.py "/?now=2026-12-28T09:00" x.png, then routes
- built app: ~/Library/Developer/Xcode/DerivedData/DilimAI-eigezpotoscndxaqnzxzsncltpuj/Build/Products/Debug-iphonesimulator/DilimAI.app
