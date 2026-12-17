# s4-menu-screens (T087, T088, T089)

Simulator "iPhone 17e", user deniz-a@example.com. Pictures: scratchpad verify/us4-menu/.

## Done
- menuWeek.ts (pure) + menuWeek.test.ts (6 pass)
- menu.ts (I/O: loadWeek, loadMenuMeal, askMenu, useMenuDone polling, eatAsMenu)
- i18n tr/en/de menu.json; Icon `refresh`
- (tabs)/menu.tsx boards 32/78/91/92 + presets ?preset=board|used|preparing|sheet|failed; compared: match (thumbs are bowls, see decisions)

## Now
- app/menu/[mealId].tsx (board 33), app/setup/exclusions.tsx (board 12), dietitian open_menu

## Left
- compare 33, 12; walk with server when architect says; checks; report

## Decisions
- "asked" = user has any weekly_menus row (no flag in profile); tab pushes the question once per mount, else calls generate itself
- exclusions back button = skip (generate without exclusions) when no menu this week; with a menu: save goes to plan-update (story 8, T130)
- thumbnails/hero: bowl placeholder like Today/meal detail (no drawing per food)
- logged menu meal: lime check in the row (undrawn), pill on detail + actions hidden (undrawn)
- eatAsMenu logs at now (dev clock aware), slot of the menu meal, fiber/sugar/sodium scaled from foods
- first menu failing: undrawn "Menün hazırlanamadı" + retry block

## Commands
- deno test -A mobile/src/
- switch app to Turkish: node scripts/app-eval.mjs 'mod("src/lib/i18n.ts").changeLanguage("tr").then(() => "ok")'
- recreate user (stack status exits non-zero, pass env): eval "$(supabase status -o env | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"; SUPABASE_URL=$API_URL SUPABASE_ANON_KEY=$ANON_KEY SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY deno eval --config supabase/functions/deno.json "import {createReference, signInCode} from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-a@example.com'); console.log(await signInCode('deniz-a@example.com'))"
- python3 scripts/shot.py --signin deniz-a@example.com CODE
