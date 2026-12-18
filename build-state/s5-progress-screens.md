# s5-progress-screens (builder, US5 screens T096-T101 + expo-store-review)

## Done (all)
- expo-store-review ~58.0.3; rebuild once (prebuild --clean, run:ios "iPhone 17e B", simctl install+launch "iPhone 17e"); no DEVELOPMENT_TEAM, adhoc signature
- mobile/src/lib/progressView.ts (+ test, 8 tests): chart, planSegments, lastWeek, needsConfirmation, weekDots(monday,...), ratingDue
- mobile/src/lib/progress.ts: loaders, useFocusLoad, formats; week start = rules.mondayOf (D51)
- screens: weigh-in, target-reached, weekly-review (+ rating request), (tabs)/progress, badges, weight-history
- i18n progress.json tr/en/de; NumberStepper `below`; api.ts weighIn (target_reached, review_status preparing|none)
- wirings: Today streak pill -> /badges, chat open_weigh_in -> /weigh-in, weigh-in reminder -> /weigh-in; _layout routes
- compared boards 34-38, 93, 94 (side pictures in scratchpad verify/us5-progress/); walk done against weigh-in function
- checks: tsc, expo lint, expo-doctor 20/20, deno test mobile/src 54 passed

## Left
- nothing in the package; report sent

## Decisions (in the report)
- rating request asked when a stored review with progress is shown (board 108 links back to 36), not on close
- review screen waits (spinner, "Değerlendirmen hazırlanıyor", polls 3 s x 40); weigh-in goes to review when review_status preparing or last week's review exists, else back
- arrival on progress = weighInOptions(...).same.targetDate from the latest weigh-in
- weight deletion not built (no board control); "Yeni bir hedef belirle" inert (T130/T132)
- dev presets: weekly-review ?preset=board|preparing; weigh-in ?kg=85.9

## Commands
- user: deno eval --config supabase/functions/deno.json "import { createReference, signInCode } from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-b@example.com', { history: true, review: true }); console.log(await signInCode('deniz-b@example.com'));"
- DILIM_SIM="iPhone 17e B" python3 scripts/shot.py --signin deniz-b@example.com CODE
- story day: DILIM_SIM="iPhone 17e B" python3 scripts/shot.py "/?now=2026-12-28T09:00" x.png, then /progress, /weigh-in, /weekly-review, /badges, /weight-history, /target-reached
- Maestro flows: scratchpad verify/us5-progress/flows/*.yaml (device 2AF2873A-BC9B-4297-8C52-4ADBE803889E)

## Follow-up package (coordinator, after report)
1. rating request on LEAVING weekly-review (buttons or back gesture), once per visit, FR-177 rule
2. weigh-in delete (D55): board 118 TartiSil (copy board 117 OgunSil), board 38 rows link (not first), boards.json, build.py (+ --png);
   0005_progress.sql delete policy (not earliest) + grant, apply live + notify pgrst; rls.test.ts steps first; app delete in weight-history; tr/en/de
   checks + deno test -A --quiet --no-check --config supabase/functions/deno.json supabase/tests/rls.test.ts
### Done (follow-up)
- rating request on unmount of weekly-review (buttons use router.dismissTo; navigate pushed a 2nd tabs copy); walked: button + swipe prompt over progress, none on open, none within 90 days
- board 118 TartiSil + board 38 rows link (not first); boards.json; build.py 0 problems; --png 118 looked at
- 0005: function first_weigh_in() (security definer, own rows) + restrictive delete policy; applied live + notify pgrst; rls steps (136 pass)
- weight-history delete with ConfirmDialog; tr/en/de; walked delete of 28 Dec
- _layout: setup/exclusions and menu/[mealId] in planSaved guard; checked signed out -> welcome, signed in -> open
