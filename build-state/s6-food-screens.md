# s6 food screens (T108, T109, T110)

Builder notes. Simulator "iPhone 17e", user deniz-a@example.com. Pictures:
/private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us6-food/

## Done
- read brief, decisions, spec US6, api, data model, boards 39 45 46 47 48 49 101; shapes in build-state/s6-shapes.md
- scan.ts: MealAdviceRequest kinds label + text, MealSource, mealRecord(…, source) (told architect)
- scanFlow.ts: `now` exported as `localNow`
- api.ts: callFunction GET when body null; lookupBarcode(code, stubCase)
- src/lib/foodList.ts (pure) + foodList.test.ts (11 pass); src/lib/foods.ts (I/O)
- i18n food.json tr/en/de; scan.json barcode+label; add.json frequent*
- components/FoodParts.tsx (MacroCells, AmountRow, NoteBox)
- scan/product.tsx (46 ok side by side), food/[id].tsx (48 ok), food/search.tsx (47, 49, 101 ok)

## Now
- DONE: all screens built, compared, walked; checks pass (tsc 0, lint 0, deno 78 passed); routes registered by other builder; walk meals deleted afterwards (own food Kumru + saved meal kept)
- report sent to architect

## Left (outside my files, reported)
- scan/failed.tsx + scan/limit.tsx "Yemeği yazarak ekle" -> router.replace('/food/search'); scan/fix.tsx "Eksik bir şey ekle"; meal/[id].tsx save -> /food/search?tab=saved&saved=<name>, edit "add item"

## Decisions (assumptions to report)
- quantity: half steps 0.5..10 of the food's portion; item stored scaled (grams, kcal, label "2 kase"), eaten_fraction 1
- product slot: Today's next slot, else evening_snack (no picker on board 46)
- detail default slot: estimate's server slot, else Today's next slot, else evening_snack (no chip lit); comment from mealBudget of chosen slot
- search opened from add sheet with ?from=add: back reopens sheet (RN Modal sheet can't stay under a pushed screen)
- estimate in dev sends stub case 'kumru'; label mode dev chips 'label','no_label'; barcode chips known 8690000000012, unknown 8690000000029
- splitLabel: "300 ml şişe" counts packages (1 şişe); decimal comma "1,5 adet" kept
- product comment: "Bugün {left} kcal hakkın var." + fits/over sentence
- Kayıtlı tab = saved meals + own foods + barcode products the user logged
- estimate logged -> saved as own food (remembered); source 'search', estimated true
- meal source: barcode / label / search (search, saved meal, frequent, estimate)
- unknown barcode -> label mode of camera with hint + manual link

## Commands
- shots: scratchpad/bin/shot.sh ROUTE NAME BOARD (switches app to tr first); presets: /scan/product?preset=board, /food/x?preset=board, /food/search?preset=board, /food/search?preset=saved&tab=saved&saved=..., /food/search?q=kumru, /scan/barcode?preset=board, /scan?mode=label&unknown=1&preset=board, /add?preset=board
- walks: scratchpad/maestro-food/*.yaml (maestro --device 6B3E1ED2-46A3-4F6B-8E9D-D6BF2B87AB1A test X.yaml); dev clock: app-eval overrideScanNow("2026-12-29T08:00")
- test user recreated with { history: true }
- switch app to tr: source ~/.nvm/nvm.sh && nvm use 24; node scripts/app-eval.mjs 'mod("src/lib/i18n.ts").changeLanguage("tr").then(() => "ok")'
- user: deno eval ... createReference('deniz-a@example.com') ; python3 scripts/shot.py --signin deniz-a@example.com CODE
