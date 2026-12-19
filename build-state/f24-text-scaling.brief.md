You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f24-text-scaling.md`.

Another builder is writing a test file under `mobile/src/i18n/` at the same time and edits nothing else.

## Your work package: let the last three texts grow with the phone's text size (task T159)

`mobile/src/accessibility.test.ts` has three open findings of the rule `text-must-scale`: `maxFontSizeMultiplier={1}` on the large number of `mobile/src/components/TextField.tsx` (about line 160) and on the digits and the colon of `mobile/src/components/TimePickerSheet.tsx` (about lines 58 and 84). A user who has set a larger text size on the phone gets these at the normal size.

For each of the three: read the component and every place it is used, understand why the text was pinned (what would overflow or be cut when it grows), and replace the pin with the smallest change that lets the text grow to at least 1.3 times without breaking the layout: a `maxFontSizeMultiplier` of 1.3 where the surrounding box has room or already shrinks its text to fit (`adjustsFontSizeToFit`), and where a fixed width or height stands in the way, let that box grow with the text (a minimum instead of a fixed size) rather than keeping the pin. Change nothing at the normal text size: every number that holds at scale 1 stays as it is.

Then remove the three entries from the known list in `mobile/src/accessibility.test.ts`; the list is then empty and the test still passes.

You can look at the result yourself if you can read pictures: the simulator "iPhone 17e" is booted with the app open, `python3 scripts/shot.py ROUTE OUT.png` opens a route and saves a screenshot (read the top of that script), and `xcrun simctl ui "iPhone 17e" content_size extra-extra-large` sets a large text size (`xcrun simctl ui "iPhone 17e" content_size large` is the normal one: always set it back when you are done). Screens that show these components: `/(onboarding)/height` or `/(onboarding)/weight` for the large number, `/setup/meal-times` and then a tap on a time for the time picker (use what you can reach; say in your notes what you looked at). If you cannot read pictures, say so and describe by reasoning what happens at 1.3.

Files you own: `mobile/src/components/TextField.tsx`, `mobile/src/components/TimePickerSheet.tsx`, `mobile/src/accessibility.test.ts` (only its known list). No commits, install nothing, strict TypeScript without casts.

Checks (paste the real last lines into your notes): from the project root `deno test -A mobile/src/accessibility.test.ts` and `deno test -A --quiet mobile/src/`; from `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`.

Report: per text, why it was pinned, what you changed, and what you saw or reasoned at the larger size.
