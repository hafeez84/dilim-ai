# F1 evening snack (D75)

## Files changed
- `supabase/tests/fixtures/reference.ts`
  - Replaced Monday `evening_snack` in `MENU`: `"Yarım simit, çay"` (simit 50g + çay 100g) -> `"Kefir, mandalina"` (kefir 200g, 1 su bardağı + mandalina 75g, 1 adet). Both slugs exist in `data/foods/foods_tr.csv` and allow `evening_snack` (kefir 200g/100kcal, mandalina 150g portion/80kcal => 75g = 40kcal, snack = 140 kcal).
  - Removed the stale comment sentence about keeping board 32's "Yarım simit, çay" despite simit menu_slots (breakfast/snack only).
- `supabase/tests/fixtures.test.ts`
  - Updated Monday title expectation from `"Yarım simit, çay"` to `"Kefir, mandalina"`.
  - No calorie/protein numeric assertions in this test referenced the evening snack specifically; menu contract (within 5% of target kcal, >=90% protein, slot/food-list validity) is asserted generally and still passes.

## Checks (real last lines)

### `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures.test.ts`
```
running 8 tests from ./supabase/tests/fixtures.test.ts
reference fixture: the story day of board 21 ... ok (2s)
reference fixture: without the story day's meals and weigh-in ... ok (259ms)
reference fixture: with the ten days before the story day (D39) ... ok (1s)
reference fixture: the weekly review of board 36, as rules.ts computes it ... ok (832ms)
reference fixture: the review option needs the history ... ok (1ms)
reference fixture: each subscription state, as subscription_access reads it ... ok (1s)
reference fixture: the guarantee states of boards 112 to 115, read as the user ... ok (3s)
reference fixture: the menu of boards 32 and 33 meets the menu contract ... ok (471ms)

ok | 8 passed | 0 failed (9s)
```

### `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/menu.test.ts`
```
running 1 test from ./supabase/tests/functions/menu.test.ts
menu ...
  the app's first generate writes the exclusions and a ready menu (D46) ... ok (1s)
  a first menu on days already partly eaten, seafood and nuts excluded: ready (the walk of 18 December) ... ok (1s)
  heart_kidney (D62): the prompt states the protein range; a week above it is refused ... ok (784ms)
  cron generate: the row at once, a ready week that passes menuCheck ... ok (411ms)
  cron generate waits for the app's first menu (D46) ... ok (214ms)
  three changes keep the logged meals and count; the fourth is no_changes_left; a rebuild is free ... ok (627ms)
  an invalid reply is retried once with its violations ... ok (356ms)
  a reply that stays a little off is scaled, every number from the list ... ok (268ms)
  a menu that stays invalid fails: the old menu stays, no change is counted, no seafood stored ... ok (453ms)
  dislike replaces one meal, writes the note, is not counted, and the dish stays away ... ok (424ms)
  a menu stuck in preparing counts as failed after the time limit ... ok (374ms)
  settle reports the step it ended at: first, retry, scaled, failed ... ok (2ms)
  who may call what: the secret for cron and rebuild, a session for the rest ... ok (380ms)
menu ... ok (7s)

ok | 1 passed (13 steps) | 0 failed (7s)
```

### `deno fmt --check --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts`
```
Checked 1 file
```
(`deno fmt` was run on that file first; check passed after.)

## Other "Yarım simit" occurrences (NOT changed, per instructions)
- `research/data/reviews_341232718.json:3831` — app store review text (data).
- `mobile/app/(tabs)/menu.tsx:418` — mobile menu screen hardcoded sample/snack display.

## Unexpected
- None. Menu contract tests pass with the new snack (140 kcal vs prior 141 kcal); no totals/protein limit issues.
