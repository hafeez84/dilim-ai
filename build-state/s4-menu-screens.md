# s4-menu-screens (T087, T088, T089)

Simulator "iPhone 17e", user deniz-a@example.com. Pictures: scratchpad verify/us4-menu/.

## Done (all; report handed back)
- menuWeek.ts (pure) + menuWeek.test.ts (6 pass); mondayOf from rules.ts (D51); PREPARING_STALE_MINUTES = 10 (menu handler's STALE_MINUTES)
- menu.ts (I/O: loadWeek, hasMenu, loadMenuMeal, askMenu, errorShown, useMenuDone polling, eatAsMenu)
- i18n tr/en/de menu.json; Icon `refresh`; dietitian open_menu -> router.navigate('/menu')
- (tabs)/menu.tsx boards 32/78/91/92 (+ undrawn failed and logged states); presets board|used|preparing|sheet|failed|logged
- menu/[mealId].tsx board 33; presets board|logged
- setup/exclusions.tsx board 12; preset board
- compared all six boards (presets) and 32/33 with fixture rows ({ menu: true }); D49 values differ by design
- walked against the stub: question -> generate -> menu; nuts exclusion -> failed (stub week has ceviz) -> retry; skip via back; log breakfast; change x3 (3,2,1,0, logged meal kept); 4th change 409 renews_on 2026-12-21; dislike -> replaced, note on notes screen; chat open_menu; stale preparing (11 min) -> menu shown
- checks: tsc 0, lint 0, deno test mobile/src 54 pass

## Follow-up (coordinator, after the report)
- owns also scanFlow.ts, app/scan/**, meals.ts for: photo of a menu meal, backToToday on the Today tab, error line
- done: menuPhoto (pure, test first, 7 tests), Scan.menu -> slot sent + menu_meal_id on the logged meal; camera reads ?menuMealId&slot
- done: backToToday = dismissTo + navigate (work-around in [mealId] removed)
- done: error line "Bir sorun oldu. Tekrar dene." (menu.json `error`, copy of auth/progress unknown) in the change sheet (sheet stays), under the changes card after a change failed while prepared, on board 33 after a dislike/log failed
- checks after edits: tsc 0, lint 0, deno 55 pass
- 202 with status ready (no work): dislike/change read the result at once instead of waiting
- walked: (1) reference photo from Monday dinner (19:34 and 12:30): advice for dinner, meal slot dinner + menu_meal_id 3585ff3e…, menu shows it logged, ends on Today; at 12:30 without slot the server picks evening_snack (proof the slot is the menu's); (2) Today camera flow unchanged (menu_meal_id null, ends on Today); (3) sheet error line (invalid: no menu this week), failed change line (exclusions meat_poultry set by admin), dislike error line (daily cap filled with one admin ai_calls row)
- test-only writes left: deniz-a has 5 menu ai_calls on 2026-12-18 (one inserted by me); exclusions restored to [seafood]
- final: tsc 0, lint 0, deno 55 pass (menuWeek 7)

## Decisions
- "asked" = user has any weekly_menus row; tab pushes the question once per mount, else calls generate itself
- exclusions back button = skip (generate without exclusions) when no menu this week; with a menu: save goes to plan-update (story 8, T130)
- thumbnails/hero: bowl placeholder like Today/meal detail
- row subtitle and logged meal title = menu_meals.title; item names in 33 from food list (user language)
- logged: lime check in row, pill on detail, actions hidden (undrawn)
- eatAsMenu: now (dev clock aware), menu meal's slot, fiber/sugar/sodium scaled from foods
- after logging: backToToday() + router.navigate('/')

## Open (outside my files)
- root layout lines: added by the other screen builder
- offline queue (offlineQueue.ts) drops the menu link of a queued photo
- server: a dislike refused by the daily cap still writes the avoid note; dislike of a meal not still to come answers 202 ready (no replacement) but writes the note

## Commands
- deno test -A mobile/src/
- switch app to Turkish: node scripts/app-eval.mjs 'mod("src/lib/i18n.ts").changeLanguage("tr").then(() => "ok")'
- user: (pass env if `supabase status` exits non-zero) deno eval --config supabase/functions/deno.json "import {createReference, signInCode} from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-a@example.com', { menu: true }); console.log(await signInCode('deniz-a@example.com'))"
- python3 scripts/shot.py --signin deniz-a@example.com CODE; fixture week: /menu?now=2026-12-28T12:00
