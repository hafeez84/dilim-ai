# f89 notes
- started: tokens.ts first, then colour grep, accentInk swaps, status bar, widget, shots
- tokens, accentInk swap, ink tokens, tints, camera tokens, widget files, config userInterfaceStyle=light DONE. next: card shadow on other card-like surfaces, tests, stack+shots, native Info.plist/colors.xml (ignored dirs)
- iOS simulators UNAVAILABLE (Xcode 27.3, no iOS runtime). Using Android emulator Dilim_AI_Pixel for shots. Started: supabase, emulator, Metro (stop at end)
- Android shots: welcome, question done (scratch helper go.sh). waiting supabase start for authed screens + gate
- stack up (supabase, fn serve w/ stub env, Metro). gate: all steps pass EXCEPT supabase/tests review.test.ts 'a user reviews their own last week' (weight_change_kg null vs -0.6; date-dependent fixture, today=29 Dec; not mine). test user deniz-f89@example.com. shots: today done
- final gate rerun after all edits next; then stop stack

## Done (f89), NOT committed (commit/push was refused by the permission classifier)
Files: mobile/src/theme/tokens.ts (light palette, accentInk, selectedLine, ink/tint/camera/fibre/disabled tokens, cardShadow), mobile/src/theme/seasons/Winter.tsx, mobile/src/components/* (Card, Button, Sheet, ConfirmDialog, ContentMenu, GroupMenu, FoodParts, ListRow, TabBar, TextField, OptionRow ...), mobile/app/** (colour only; app/_layout.tsx adds RN StatusBar dark-content), mobile/app.config.ts (userInterfaceStyle light), mobile/targets/widget/*.tsx.
Hard-coded colours that stay: widget files (runtime cannot import tokens; values copied), seasons Spring RAIN / Autumn AMBER, DEEP / Winter SNOW (artwork), scan/tips.tsx ADANA svg (drawing), tokens.ts cardShadow shadowColor.
Gate: design 152 boards 0 problems; rules 162/48/219 pass; tsc + expo lint clean; mobile deno tests pass; supabase tests 52 passed (412 steps), 1 failed: review.test.ts "a user reviews their own last week" (weight_change_kg null vs -0.6; fixture weigh-in vs today 29 Dec; not colour related).
Shots: build-state/f89-shots/ (Android emulator Dilim_AI_Pixel; no iOS runtime in Xcode 27.3).
Not verified: iOS, real widgets, Android nav-bar icons, other seasons live, phones in dark mode.
Stack stopped (Metro, functions serve, supabase, emulator).
