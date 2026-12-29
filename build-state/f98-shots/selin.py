"""Selin's synthetic list (f98 boards 168-180): every kcal on the boards, from data/foods/foods_tr.csv.

  python3 build-state/f98-shots/selin.py

kcal of an item = the food's portion kcal x the multiple of its household portion (half up).
Exchange group = the food list's category: bread/grain -> ekmek, protein -> et, dairy -> süt,
fruit -> meyve, fat -> yağ, vegetable -> sebze; mixed/sweet/drink have none (no swap offered).
A swap: same group, same meal slot (menu_slots), energy within +-10 %, multiple 1 or 1/2.
"""
import csv, math, pathlib

F = {r["slug"]: r for r in csv.DictReader(open(pathlib.Path(__file__).parents[2] / "data/foods/foods_tr.csv"), delimiter=";")}
GROUP = {"bread": "ekmek", "grain": "ekmek", "protein": "et", "dairy": "süt", "fruit": "meyve", "fat": "yağ", "vegetable": "sebze"}
r = lambda x: int(math.floor(x + 0.5))
def k(slug, m=1, key="kcal"): return float(F[slug][key]) * m
def opt(items, key="kcal"): return sum(k(s, m, key) for s, m in items)

LIST = {  # slot: options; each option = [(slug, multiple of the food's portion)]
    "Sabah uyanınca": [[("su", 1)]],                           # + yarım limon: not in the food list (marked)
    "Kahvaltı": [[("tam_bugday_ekmegi", 2), ("beyaz_peynir", 1), ("haslanmis_yumurta", 1), ("yesil_zeytin", 1), ("domates_salatalik", 1)],
                 [("tam_bugday_ekmegi", 2), ("lor_peyniri", 1), ("ceviz", 1), ("domates_salatalik", 1)],
                 [("yulaf_ezmesi_sutlu", 1), ("kivi", 1)]],
    "Ara 1": [[("elma", 1)], [("armut", 1)]],
    "Öğle": [[("mercimek_corbasi", 1), ("tavuklu_salata", 1), ("tam_bugday_ekmegi", 1)],
             [("ton_balikli_salata", 1), ("tam_bugday_ekmegi", 2), ("ayran", 1)]],
    "Ara 2": [[("portakal", 1)], [("mandalina", 1)]],
    "Akşam": [[("zeytinyagli_taze_fasulye", 1), ("bulgur_pilavi", 1), ("cacik", 1), ("domates_salatalik", 1)],                      # 4 gün
              [("sebze_corbasi", 1), ("izgara_tavuk", 1), ("tam_bugday_ekmegi", 1), ("domates_salatalik", 1)],                     # 3 gün
              [("sebze_corbasi", 1), ("izgara_hindi", 1), ("tam_bugday_ekmegi", 1), ("domates_salatalik", 1)]],                    # 2 with hindi
    "Gece (sabit)": [[("kefir", 1)]],
}
for slot, opts in LIST.items():
    print(slot, [r(opt(o)) for o in opts])
lo = sum(min(r(opt(o)) for o in v) for v in LIST.values()); hi = sum(max(r(opt(o)) for o in v) for v in LIST.values())
print("day range", lo, hi, "-> rounded to 10:", r(lo / 10) * 10, r(hi / 10) * 10)

# Today, Monday 28 December 19:05: logged Kahvaltı S2, Ara 1 elma, Öğle S1, Ara 2 mandalina; picked Akşam S2 (tavuk); Gece kefir to come
eaten = [LIST["Kahvaltı"][1], LIST["Ara 1"][0], LIST["Öğle"][0], LIST["Ara 2"][1]]
plan = [LIST["Akşam"][1], LIST["Gece (sabit)"][0]]
for key in ("kcal", "protein_g", "carbs_g", "fat_g"):
    e = sum(opt(o, key) for o in eaten); d = e + sum(opt(o, key) for o in plan)
    print(f"{key}: eaten {r(e)} / list day {r(d)}  ({e / d:.3f})")
print("meals:", [r(opt(o)) for o in eaten], "akşam S2", r(opt(plan[0])), "gece", r(opt(plan[1])))

def swaps(slug, slot):
    t = k(slug); g = GROUP.get(F[slug]["category"])
    if not g: return g, []
    out = [(r(k(s, m)), m, F[s]["name_tr"], F[s]["portion_label_tr"]) for s in F for m in (1, 0.5)
           if s != slug and GROUP.get(F[s]["category"]) == g and slot in F[s]["menu_slots"].split() and abs(k(s, m) - t) <= 0.1 * t]
    return g, sorted(out, key=lambda x: abs(x[0] - t))
for item in ("izgara_tavuk", "sebze_corbasi"):
    print(item, r(k(item)), swaps(item, "dinner"))
