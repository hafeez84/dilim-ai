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
| `foods_tr.csv` | The result: one row per food with its names and portion labels in three languages, calories, protein, carbohydrate, fat, fibre, sugar, sodium |
| `build_foods.py` | The calculation and its checks |

Portion labels are written in Turkish ("1 kase (250 g)"); the script translates them with a
small word table ("1 bowl (250 g)", "1 Schale (250 g)").

The build fails if a recipe names an unknown ingredient, a portion label has no translation, a slug or name is used twice, the
calories disagree with the macros by more than 15%, the calorie density is impossible, or one
portion holds more sodium than a whole day's limit.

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
