You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f29-today-failed.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: Today when its first load fails (decision D91, board 128)

Today (`mobile/app/(tabs)/index.tsx`) reads the day with `useToday` (`mobile/src/lib/day.ts`, read the whole file). `useToday` first shows the copy of the day stored on the phone, then loads the day from the database on every focus. When the load fails it does nothing (`.catch(() => undefined)`): with a stored copy that is right (the copy stays), but **with no stored copy Today stays an empty frame for ever**. Board 128 (`design/screens/BugunHata.html`, picture `design/png/128-BugunHata.png`) draws what Today shows instead. Read it and look at the picture.

### What to build
1. In `mobile/src/lib/day.ts`: a way for Today to know that the load failed while nothing is shown, and to load again.
   - Keep `useToday(now): Today | null` exactly as it is for its ten other callers (add, dietitian, scan, food, widgets and others): do not change their files.
   - Add next to it one hook for Today only, for example `useTodayState(now)` returning `{ today, failed, retry }`, and make `useToday` return that hook's `today`, so the loading logic exists once.
   - `failed` is true only when the last load failed **and** there is nothing to show (no stored copy and no earlier answer). A stored copy or an earlier answer stays on screen when a later load fails, as now.
   - `retry()` runs the load again (clear `failed` while it runs). A successful load clears `failed`.
   - No new dependency. Keep the comments' style of the file: short, saying why.
2. In `mobile/app/(tabs)/index.tsx`: when `failed`, show board 128 instead of the empty frame: the `Notice` component (`mobile/src/components/Notice.tsx`, used for board 83 by `mobile/src/components/OfflineScreen.tsx`: copy that use) with the icon `alert` (it exists in `mobile/src/components/Icon.tsx`), the title, the text and a `Button` "Tekrar dene" that calls `retry`. The tab bar is the tabs layout's own and stays. While neither `today` nor `failed`, the empty frame stays as now.
3. Texts, through the translation files, in the namespace Today already uses (`mobile/src/i18n/tr/today.json`, and the same keys in `en/today.json` and `de/today.json`), under a key `failed`:
   - tr: title `Bir sorun oldu`, text `Bugünün bilgilerini şu an getiremedik. Biraz sonra tekrar dene.`, retry `Tekrar dene`
   - en: `Something went wrong`, `We couldn't load today's numbers just now. Try again in a moment.`, `Try again`
   - de: `Etwas ist schiefgelaufen`, `Wir konnten die Zahlen von heute gerade nicht laden. Versuch es gleich noch einmal.`, `Erneut versuchen`
   (check that the German uses "du" like the other German texts of the app; if they say "Sie", say so in your notes and keep the "du" text as given.)
4. Tests: `mobile/src/i18n/keys.test.ts` and `mobile/src/i18n/texts.test.ts` must still pass. If the failed/retry logic can be written as a small pure function in `day.ts` (for example, what to show given the stored copy, the last answer and the last error), test it in `mobile/src/lib/day.test.ts` in the style of the other `*.test.ts` files in `mobile/src/lib/`; if it cannot without mocking the database, do not force it and say why in your notes.

### Files you own
`mobile/src/lib/day.ts`, `mobile/app/(tabs)/index.tsx`, `mobile/src/i18n/{tr,en,de}/today.json`, `mobile/src/lib/day.test.ts` (new, if you write it), your notes. Touch nothing else. Another builder works at the same time on `mobile/src/components/ContentMenu.tsx` and `mobile/src/i18n/*/groups.json`.

### Checks
- `bash scripts/check.sh` must end with "all checks passed" (the local Supabase stack, the functions and Metro are running; do not start or stop them, and do not reset the database).
- On the simulator "iPhone 17e" (the app is installed and Metro serves it), see the state with your own eyes, then put everything back:
  1. Sign the app in as the test user: `python3 scripts/shot.py --signout`, then the reference user (`deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com` if it does not exist; the sign-in code comes from `signInCode` in that file, see its command-line section), `python3 scripts/shot.py --signin deniz-a@example.com <code>`, restart the app (`xcrun simctl terminate "iPhone 17e" com.dilimai.app`, `xcrun simctl launch "iPhone 17e" com.dilimai.app`, wait 15 seconds).
  2. Make the load fail: `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -c "alter function public.day_target(date, uuid) rename to day_target_off"`, and remove the stored copy: `node scripts/app-eval.mjs` with an expression that removes every AsyncStorage key starting with `today:` (read the top of `scripts/app-eval.mjs` for how to reach a module). Restart the app, open Today, take a screenshot (`python3 scripts/shot.py / /tmp/f29-failed.png --wait 4`) and compare it with the board: `python3 scripts/compare.py /tmp/f29-side.png BugunHata=/tmp/f29-failed.png`. Look at the picture.
  3. **Put the function back at once**: `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -c "alter function public.day_target_off(date, uuid) rename to day_target"`. Then tap "Tekrar dene" (Maestro, `maestro --device <udid> test <flow>.yaml` with a flow in `/tmp`, see `e2e/README.md`) and see Today come back with its numbers. Screenshot that too.
  4. Write in your notes that the function was renamed back, with the output of `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select count(*) from pg_proc where proname = 'day_target'"` (must be 1).

### Report
Finish your notes with: the files you changed, the output of `bash scripts/check.sh` (the summary lines), the two screenshots' paths and what you saw in the comparison, and anything that looked wrong on the way.
