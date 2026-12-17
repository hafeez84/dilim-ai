# Today, add sheet, meal detail (T050, T051, T052, T058): builder state

Updated 2026-12-17 22:50.

## Done
- T050 `mobile/src/lib/day.ts`: profile, `day_target`, `day_totals`, today's meals + items; next meal + budget (`mealBudget`); streak (`streak`); stored copy in AsyncStorage `today:<userId>`; reload on every focus (`useIsFocused`); dev clock `?now=`; `localToday(tz)`.
- T051 `mobile/app/(tabs)/index.tsx` (boards 21, 27), `(tabs)/_layout.tsx` (TabBar), empty `menu.tsx`, `progress.tsx`, `dietitian.tsx`.
- T052 `mobile/app/add.tsx` (board 39, shared Sheet).
- T058 `mobile/app/meal/[id].tsx`: board 44; `?edit=1` = board 116; delete dialog = board 117. Reads/writes in `mobile/src/lib/meals.ts`.
- Copy: `mobile/src/i18n/{tr,en,de}/today.json`, `add.json`, `meal.json`.
- Shared addition: `flame` icon in `mobile/src/components/Icon.tsx`.
- Boards 116, 117 aligned (D35): title/line of 116, amount column 66 pt 13/600, dialog "Vazgeç" left / "Öğünü sil" pink right, message with title + kcal, without "bugünkü" for another day.
- Checks green: `npx tsc --noEmit`, `npx expo lint` (in mobile/, Node 24), `deno test -A mobile/src/`.

## Doing now
- Nothing: boards 116 and 117 are done, the user is reset, the report is sent.

## Left
- Nothing in this package. Later: sign-out (story 8) must remove `today:*` from AsyncStorage.

## Decisions where documents were silent
- Next meal: first planned slot (breakfast, lunch, snack, dinner) not logged, at most 120 min past its time; budget over it + later open slots; evening snack open until logged.
- No next meal (e.g. 22:00, dinner unlogged): lime card hidden. Ramadan ignored (story 10).
- Board 27 when never logged + `free_advice_used` false; later empty day: normal card + dashed empty list.
- "Left" stops at 0 above target.
- No name (D17): "Merhaba" alone; circle = first letter of name or e-mail, uppercased in app language.
- Times on the user's clock (`profiles.timezone`, Intl parts only), "HH:MM" in all languages.
- Streak from `day_totals` dates (≤ 400 days back).
- Ring screen-reader text tr: "yüzde N kadarı alındı" (suffix varies with N).
- Streak plural: explicit one/other keys (Hermes has no `Intl.PluralRules`).
- Not-as-advised pill: "Önerilenden farklı yedin", blue; no advice: no pill.
- Edit: eaten_fraction in half portions 0–3 (`AMOUNT_STEP`, `MAX_AMOUNT` from scan.ts); amount label like the scan fix screen (`splitPortion`); item at 0 stays; `ate_as_advised` recomputed on save.
- Write failure: dialog "İnternet bağlantısı yok" / "Değişiklik kaydedilmedi. İnternetini kontrol edip tekrar dene." / "Tamam".
- Favourite: toast on the detail; once per name; items eaten > 0; kcal = sum eaten.
- Board 21 and 44 titles differ for one meal: one `meals.title`, shown on both.
- German: tab "Berater", button "Mahlzeit speichern" (longer forms shrank).
- Dev clock kept for the session once given; ignored in production.

## Inert controls (D33)
- Streak pill: T099 (board 37)
- Profile circle: T132 (board 55)
- Calorie card: T113 (board 54)
- Add sheet Barkod oku: T108; Yemek ara: T109; Egzersiz ekle, Su ekle: T112
- Add sheet frequent foods section (left out): T110
- Detail "Öğünlerime kaydet" → saved list (board 49): T109 (toast shown on the detail meanwhile)
- Edit "Eksik bir şey ekle": T109
- Tabs Menü, İlerleme, Diyetisyen: T088, T098, T074

## Commands
- Simulator "iPhone 17e" (id 6B3E1ED2-46A3-4F6B-8E9D-D6BF2B87AB1A); Metro on 8081 (not ours to start).
- Test user `deniz-a@example.com` (story day 28 Dec 2026).
- Reset: `deno eval --config supabase/functions/deno.json "import { createReference, signInCode } from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-a@example.com'); console.log(await signInCode('deniz-a@example.com'));"`
- Empty user (board 27): same with `createReference('deniz-a@example.com', { storyDay: false })`.
- Sign in: `python3 scripts/shot.py --signin deniz-a@example.com <code>`
- Turkish in the app: `node scripts/app-eval.mjs 'mod("src/lib/i18n.ts").changeLanguage("tr").then(() => "ok")'`
- Board 21: `python3 scripts/shot.py "/?now=2026-12-28T19:34" out.png`
- Board 27: empty user, `/?now=2026-12-17T10:00`
- Board 39: `/add`; board 44: `/meal/<id>`; board 116: `/meal/<id>?edit=1`; board 117: tap "Öğünü sil" there.
- Another day for 117: open `/?now=2026-12-29T07:00` first.
- Pictures: `/private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us2-today/` (side-21, side-39, side-44-42, side-116-117, walk-*, relaunch-strip, offline, de-strip).
- Maestro flows: `.../scratchpad/maestro/*.yaml`; the first tap after an app launch may not register: run again.
