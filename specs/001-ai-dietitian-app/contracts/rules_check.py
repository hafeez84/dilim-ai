# Checks that the formulas written into contracts/rules.md reproduce every number on the design boards.
from datetime import date, timedelta
from math import ceil, floor

def round_to(x, step): return int(floor(x / step + 0.5)) * step   # half up
def age_on(born, d): return d.year - born.year - ((d.month, d.day) < (born.month, born.day))
def tdee(sex, born, cm, kg10, workouts, on):
    s = {"male": 5, "female": -161, "unspecified": -78}[sex]
    f = {"0-2": 1.375, "3-5": 1.55, "6+": 1.725}[workouts]
    return round_to((10 * kg10 / 10 + 6.25 * cm - 5 * age_on(born, on) + s) * f, 50)
MIN_INTAKE = {"male": 1500, "female": 1200, "unspecified": 1500}
def max_deficit(sex, born, cm, kg10, need, on):                    # D156: 1% of body weight a week, 550 from 65 or under BMI 25
    cap = 550 if age_on(born, on) >= 65 or kg10 * 1000 < 25 * cm * cm else 1000
    largest = min(cap, max(550, 11 * kg10 // 500 * 50), need - MIN_INTAKE[sex])
    return largest if largest >= 100 else 0                        # under 100 the plan keeps the weight
def days_for(kg10, deficit): return ceil(kg10 * 770 / deficit)
def macros(kcal, ref_kg, conditions=()):                          # 0.8 g/kg with heart_kidney (D54)
    p = round_to((0.8 if "heart_kidney" in conditions else 1.75) * ref_kg, 5); f = round_to(0.30 * kcal / 9, 1)
    return p, round_to((kcal - 4 * p - 9 * f) / 4, 5), f
SHARES = [("kahvalti", 23.5), ("ogle", 30), ("ara", 9), ("aksam", 31.5), ("gece", 6)]
def split(total, shares, step=10):
    out, left, tot = {}, total, sum(s for _, s in shares)
    for name, s in shares[:-1]:
        out[name] = round_to(total * s / tot, step); left -= out[name]
    out[shares[-1][0]] = left
    return out
ORDER = ["sweet", "sugary_drink", "bread", "grain", "fat", "mixed", "dairy", "fruit", "protein", "vegetable"]
def fit_plate(items, budget):
    frac = {n: 1.0 for n, _, _ in items}
    total = lambda: sum(k * frac[n] for n, k, _ in items)
    floor_of = lambda c: 0.5 if c in ("protein", "vegetable") else 0.0
    for cat in ORDER:                                   # use up one category before touching the next
        for n, k, c in sorted(items, key=lambda i: -i[1]):
            while c == cat and frac[n] > floor_of(c) and total() > budget:
                frac[n] -= 0.5
    return frac, total()

born, start, story = date(1996, 3, 14), date(2026, 12, 17), date(2026, 12, 28)
T = tdee("male", born, 178, 920, "0-2", start); assert T == 2600, T
max_def = max_deficit("male", born, 178, 920, T, start); assert max_def == 1000
for name, d, days, kcal, when in (("hizli", max_def, 93, 1600, date(2027, 3, 20)), ("dengeli", 750, 124, 1850, date(2027, 4, 20)), ("yavas", 550, 168, 2050, date(2027, 6, 3))):
    n = days_for(120, d); assert (n, T - d, start + timedelta(n)) == (days, kcal, when), (name, n, T - d, start + timedelta(n))
assert [round(round_to(d * 7 / 7700, 0.05), 2) for d in (1000, 750, 550)] == [0.9, 0.7, 0.5]
assert macros(2050, 80) == (140, 220, 68), macros(2050, 80)
assert macros(2050, 80, ("heart_kidney",)) == (65, 295, 68), macros(2050, 80, ("heart_kidney",))
assert round(92 / 1.78**2, 1) == 29.0 and round(80 / 1.78**2, 1) == 25.2
assert split(2050, SHARES) == {"kahvalti": 480, "ogle": 620, "ara": 180, "aksam": 650, "gece": 120}, split(2050, SHARES)
assert split(770, SHARES[3:]) == {"aksam": 650, "gece": 120}
plate = [("adana", 380, "protein"), ("bulgur", 190, "grain"), ("lavas", 170, "bread"), ("ayran", 75, "dairy"), ("sebze", 35, "vegetable")]
frac, tot = fit_plate(plate, 650); assert (frac["lavas"], frac["bulgur"], frac["adana"], tot) == (0.0, 0.5, 1.0, 585), (frac, tot)
assert 1280 + 585 == 1865 and 2050 - 1865 == 185 and 1280 + 850 - 2050 == 80
walk = ceil(80 / (2.8 * 90.9 / 60) / 5) * 5; assert walk == 20, walk
assert 2050 - 80 == 1970 and 80 <= 0.10 * 2050
T2 = tdee("male", born, 178, 909, "0-2", story); assert T2 == 2600, T2
assert T2 - max_deficit("male", born, 178, 909, T2, story) == 1650                             # board 57: 11 × 90.9 = 999.9 → 950
for d, kcal, when in ((550, 2050, date(2027, 5, 30)), (750, 1850, date(2027, 4, 19)), (275, 2325, date(2027, 10, 30))):
    assert (T2 - d, story + timedelta(days_for(109, d))) == (kcal, when), (d, story + timedelta(days_for(109, d)))
expected = 92.0 - 550 * (story - start).days / 7700; assert round(expected - 90.9, 1) == 0.3, expected
assert round_to(3.8 * 90.9 * 30 / 60, 10) == 170
assert split(2050, [("iftar", 44), ("ara", 17), ("sahur", 39)], 50) == {"iftar": 900, "ara": 350, "sahur": 800}
assert round(23 / 28 * 100) == 82
assert round(550 * 30 / 7700, 1) == 2.1 and round_to(550 * 30 / 7700 / 2, 0.1) == 1.1    # boards 109 to 115, result guarantee
assert (date(2026, 12, 28) - date(2026, 12, 17)).days + 1 == 12 and 30 - 12 == 18 and 45 - 30 == 15 and 92.0 - 90.9 >= 1.1 - 1e-9
def water_goal(high_c): return 2000 + (500 if high_c is not None and high_c >= 30 else 0)        # boards 53, 54: story day 2°C
assert (water_goal(2), water_goal(30), water_goal(2) // 250, 1250 // 250, 1250 + 250) == (2000, 2500, 8, 5, 1500)
# boards added with the specification
gain = tdee("female", date(2000, 5, 5), 165, 580, "0-2", start); assert gain == 1800, gain                      # board 87
assert [(gain + s, days_for(60, s), start + timedelta(days_for(60, s))) for s in (550, 275)] == [(2350, 84, date(2027, 3, 11)), (2075, 168, date(2027, 6, 3))]
assert (T, macros(T, 92)) == (2600, (160, 295, 87))                                                            # board 89, keep weight
reached = date(2027, 5, 31); keep = tdee("male", born, 178, 800, "0-2", reached)                                # board 93
assert ((reached - start).days, keep, macros(keep, 80)) == (165, 2400, (140, 280, 80)), (keep, macros(keep, 80))
# safety property over a grid of profiles: intake never under the minimum, deficit never over 1000, nor over 1% of body weight a week
# (11 kcal per kg, at least 550), nor over 550 from 65 or under BMI 25 (D156)
n = 0
for sex in MIN_INTAKE:
    for cm in range(140, 211, 5):
        for kg10 in range(400, 2001, 25):
            for w in ("0-2", "3-5", "6+"):
                for yr in (1940, 1960, 1980, 2000, 2008):
                    t = tdee(sex, date(yr, 6, 1), cm, kg10, w, start); md = max_deficit(sex, date(yr, 6, 1), cm, kg10, t, start)
                    low = yr <= 1960 or kg10 * 1000 < 25 * cm * cm
                    for d in (md, 750, 550, 275):
                        if 0 < d <= md:
                            assert t - d >= MIN_INTAKE[sex] and d <= 1000 and d <= max(550, 11 * kg10 / 10) and (d <= 550 or not low); n += 1
print("all design numbers reproduced;", n, "plan options checked against the safety limits")
print("lowest TDEE in grid:", min(tdee(s, date(1940, 6, 1), 140, 400, "0-2", start) for s in MIN_INTAKE))
