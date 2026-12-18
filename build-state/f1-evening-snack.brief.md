You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. This is a small, exact change; do only what is written here, touch no other file, do not commit, do not reset the database.

## The change

The reference menu of the test fixture has an evening snack that breaks the app's own serving-slot rule: Monday's evening snack is half a simit with tea, but the food list (`data/foods/foods_tr.csv`, column `menu_slots`) offers simit for breakfast and snacks only. Decision D75 replaces it with a snack the food list offers for the evening.

1. In `supabase/tests/fixtures/reference.ts`, in the `MENU` constant, Monday's meal with slot `"evening_snack"` currently reads:

   ```ts
   mm(
     "evening_snack",
     "Yarım simit, çay",
     "Simidin yarısını ayır, çayı şekersiz iç.",
     ["simit", 50, "yarım"],
     ["cay", 100, "1 çay bardağı"],
   ),
   ```

   Replace it with:

   ```ts
   mm(
     "evening_snack",
     "Kefir, mandalina",
     "Kefiri soğuk iç; mandalina tatlı isteğini bastırır.",
     ["kefir", 200, "1 su bardağı"],
     ["mandalina", 75, "1 adet"],
   ),
   ```

   Both slugs exist in the food list and both allow `evening_snack`.

2. In the same file, the comment above `MENU` (about line 450) says that board 32's "Yarım simit, çay" is kept as the evening snack although the food list offers simit for breakfast and snacks only. Remove that sentence so the comment is true again; keep the rest of the comment.

3. `supabase/tests/fixtures.test.ts` (about line 434) expects the title `"Yarım simit, çay"`. Change the expectation to `"Kefir, mandalina"`. If the same test file states Monday's calories or the evening snack's calories as numbers, recompute them from the food list (kefir 100 kcal per 200 g, mandalina 80 kcal per 150 g, so 75 g is 40 kcal: the snack is 140 kcal) and change only those numbers. Do not weaken any assertion.

4. Search the repository for other places that name this snack (`grep -rn "Yarım simit" --include="*.ts" --include="*.tsx" --include="*.json" .` outside `node_modules`). If there are any besides the two files above, do not change them: list them in your report.

## Checks (run them and paste the real last lines)

From the project root:
- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures.test.ts`
- `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/menu.test.ts`
- `deno fmt --check --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts`
  (format only that file with `deno fmt --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts` if it fails; never run a plain `deno fmt` from the root)

If the fixtures test fails because the day's total or protein leaves the menu contract's limits, do not change portions on your own: stop and report the numbers.

## Report

Write `build-state/f1-evening-snack.md` with: the files changed, the output of each check, and anything unexpected. Keep it short.
