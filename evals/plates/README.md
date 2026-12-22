# The plates set

Photos of Turkish plates whose every item was weighed before the photo. A run sends each photo to a
model the way the app does and measures two things: does the model name what is on the plate, and
how far is its calorie estimate from the weighed plate. The weighed calories are your grams with the
values of the food list (`data/foods/foods_tr.csv`), so the set measures recognition and portion
size, not the cook's hand with the oil.

This page is for the person in the kitchen with the phone and the scale.

## What you need

- A kitchen scale with 1 g steps and a tare button. Check it first with a packet of known weight: an
  unopened 1 kg bag of sugar or flour should read 1,000 g, give or take a few grams.
- The phone. Before you start, switch off its location for the camera (iPhone: Settings, Privacy &
  Security, Location Services, Camera, Never) so the photos carry no position.
- Paper and a pen, or a notes app, for the grams.
- The slugs of the foods: the first column of `data/foods/foods_tr.csv`, or the table below.

## The first set: one afternoon, 10 plates, 25 photos

Each plate is photographed twice, once in good light and once in dim light, without touching the
food in between: 20 photos, and 10 plates photographed twice. Then two plates at a time go on a
table together for 5 shared-table photos. Cook the home dishes, buy the kebab, lahmacun and mantı as
takeaway; everything can be eaten afterwards. Together the plates cover every category of the food
list.

| Plate | What                                    | Items (slug)                                                                   | Categories                                   |
| ----- | --------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------- |
| 01    | Breakfast                               | `menemen`, `beyaz_peynir`, `siyah_zeytin`, `domates_salatalik`, `simit`, `cay` | protein, dairy, fat, vegetable, bread, drink |
| 02    | Lentil soup and bread                   | `mercimek_corbasi`, `beyaz_ekmek`                                              | mixed, bread                                 |
| 03    | Kuru fasulye, pilav, turşu              | `kuru_fasulye`, `pirinc_pilavi`, `tursu`                                       | protein, grain, vegetable                    |
| 04    | Adana kebap portion                     | `adana_kebap`, `bulgur_pilavi`, `lavas`, `kozlenmis_domates_biber`, `ayran`    | protein, grain, bread, vegetable, dairy      |
| 05    | Lahmacun, salad, cola                   | `lahmacun`, `coban_salata`, `kola`                                             | grain, vegetable, sugary drink               |
| 06    | Köfte, piyaz, chips                     | `izgara_kofte`, `piyaz`, `patates_kizartmasi`                                  | protein, grain                               |
| 07    | Zeytinyağlı taze fasulye, yoğurt, bread | `zeytinyagli_taze_fasulye`, `yogurt`, `beyaz_ekmek`                            | vegetable, dairy, bread                      |
| 08    | Mantı                                   | `manti`                                                                        | grain                                        |
| 09    | Baklava and sweet tea                   | `cevizli_baklava`, `cay_sekerli`                                               | sweet, sugary drink                          |
| 10    | Fruit and nuts                          | `elma`, `portakal`, `findik`                                                   | fruit, fat                                   |

Shared tables: `t1` is plates 02 and 07, `t2` is 03 and 06, `t3` is 04 and 05, `t4` is 08 and 09,
`t5` is 01 and 10.

## A fuller set

The contract (`specs/001-ai-dietitian-app/contracts/agent.md`) asks for at least 150 photos, with 30
plates photographed twice, before a run can decide which model the app uses. To get there:

- About 100 plates over a few weeks: what you eat anyway, weighed before eating.
- Every category at least five times, and the dishes people in Turkey actually photograph: breakfast
  spreads, soups, sulu yemek with pilav, kebap and döner, lahmacun and pide, börek, mantı,
  zeytinyağlılar, köfte, desserts, tea and ayran.
- The hard cases users will send: pilav under the kebab, iskender under its sauce, a döner dürüm
  with its filling hidden, soup in a deep bowl, drinks in opaque cups, a crowded serpme kahvaltı, an
  iftar table.
- 10 to 20 restaurant plates (weigh them at home or with a small scale at the table), and a few
  foods that are not in the food list, with their calories from the label.
- Different plates and bowls (white, patterned, a copper tray), rooms and times of day, and if
  possible a second phone.
- Research section 3 asks for one run at 2,576 pixels as well. That needs the photos prepared at
  that size in a second folder and the runner's limit (`MAX_EDGE` in `evals/run.ts`) raised for that
  run.

## Weighing

1. Weigh the empty plate (and the glass) once and write it down.
2. Build the plate on the scale: put the empty plate on it, tare to 0, add the first item, write its
   grams, tare, add the next. What lies underneath goes first: pilav before the kebab.
3. A drink: the empty glass on the scale, tare, pour, write the grams (ml and g are close enough).
4. One item is one line of the food list. A dish the list has as one food is one item, with all its
   parts: menemen, mantı with its yoğurt, karnıyarık, iskender. Things that lie separately and are
   separate in the list are separate items: kebap, pilav, lavaş, közlenmiş biber.
5. Butter or oil spooned over a dish whose recipe does not include it is an item of its own
   (`tereyagi`, `zeytinyagi`).
6. A food that is not in the list: write the name a menu would use, no slug, and its calories from
   the package label (kcal per 100 g times grams, divided by 100). If you cannot know its calories,
   take it off the plate.
7. When the plate is complete, lift it, check the scale shows 0 and put it back: the reading minus
   the empty plate should be the sum of your items within a few grams. If not, weigh again before
   the photo.
8. On a shared table every weighed item must be visible, and nothing with calories that you did not
   weigh may be in the photo (take the bread basket away).

## Photographing

- Only after weighing. Do not touch the food between the photos of one plate.
- Hold the phone as you would before eating: from your seat, 40 to 50 cm away, at an angle, the
  whole plate and its drink in the frame. No zoom, flash, filter or portrait mode.
- `good`: daylight from a window, or a bright kitchen light.
- `dim`: an evening living room, one lamp on and the ceiling light off. A person can still tell what
  the food is; a photo too dark for that is the app's "dark" case and not part of this set.
- `table`: two plates of the set on a table with glasses, cutlery and a napkin, photographed from a
  seat.
- Privacy: no faces and no people (a hand at the edge is fine), no documents, receipts, letters,
  screens or anything with a name or an address. Look at the background before you take the photo.
  The photos are sent to the model's provider (Anthropic) when the owner approves a run.

## Preparing the photos

1. Copy the photos from the phone to the Mac (AirDrop or cable) into `evals/plates/photos/`, named
   `<plate>-<situation>.jpg`: `04-good.jpg`, `04-dim.jpg`, `t3-table.jpg`. A photo the phone saved
   as HEIC is converted on the way:

   ```sh
   sips -s format jpeg ~/Downloads/IMG_1234.HEIC --out evals/plates/photos/04-good.jpg
   ```

2. Then, once for all of them, turn each photo upright, scale it to 1,568 pixels on the long edge
   (the size the app sends) and remove its metadata (position, rotation flag, phone model). This
   overwrites the files, so keep the originals elsewhere. It uses Pillow, which this Mac's `python3`
   has (`python3 -m pip install Pillow` otherwise).

   ```sh
   python3 -c 'import sys
   from PIL import Image, ImageOps
   for p in sys.argv[1:]:
       im = ImageOps.exif_transpose(Image.open(p)).convert("RGB")
       im.thumbnail((1568, 1568))
       im.save(p, "JPEG", quality=90)' evals/plates/photos/*.jpg
   ```

The runner refuses a photo that is larger than 1,568 pixels or still carries its metadata, and does
not resize anything itself.

## Where things live

| Path                          | What                                                                                                                         |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `evals/plates/manifest.jsonl` | One line per photo: what is on it and what it weighed. Committed                                                             |
| `evals/plates/photos/`        | The photos. Large and personal: ignored by git, never committed and never uploaded anywhere; keep a copy on an external disk |
| `evals/plates/sample/`        | Two placeholder pictures and made-up grams for the runner's own test. Not a measurement                                      |

## The manifest

`evals/plates/manifest.jsonl` has one JSON object per line, one line per photo. The photos of one
plate share its `plate` id and list the same items; a shared-table photo has its own id and lists
the items of every plate it shows.

| Field                    | What                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `photo`                  | The file name in `photos/`                                                                                                        |
| `plate`                  | The plate's id: `04`, `t3`                                                                                                        |
| `situation`              | `good`, `dim` or `table`                                                                                                          |
| `items`                  | Every weighed item in the photo                                                                                                   |
| `items[].name`           | The name a menu would use                                                                                                         |
| `items[].slug`           | The food list's slug, or `null` for a food that is not in the list                                                                |
| `items[].grams`          | The weighed grams (ml for drinks)                                                                                                 |
| `items[].kcal`           | Only for an item without a slug: its calories, from the label                                                                     |
| `items[].notes`, `notes` | Optional remarks about the item or the photo; nothing personal                                                                    |
| `items[].category`       | Only for an item without a slug: its food category; `mixed` when left out (it decides the order in which the rules cut the plate) |
| `budget_kcal`            | Optional: the meal's budget the model is given and the advice is computed for; the neutral lunch's when left out                  |
| `expect`                 | Optional: `no_food` for a picture that shows no real food to eat; its `items` is `[]`                                             |

An example entry, laid out for reading; in the file each entry is one line, as in
`sample/manifest.jsonl`:

```json
{
  "photo": "04-good.jpg",
  "plate": "04",
  "situation": "good",
  "items": [
    { "name": "Adana kebap", "slug": "adana_kebap", "grams": 152 },
    { "name": "Bulgur pilavı", "slug": "bulgur_pilavi", "grams": 138 },
    { "name": "Lavaş", "slug": "lavas", "grams": 58 },
    { "name": "Közlenmiş domates ve biber", "slug": "kozlenmis_domates_biber", "grams": 121 },
    { "name": "Ayran", "slug": "ayran", "grams": 200 },
    {
      "name": "Acı biber turşusu",
      "slug": null,
      "grams": 15,
      "kcal": 4,
      "notes": "label: 25 kcal per 100 g"
    }
  ],
  "notes": "takeaway"
}
```

### Pictures with no food to eat (D138)

A drawing of a dish, a phone screen showing a plate, a printed menu card with pictures of dishes,
the front of a package, a poster: the app must answer `no_food` and log nothing. Add a few to the
set, each with `"expect": "no_food"` and `"items": []`. `sample/` has six, **made with Pillow, not
photographed**: the two development drawings of the app scaled to 1,200 px, a phone screen showing
one, a menu card, a package front and a printed picture on a wall. Real photographs of the same
kinds of thing are better; the owner's set should have at least ten.

### The meal's budget

The runner gives the model the neutral user's lunch budget. Give a plate its own `budget_kcal` to
test the questions and the advice where it matters: a plate at most 70% of the budget (nothing to
ask, the advice is "eat all") and a plate at 90 to 115% of it (an answer can change a fraction).

Then check the set; this spends nothing and reports every line, slug and photo that is not right:

```sh
deno run -A --config supabase/functions/deno.json evals/run.ts plates --dry-run
```

`evals/README.md` says how a real run is made and what its numbers mean.
