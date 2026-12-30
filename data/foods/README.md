# The food list

305 Turkish dishes, staples, fruit, nuts and drinks with a household portion and the nutrients of
that portion, in Turkish, English and German. It is the list the app searches, the list the photo
analysis is given as reference, and the building blocks of the weekly menu.

## How it is made

Every food is a recipe: raw ingredients in grams for one portion, including the oil, butter and
salt it is cooked with. The nutrients of a food are the sum of its ingredients. Nothing is typed
in as a finished calorie value, so every number can be traced and corrected.

```sh
python3 data/foods/build_foods.py        # dishes/*.csv + ingredients.csv -> foods_tr.csv, with checks
python3 data/foods/build_foods.py -v     # the same, printing every food
```

| File | What |
|---|---|
| `dishes/*.csv` | The recipes, nine files by kind of food. This is what a dietitian reviews and edits |
| `ingredients.src.csv` | 164 ingredients and the USDA food each one stands for |
| `ingredients.csv` | The same ingredients with their nutrients per 100 g, resolved from USDA |
| `measures.csv` | Household measures (yk, tk, su bardağı, çay bardağı, fincan, dilim, adet, kase, avuç) in grams per food type, each with its source |
| `foods_tr.csv` | The result: one row per food with its names and portion labels in three languages, exchange group, calories, protein, carbohydrate, fat, fibre, sugar, sodium |
| `build_foods.py` | The calculation and its checks |

Portion labels are written in Turkish ("1 kase (250 g)"); the script translates them with a
small word table ("1 bowl (250 g)", "1 Schale (250 g)").

The build fails if a recipe names an unknown ingredient, a portion label has no translation, a slug or name is used twice, the
calories disagree with the macros by more than 15%, the calorie density is impossible, or one
portion holds more sodium than a whole day's limit.

## Exchange groups (provisional, D152, D153)

A dietitian's list in Turkey is an exchange list: an option can be replaced by another of the same
group and about the same energy. Every dish line names its group (the sixth field); the app offers
a swap only inside one group (never for `none`). The groups were filled on 29 December 2026 with
the rules below and wait for the registered dietitian's review with the recipes. The build fails
when a group does not fit the food's category.

| Group | Holds | Rule used to fill it |
|---|---|---|
| `starch` | bread, rice, bulgur, pasta, potato | category bread or grain, no meat, fish or milk in it, at most 40 % of its energy from fat (börek, pide, dürüm, pizza, poğaça, fries: `none`) |
| `lean_protein` | grilled chicken and turkey breast, white fish, palamut, tuna, steak, lor, çökelek | category protein with under 20 % of its energy from carbohydrate and at most 40 % from fat; lor and çökelek by hand (cheese counts as a protein exchange, as in Turkish exchange lists) |
| `fatty_protein` | medium and fatty meat, köfte, kebap, sucuk, pastırma, eggs, white cheese, kaşar | the same, over 40 % from fat; beyaz peynir, kaşar and pastırma by hand (D156: cured, salty meat is not a lean exchange; its USDA stand-in is leaner than Kayseri pastırma). Kavurma never replaces chicken breast |
| `milk` | milk, yoghurt, ayran, kefir, cacık, milk coffee | by hand among category dairy |
| `fruit` | fresh and dried fruit | category fruit |
| `fat` | oil, butter, olives, nuts, seeds, avocado, cream cheese | category fat; krem peynir by hand |
| `free_vegetable` | vegetables without added fat: domates-salatalık, közlenmiş domates-biber, turşu | category vegetable without meat or fish, at most 50 kcal and 2 g of fat a portion (D156; the build checks it). The app shows these as "Serbest" |
| `none` | soups, mixed dishes, legume dishes, sweets, drinks, meat-and-vegetable dishes, zeytinyağlılar | everything else; tavuklu salata and karides güveç by hand; a vegetable dish with added fat (oiled salads, grilled, sautéed and steamed vegetables with oil, babagannuş, zeytinyağlılar, imam bayıldı, fried vegetables, mücver, yumurtalı ıspanak, sebze güveç, gavurdağı salata) is vegetable plus fat (D155, D156) |

Borderline cases a dietitian should look at: tavuk şiş (41 % fat) and kuzu tandır (43 %) fall in
`fatty_protein`; patates salatası, mercimek köftesi and patatesli gözleme in `starch`; the line between a free
vegetable and vegetable plus fat (D156: 50 kcal and 2 g of fat; before, D155 drew it at 150 kcal and let salads with 7 to 8 g
of oil stay free). A Turkish exchange list counts such a salad as a vegetable and one or two fat exchanges; a `vegetable`
exchange group (swaps among oiled salads) would need the database's list of groups changed first.

## Household measures

`measures.csv` turns a list's spoon and glass amounts into grams when the unit is not the food's own
portion unit (a food's own label always wins: "2 yk lor" is lor's "2 yemek kaşığı (50 g)"). A row
applies to a food's slug, its category, or `*` for any food; the most specific row is used. The
build checks every row and writes `supabase/functions/_shared/measures.json` for the server.

Sources of the `source` column, checked on 29 December 2026:

- **V**: yemek.com, "Su Bardağı, Çay Bardağı ve Gram Karşılıkları" (https://yemek.com/bardak-olculeri/):
  standard su bardağı 200 ml, çay bardağı 100 ml, kahve fincanı 75 ml.
- **K**: yemek.com, "Mutfak Ölçü Birimleri" (https://yemek.com/mutfak-olcu-birimleri/): yemek kaşığı
  15 ml, tatlı kaşığı 5 ml. Another source gives a tatlı kaşığı as 8 to 10 ml; lists differ by
  about 25 %.
- **U**: USDA FoodData Central, SR Legacy household weights (the food's `fdc_id` is given), read
  through the FDC API.
- **L**: this food list's own portion labels (the slugs are given).

Liquids are counted at 1 g per ml, as the list's drinks are. None of these figures is from a
Turkish exchange-list table: TÜBER's and Hacettepe's tables could not be read on 29 December 2026.

## Sources and licences

| Source | Used for | Licence | Checked |
|---|---|---|---|
| USDA FoodData Central, SR Legacy (April 2018) | Nutrients of every ingredient | Public domain, CC0 1.0. "No permission is needed for their use"; USDA asks to be named as the source | 17 December 2026, fdc.nal.usda.gov |
| The recipes in `dishes/` | Ingredients and amounts per portion | Written for this project from common Turkish home and restaurant practice | Not yet reviewed by a dietitian |
| Open Food Facts | Packaged products by barcode, at run time (not in this folder) | Open Database License: commercial use allowed with attribution; a changed copy of the database must be shared alike; "1 API call = 1 real scan by a user" | 17 December 2026, openfoodfacts.org |

Citation: U.S. Department of Agriculture, Agricultural Research Service, Beltsville Human Nutrition
Research Center. FoodData Central. Available from https://fdc.nal.usda.gov/.

**Looked for and not used.** TürKomp, the Turkish national food composition database, and the
Ministry of Health's dietary guideline (TÜBER) could not be reached on 17 December 2026, so their
terms of use are unverified and nothing from them is in this folder. If TürKomp allows commercial
use, it is the better source for Turkish dairy, bread and meat products and should replace the
stand-ins below.

To rebuild `ingredients.csv` after changing `ingredients.src.csv`, download the SR Legacy CSV
(https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip, 6.7 MB),
unzip it and run `python3 data/foods/build_foods.py usda <folder>`. The download is not kept in
the repository.

## How far to trust it

- The calculation is exact; the recipes are estimates. Home cooking varies, above all in oil.
  Treat a dish as right to within about 15%.
- Cooking losses are not modelled. Nutrients are those of the raw ingredients, which is the usual
  recipe method; the portion weight is the cooked dish as served.
- Sixteen dishes that appear on the design boards were compared with the boards' values: fifteen
  are within 3%, white cheese is 11% lower (USDA feta is leaner than Turkish full-fat white
  cheese). Two recipes were adjusted after the first comparison (közlenmiş domates ve biber,
  barbunya pilaki).
- Stand-ins, where USDA has no Turkish product: sucuk is pepperoni, pastırma is dried cured beef
  (too lean), kaşar is gouda, beyaz peynir is feta, çipura uses sea bass, palamut uses skipjack
  tuna, lavaş and pide use pita, kadayıf uses phyllo, leblebi uses raw chickpeas, kefir uses
  low-fat milk, popcorn uses cornmeal, yarım yağlı yoğurt uses the USDA low-fat yoghurt (which has
  about the same calories as whole yoghurt). Lor is part-skim ricotta, çökelek is low-fat cottage
  cheese, kaymak is heavy cream, pekmez is molasses, lokum is starch jelly candy. Döner is
  computed from raw lamb and beef, not from a döner product. A stand-in lends its nutrients
  only: the USDA pepperoni contains pork, the sucuk in this list does not.
- Left out because no honest stand-in exists: işkembe, kokoreç, kelle paça, şalgam, boza, fava.
- "contains" marks dishes with milk, yoghurt, cheese or cream as lactose; dishes cooked only with
  butter are not marked. It is a menu filter, not an allergy statement.

## Before launch

A registered dietitian reviews `dishes/*.csv` (portions, oil, salt) and signs off. That review is
one of the launch gates in the constitution.
