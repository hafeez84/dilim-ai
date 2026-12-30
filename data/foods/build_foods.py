"""Build the food list from recipes and public-domain composition data.

  python3 data/foods/build_foods.py usda <folder with the USDA SR Legacy CSV files>
      resolves ingredients.src.csv against USDA FoodData Central (SR Legacy, CC0) and writes
      ingredients.csv with the nutrients per 100 g. Only needed when ingredients.src.csv changes.

  python3 data/foods/build_foods.py
      computes every dish in dishes/*.csv from its recipe and writes foods_tr.csv, then checks it.
      Also writes supabase/seed/foods.sql, the same foods as the shared rows of the foods table (commit it with the CSV),
      and supabase/functions/_shared/measures.json, the household measures of measures.csv for the dietitian's list (D153).

Dish lines:  slug;name_tr;name_en;name_de;category;group;slots;portion_label_tr;portion_g;contains;season;recipe
  group: the exchange group (D153, provisional until the registered dietitian signs), one of GROUPS; README has the rules.
  portion_label_tr is "<number> <unit>" with an optional "(<amount> g|ml)"; its English and German forms come from UNITS below.
  recipe is "ingredient=grams,ingredient=grams" for ONE portion, raw weights, added fat and salt included.
  slots: any of B (breakfast) L (lunch) D (dinner) S (snack) E (evening snack); "-" when not a menu item.
  contains: any of meat_poultry seafood gluten lactose nuts, separated by spaces; "-" for none.
  season: months 1-12 separated by spaces; "-" for all year.
"""
import csv, json, pathlib, re, sys

HERE = pathlib.Path(__file__).parent
NUTRIENTS = {"kcal": ("Energy", "KCAL"), "protein_g": ("Protein", "G"), "fat_g": ("Total lipid (fat)", "G"), "carbs_g": ("Carbohydrate, by difference", "G"),
             "fiber_g": ("Fiber, total dietary", "G"), "sugar_g": ("Sugars, Total", "G"), "sodium_mg": ("Sodium, Na", "MG")}
FIELDS = list(NUTRIENTS)
CATEGORIES = {"protein", "vegetable", "fruit", "bread", "grain", "dairy", "fat", "sweet", "sugary_drink", "drink", "mixed"}
SLOTS = {"B": "breakfast", "L": "lunch", "D": "dinner", "S": "snack", "E": "evening_snack"}
# Exchange groups (D152, D153) and the categories each may hold; "none" (no swap is offered) fits every category.
GROUPS = {"starch": {"bread", "grain"}, "lean_protein": {"protein", "dairy"}, "fatty_protein": {"protein", "dairy"}, "milk": {"dairy"},
          "fruit": {"fruit"}, "fat": {"fat", "dairy"}, "free_vegetable": {"vegetable"}, "none": CATEGORIES}
# The household measures a dietitian's list is written in (measures.csv); "yk", "tk" are read as yemek kaşığı, tatlı kaşığı.
MEASURE_UNITS = {"yemek kaşığı", "tatlı kaşığı", "su bardağı", "çay bardağı", "fincan", "dilim", "adet", "kase", "avuç"}
EXCLUSIONS = {"meat_poultry", "seafood", "gluten", "lactose", "nuts"}
# Portion labels are written in Turkish and translated here. unit: (English one, English many, German one, German many)
UNITS = {"porsiyon": ("portion", "portions", "Portion", "Portionen"), "adet": ("piece", "pieces", "Stück", "Stück"), "dilim": ("slice", "slices", "Scheibe", "Scheiben"),
         "kase": ("bowl", "bowls", "Schale", "Schalen"), "küçük kase": ("small bowl", "small bowls", "kleine Schale", "kleine Schalen"),
         "yemek kaşığı": ("tbsp", "tbsp", "EL", "EL"), "tatlı kaşığı": ("tsp", "tsp", "TL", "TL"), "avuç": ("handful", "handfuls", "Handvoll", "Handvoll"),
         "su bardağı": ("glass", "glasses", "Glas", "Gläser"), "bardak": ("glass", "glasses", "Glas", "Gläser"), "çay bardağı": ("tea glass", "tea glasses", "Teeglas", "Teegläser"),
         "fincan": ("cup", "cups", "Tasse", "Tassen"), "büyük fincan": ("large cup", "large cups", "große Tasse", "große Tassen"),
         "orta boy": ("medium", "medium", "Stück, mittelgroß", "Stück, mittelgroß"), "tam": ("whole", "whole", "ganze", "ganze"),
         "şiş": ("skewer", "skewers", "Spieß", "Spieße"), "kare": ("square", "squares", "Stück", "Stück"), "şişe": ("bottle", "bottles", "Flasche", "Flaschen"),
         "kutu": ("can", "cans", "Dose", "Dosen"), "küçük kutu": ("small carton", "small cartons", "kleine Packung", "kleine Packungen"),
         "küçük paket": ("small bag", "small bags", "kleine Tüte", "kleine Tüten"), "küçük salkım": ("small bunch", "small bunches", "kleine Rispe", "kleine Rispen"),
         "tabak": ("plate", "plates", "Teller", "Teller"), "küçük tabak": ("small plate", "small plates", "kleiner Teller", "kleine Teller"),
         "top": ("scoop", "scoops", "Kugel", "Kugeln"), "yumurta": ("egg", "eggs", "Ei", "Eier")}
WHOLE = {"yarım": ("half", "½ Stück"), "yarım ekmek": ("half a loaf", "½ Brot"), "yarım ayva": ("half a quince", "½ Quitte"), "2 yumurtalı": ("made with 2 eggs", "aus 2 Eiern"),
         "1 domates, 1 biber": ("1 tomato, 1 pepper", "1 Tomate, 1 Paprika"), "1 kase yoğurt, 3 ceviz": ("1 bowl of yoghurt, 3 walnuts", "1 Schale Joghurt, 3 Walnüsse")}


def translate_label(label, category):
    """'1 kase (250 g)' -> ('1 bowl (250 g)', '1 Schale (250 g)'); None when a word is not in the tables above."""
    m = re.fullmatch(r"(.+?)(?: \((\d+(?:,\d+)?) (g|ml)\))?", label)
    head, amount, unit = m.groups()
    if head in WHOLE: en, de = WHOLE[head]
    else:
        n, _, word = head.partition(" ")
        if not n.isdigit() or word not in UNITS: return None
        u = UNITS["adet"] if word == "dilim" and category in ("sweet", "grain") else UNITS[word]  # a piece of cake or börek, a slice of bread or cheese
        en, de = f"{n} {UNITS[word][0 if n == '1' else 1]}", f"{n} {u[2 if n == '1' else 3]}"
    if amount: en, de = f"{en} ({amount.replace(',', '.')} {unit})", f"{de} ({amount} {unit})"
    return en, de


def resolve(usda):
    usda = pathlib.Path(usda)
    rows = lambda name: csv.DictReader(open(usda / name, newline="", encoding="utf-8"))
    ids = {}
    for n in rows("nutrient.csv"):
        for field, (name, unit) in NUTRIENTS.items():
            if n["name"] == name and n["unit_name"] == unit: ids[n["id"]] = field
    assert len(set(ids.values())) == len(FIELDS), f"nutrients not found: {set(FIELDS) - set(ids.values())}"
    foods = {f["description"].lower(): (f["fdc_id"], f["description"]) for f in rows("food.csv")}
    src = list(csv.DictReader(open(HERE / "ingredients.src.csv", newline="", encoding="utf-8"), delimiter=";"))
    wanted, missing = {}, []
    for r in src:
        hit = foods.get(r["usda_description"].lower())
        if hit: wanted[hit[0]] = wanted.get(hit[0], []) + [r]
        else: missing.append(r)
    values = {}
    for fn in rows("food_nutrient.csv"):
        if fn["fdc_id"] in wanted and fn["nutrient_id"] in ids: values.setdefault(fn["fdc_id"], {})[ids[fn["nutrient_id"]]] = float(fn["amount"])
    out = []
    for fdc, rs in wanted.items():
        for r in rs: out.append({"id": r["id"], "name_tr": r["name_tr"], "fdc_id": fdc, "usda_description": r["usda_description"], **{f: values.get(fdc, {}).get(f, 0.0) for f in FIELDS}})
    order = {r["id"]: n for n, r in enumerate(src)}
    out.sort(key=lambda r: order[r["id"]])
    with open(HERE / "ingredients.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=["id", "name_tr", "fdc_id", "usda_description"] + FIELDS, delimiter=";", lineterminator="\n"); w.writeheader(); w.writerows(out)
    print(len(out), "ingredients resolved;", len(missing), "not found")
    for r in missing:
        words = [w.strip(",()").lower() for w in r["usda_description"].split()[:3]]
        cands = [d for d in foods if all(w in d for w in words[:2])][:6]
        print(f"  {r['id']}: '{r['usda_description']}' -> candidates: {[foods[c][1] for c in cands]}")
    no_energy = [r["id"] for r in out if not r["kcal"] and r["id"] not in ("su", "tuz", "cay", "kahve")]
    if no_energy: print("  without energy value:", no_energy)


def build():
    ing = {r["id"]: r for r in csv.DictReader(open(HERE / "ingredients.csv", newline="", encoding="utf-8"), delimiter=";")}
    foods, problems = [], []
    for path in sorted((HERE / "dishes").glob("*.csv")):
        for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            if not line.strip() or line.startswith("#"): continue
            parts = line.split(";")
            if len(parts) != 12: problems.append(f"{path.name}:{n} has {len(parts)} fields"); continue
            slug, name_tr, name_en, name_de, cat, group, slots, label, grams, contains, season, recipe = [p.strip() for p in parts]
            tot = dict.fromkeys(FIELDS, 0.0); raw = 0.0
            for item in recipe.split(","):
                k, _, g = item.partition("=")
                if k.strip() not in ing: problems.append(f"{slug}: unknown ingredient {k.strip()}"); continue
                g = float(g); raw += g
                for f in FIELDS: tot[f] += float(ing[k.strip()][f]) * g / 100
            if cat not in CATEGORIES: problems.append(f"{slug}: category {cat}")
            if cat not in GROUPS.get(group, ()): problems.append(f"{slug}: exchange group '{group}' for category {cat}")
            if slots != "-" and not set(slots) <= set(SLOTS): problems.append(f"{slug}: slots {slots}")
            if contains != "-" and not set(contains.split()) <= EXCLUSIONS: problems.append(f"{slug}: contains {contains}")
            labels = translate_label(label, cat)
            if not labels: problems.append(f"{slug}: portion label '{label}' has no translation"); labels = ("", "")
            foods.append({"slug": slug, "portion_label_en": labels[0], "portion_label_de": labels[1], "name_tr": name_tr, "name_en": name_en, "name_de": name_de, "category": cat, "exchange_group": group,
                          "menu_slots": " ".join(SLOTS[s] for s in slots) if slots != "-" else "", "portion_label_tr": label, "portion_g": float(grams),
                          "contains": "" if contains == "-" else contains, "in_season": "" if season == "-" else season,
                          "kcal": round(tot["kcal"]), "protein_g": round(tot["protein_g"], 1), "carbs_g": round(tot["carbs_g"], 1), "fat_g": round(tot["fat_g"], 1),
                          "fiber_g": round(tot["fiber_g"], 1), "sugar_g": round(tot["sugar_g"], 1), "sodium_mg": round(tot["sodium_mg"]), "recipe": recipe, "_file": path.stem, "_raw": raw})
    slugs = [f["slug"] for f in foods]
    problems += [f"duplicate slug {s}" for s in set(slugs) if slugs.count(s) > 1]
    names = [f["name_tr"].lower() for f in foods]
    problems += [f"duplicate name {s}" for s in set(names) if names.count(s) > 1]
    for f in foods:  # plausibility: energy must agree with the macros, and density must be possible
        macro = 4 * f["protein_g"] + 4 * f["carbs_g"] + 9 * f["fat_g"]
        if f["kcal"] > 40 and abs(macro - f["kcal"]) > 0.15 * f["kcal"] + 10 and "alkol" not in f["recipe"]: problems.append(f"{f['slug']}: {f['kcal']} kcal but macros give {round(macro)}")
        per100 = 100 * f["kcal"] / f["portion_g"]
        if per100 > 900 or (per100 < 5 and f["category"] not in ("drink",)): problems.append(f"{f['slug']}: {round(per100)} kcal per 100 g")
        # A free vegetable has no added fat: at most 50 kcal and 2 g of fat a portion (D156; an oiled salad is vegetable plus fat, D155).
        if f["exchange_group"] == "free_vegetable" and (f["kcal"] > 50 or f["fat_g"] > 2): problems.append(f"{f['slug']}: free_vegetable with {f['kcal']} kcal and {f['fat_g']} g fat (over 50 kcal or 2 g)")
        if f["sodium_mg"] > 2300: problems.append(f"{f['slug']}: sodium {f['sodium_mg']} mg in one portion")
    cols = ["slug", "name_tr", "name_en", "name_de", "category", "exchange_group", "menu_slots", "portion_label_tr", "portion_label_en", "portion_label_de", "portion_g", "contains", "in_season", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sugar_g", "sodium_mg", "recipe"]
    with open(HERE / "foods_tr.csv", "w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=cols, delimiter=";", lineterminator="\n", extrasaction="ignore"); w.writeheader(); w.writerows(foods)
    write_seed(foods, cols[:-1])
    problems += write_measures(foods)
    return foods, problems


def write_measures(foods):
    """measures.csv -> supabase/functions/_shared/measures.json ({unit: {applies_to: grams}}); returns its problems. applies_to is
    a food's slug, a category or "*"; the most specific row wins (dietitianList.ts gramsOf)."""
    problems, out = [], {}
    known = {"*"} | CATEGORIES | {f["slug"] for f in foods}
    for n, r in enumerate(csv.DictReader(open(HERE / "measures.csv", newline="", encoding="utf-8"), delimiter=";"), 2):
        where = f"measures.csv:{n}"
        if r["unit"] not in MEASURE_UNITS: problems.append(f"{where}: unit '{r['unit']}'")
        if r["applies_to"] not in known: problems.append(f"{where}: applies_to '{r['applies_to']}'")
        if not r["source"].strip(): problems.append(f"{where}: no source")
        try: grams = float(r["grams"])
        except ValueError: grams = 0
        if not 0 < grams <= 500: problems.append(f"{where}: grams '{r['grams']}'")
        if r["applies_to"] in out.get(r["unit"], {}): problems.append(f"{where}: {r['unit']} for {r['applies_to']} twice")
        out.setdefault(r["unit"], {})[r["applies_to"]] = grams
    problems += [f"measures.csv: no row for {u}" for u in sorted(MEASURE_UNITS - set(out))]
    (HERE.parent.parent / "supabase" / "functions" / "_shared" / "measures.json").write_text(
        json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return problems


def write_seed(foods, cols):
    """supabase/seed/foods.sql: the list as the shared rows of the foods table, upserted on slug. The Supabase CLI runs seed files
    as plain SQL, so the values are written into the file. Space-separated lists become arrays; no season means all year (null)."""
    def sql(col, v):
        if col in ("menu_slots", "contains", "in_season"): return "null" if col == "in_season" and not v else "'{" + ",".join(v.split()) + "}'"
        return "'" + v.replace("'", "''") + "'" if isinstance(v, str) else repr(v)
    rows = ",\n".join("(" + ", ".join(sql(c, f[c]) for c in cols) + ")" for f in foods)
    names = ", ".join(cols[1:])
    (HERE.parent.parent / "supabase" / "seed" / "foods.sql").write_text(
        f"-- Generated by data/foods/build_foods.py from data/foods/dishes/*.csv: do not edit, run the script.\n"
        f"insert into public.foods ({', '.join(cols)}) values\n{rows}\n"
        f"on conflict (slug) where owner_id is null do update set ({names}) =\n  ({', '.join('excluded.' + c for c in cols[1:])});\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[1] == "usda":
        resolve(sys.argv[2])
    else:
        foods, problems = build()
        per = {}
        for f in foods: per[f["_file"]] = per.get(f["_file"], 0) + 1
        print(len(foods), "foods:", per)
        for p in problems: print("PROBLEM:", p)
        if "-v" in sys.argv:
            for f in foods: print(f"{f['slug']:<26} {f['portion_label_tr'][:22]:<22} {f['kcal']:>4} kcal  P{f['protein_g']:>5} K{f['carbs_g']:>5} Y{f['fat_g']:>5}  lif {f['fiber_g']:>4}  Na {f['sodium_mg']:>4}")
        sys.exit(1 if problems else 0)
