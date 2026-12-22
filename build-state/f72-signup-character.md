# f72 sign-up character + motion (D132, D131)

## Done
- theme/motion.ts: character (blink 3-5 s, shut 120; hop 300/6/700; drop), welcome timings, burst, planReady; easeIn, blinkAfter, burstDots
- theme/motion.test.ts: 6 new tests (written first, failed, then pass)
- components/Motion.tsx: Enter/Grow take `delay` (ms) besides `index`
- components/Character.tsx: faces from board 00, blink by itself, ref handle hop(times)/blink(); cheer()/onCheer() signal
- StepProgress: character rides fill end (right -14, top -13), hops on cheer; prop character (default true)
- Screen: prop character -> StepProgress; with progress, blocks enter staggered (Enter index)
- OptionRow/OptionTile/OptionCard: choosing an unselected option -> cheer(); tick Grow
- onboardingStore useQuestion.advance: picker questions (birth-date height weight target-weight) -> cheer(true) = next question's character hops on arrival
- (auth)/sign-up.tsx: character={false} (board 19 has none)
- app/index.tsx welcome sequence; plan-ready.tsx Cheering (grow, hop x2, burst), count-up, rows/button enter
- tsc + expo lint clean; deno mobile/src green

## Now
- done; report sent

## Left
- nothing. Gate: all checks passed (deno mobile/src 212 passed). My Metro stopped; no functions serve of mine (the running one is the demo's, untouched). Reduce Motion set back to false.

## Decisions
- hop rise scales with size (6 at 28, 12 at 56)
- blink only on idle face; none while happy
- options stagger as one block after the title (Screen-level), not per option

## Commands
- walk: maestro --device <udid> test <scratchpad>/walk.yaml (English, signed out); plan only: route /(onboarding)/pace?preset=reference then tap 'Continue with the balanced plan'
- Turkish: node scripts/app-eval.mjs 'mod("src/lib/i18n.ts").changeLanguage("tr").then(() => "tr")'
- gate: bash scripts/check.sh
- unit: deno test -A mobile/src/theme/
- SIM: welcome cold start animates (after lib/motion asks Reduce Motion at load); walk 9 questions OK (maestro $SP/walk.yaml); hop on choose + arrival hop after picker; plan-ready burst/hops/count seen
- fixed: plan-ready sequence starts after push (planReady.start 350); burst fanned left (was clipped right/top by ScrollView); dots removed only on finished burst
- frames 01-09 in build-state/f72-shots/; left: Reduce Motion frame, compare.py (Turkish), gate
- Reduce Motion frames 11, 12 (numbers final at first frame, no dots, still character); compare 10 (Turkish, boards 01 02 10 18 89)
- motion.test.ts formatted with deno fmt --config supabase/functions/deno.json (quotes of f71's lines changed too)
- seen once: after a Fast Refresh, a second plan-ready visit had no burst/hop; fixed the likely cause (dots removed only when the burst finishes); a clean second visit shows it
