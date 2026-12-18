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
- scan/barcode.tsx, label mode in scan/index.tsx, add.tsx frequent meals + wiring

## Left
- T108 scan/barcode.tsx, scan/product.tsx, label mode in scan/index.tsx
- T109 food/search.tsx (tabs Tümü/Yemeklerim/Öğünlerim/Kayıtlı + toast), food/[id].tsx
- T110 estimate (board 101), frequent meals on add sheet, wire add rows
- shapes from architect: barcode response, label response, text response, frequent_foods(), stub codes
- side-by-side 45 46 47 48 49 101 39, walk with taps, checks

## Decisions (assumptions to report)
- quantity: half steps 0.5..10 of the food's portion; item stored scaled (grams, kcal, label "2 kase"), eaten_fraction 1
- product slot: Today's next slot, else evening_snack (no picker on board 46)
- detail default slot: Today's next slot, else snack; comment from mealBudget of chosen slot
- product comment: "Bugün {left} kcal hakkın var." + fits/over sentence
- Kayıtlı tab = saved meals + own foods + barcode products the user logged
- estimate logged -> saved as own food (remembered); source 'search', estimated true
- meal source: barcode / label / search (search, saved meal, frequent, estimate)
- unknown barcode -> label mode of camera with hint + manual link

## Commands
- switch app to tr: source ~/.nvm/nvm.sh && nvm use 24; node scripts/app-eval.mjs 'mod("src/lib/i18n.ts").changeLanguage("tr").then(() => "ok")'
- user: deno eval ... createReference('deniz-a@example.com') ; python3 scripts/shot.py --signin deniz-a@example.com CODE
