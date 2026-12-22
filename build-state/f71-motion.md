# f71 motion (D131)

## Done
- theme/motion.ts + motion.test.ts (6 tests pass)
- lib/motion.ts: useReduceMotion now one module store (asked once), useTween (rAF; exact end; instant when reduced)
- components/Motion.tsx: Pressable (drop-in), Enter, Grow, Pulse + placeholder style
- a: Button Card MealRow RoundButton OptionRow (+ inline Pressables of Today, advice, menu, progress)
- b: CalorieSummary, MacroBars tween; Today cards Enter; meal rows Enter; TodayLoading skeleton
- c: StepProgress tween from last value
- d: advice rows Enter staggered, chip Grow
- e: Toast tick Grow
- f: progress tab: weight line draws in (dash offset), points appear as reached; target bar Fill tween
- g: MenuLoading skeleton
- tsc, expo lint, deno test mobile/src (206 pass)

## Now
- simulator check (Metro 8081, iPhone 17e); user f71-motion@example.com (fixture --history --menu)
- SEEN: Today cold start (skeleton 1 frame, ring sweeps, numbers count, list enters), ring down/up after dinner moved off/on today (psql update of local_date), menu skeleton
- SEEN: sign-up bar 11->100 (dev/components?show=base then show=plan), advice rows staggered + chips grow (/scan/advice?preset=board), toast tick grows (dev/components?show=toast), progress chart draws in, Reduce Motion on: Today complete at first frame; setting put back to 0
- fixed: ring/bar share tweened on its own (ratio of two rising numbers stayed constant)

## Left
- nothing; report sent. Gate: all checks passed (deno mobile/src 206 passed). Metro + functions serve stopped.
## Left (old plan, done)
- lib/motion.ts: useReduceMotion cached once (module store), useTween (rAF, ends exact)
- components/Motion.tsx: Pressable (drop-in, press scale), Enter, Grow, Pulse
- apply a: Button Card MealRow RoundButton OptionRow
- b: CalorieSummary, MacroBars (tween), Today cards Enter, Today skeleton
- c: StepProgress (tween from last value)
- d: scan/advice items Enter + chip Grow
- e: Toast tick Grow
- f: progress tab WeightChart line draw-in
- g: skeleton Today + menu; plate result has no spinner (board 23 analysing is its loading state)
- simulator video, gate

## Decisions
- tests are deno (no jest in app): pure parts in theme/motion.ts (no RN import)
- wrapper named `Pressable` so accessibility.test.ts rules (tag === "Pressable") still check it
- Reduce Motion: press = opacity only (no scale), enter/grow at end state, tween returns target, pulse static
- placeholders hidden from screen readers (as the empty canvas before); no new copy
- Today has no water display (water is on day detail board 54 as text): n/a

## Commands
- gate: bash scripts/check.sh
- unit: deno test -A mobile/src/theme/
- running (mine): metro pid 67396 (port 8081), functions serve pid 67397; logs in scratchpad metro.log/functions.log
