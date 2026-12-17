"""Count the complaint labels in research/data/coding/<app>.codes.json and pull verbatim quotes.

  python3 research/summarise_codes.py                 # validation and tables
  python3 research/summarise_codes.py quotes yazio CHARGE 6   # newest reviews of one app with one label
  python3 research/summarise_codes.py ids yazio ios-006 play-017   # print specific reviews with their labels

The labels were assigned by reading every review; this script only counts them.
"""
import json, pathlib, sys

C = pathlib.Path(__file__).parent / "data" / "coding"
APPS = ["yazio", "mealbird", "eatbetter", "foodvisor", "fatsecret"]
CODES = ["PAYWALL", "PRICE", "CHARGE", "REFUND", "LOCKED", "FREE_CUT", "AI_WRONG", "AI_UNSTABLE", "AI_FAIL", "AI_LIMIT",
         "DB_MISSING", "DB_WRONG", "UNITS", "ONBOARD", "UX", "FEATURE", "PLAN", "MENU", "BUG", "LOGIN", "SYNC", "NOTIF",
         "SUPPORT", "PRIVACY", "LANG", "ADS", "OTHER", "NONE"]
GROUPS = {  # broader families used in the report
    "Paying": ["PAYWALL", "PRICE", "CHARGE", "REFUND", "LOCKED", "FREE_CUT"],
    "AI and photo": ["AI_WRONG", "AI_UNSTABLE", "AI_FAIL", "AI_LIMIT"],
    "Food data": ["DB_MISSING", "DB_WRONG", "UNITS"],
    "Experience": ["ONBOARD", "UX", "FEATURE", "PLAN", "MENU"],
    "Technical": ["BUG", "LOGIN", "SYNC", "NOTIF"],
    "Service": ["SUPPORT", "PRIVACY", "LANG", "ADS"],
}


def load(app):
    reviews = [json.loads(l) for l in (C / f"{app}.jsonl").read_text().splitlines() if l.strip()]
    codes = {c["id"]: c for c in json.loads((C / f"{app}.codes.json").read_text())}
    problems = []
    ids = [r["id"] for r in reviews]
    problems += [f"not labelled: {i}" for i in ids if i not in codes]
    problems += [f"unknown id: {i}" for i in codes if i not in ids]
    for i, c in codes.items():
        bad = [x for x in [c.get("primary")] + list(c.get("codes", [])) if x not in CODES]
        if bad: problems.append(f"{i}: unknown label {bad}")
        if c.get("primary") not in c.get("codes", []): c.setdefault("codes", []).insert(0, c.get("primary"))
    return reviews, codes, problems


def share(n, d): return f"{round(100 * n / d):>3}%" if d else "  - "


def tables():
    data = {}
    for app in APPS:
        reviews, codes, problems = load(app)
        data[app] = (reviews, codes)
        print(f"{app:<10} {len(reviews)} reviews, {len(codes)} labelled, {len(problems)} problems", *problems[:5], sep="\n  " if problems else " ")
    complaints = {a: [r for r in data[a][0] if data[a][1].get(r["id"], {}).get("primary") != "NONE"] for a in APPS}
    print("\nShare of complaint reviews that mention each label (a review can carry up to 3 labels)")
    print(f"{'':<12}" + "".join(f"{a:>10}" for a in APPS) + f"{'all five':>10}")
    print(f"{'complaints':<12}" + "".join(f"{len(complaints[a]):>10}" for a in APPS) + f"{sum(len(v) for v in complaints.values()):>10}")
    for group, members in GROUPS.items():
        row = [sum(any(x in members for x in data[a][1][r["id"]]["codes"]) for r in complaints[a]) for a in APPS]
        print(f"{group.upper():<12}" + "".join(f"{share(n, len(complaints[a])):>10}" for n, a in zip(row, APPS)) + f"{share(sum(row), sum(len(v) for v in complaints.values())):>10}")
        for code in members:
            row = [sum(code in data[a][1][r["id"]]["codes"] for r in complaints[a]) for a in APPS]
            print(f"  {code:<10}" + "".join(f"{share(n, len(complaints[a])):>10}" for n, a in zip(row, APPS)) + f"{share(sum(row), sum(len(v) for v in complaints.values())):>10}")
    row = [sum("OTHER" in data[a][1][r["id"]]["codes"] for r in complaints[a]) for a in APPS]
    print(f"{'OTHER':<12}" + "".join(f"{share(n, len(complaints[a])):>10}" for n, a in zip(row, APPS)))
    print("\nMain complaint (one per review), top 6 per app, and the same split by store")
    for a in APPS:
        prim = {}
        for r in complaints[a]: prim[data[a][1][r["id"]]["primary"]] = prim.get(data[a][1][r["id"]]["primary"], 0) + 1
        top = sorted(prim.items(), key=lambda kv: -kv[1])[:6]
        print(f"{a:<10} " + ", ".join(f"{k} {share(v, len(complaints[a])).strip()}" for k, v in top))
        for store in ("ios", "play"):
            sub = [r for r in complaints[a] if r["store"] == store]
            fam = {g: sum(any(x in m for x in data[a][1][r["id"]]["codes"]) for r in sub) for g, m in GROUPS.items()}
            print(f"{'':<10} {store:<4} n={len(sub):<4}" + ", ".join(f"{g} {share(v, len(sub)).strip()}" for g, v in fam.items()))
    print("\nNo complaint (NONE):", {a: len(data[a][0]) - len(complaints[a]) for a in APPS})


def show(app, rows, codes):
    for r in rows:
        c = codes[r["id"]]
        print(f"[{r['id']} {r['stars']}★ {r['date']}] {c['primary']} {c['codes']} ({c.get('note', '')})\n   {r['text'][:420]}")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "quotes":
        app, code, n = sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 5
        reviews, codes, _ = load(app)
        hit = [r for r in reviews if code in codes[r["id"]]["codes"]]
        primary_first = sorted(hit, key=lambda r: (codes[r["id"]]["primary"] != code, -len(r["text"]) if len(r["text"]) < 300 else 0))
        show(app, primary_first[:n], codes)
    elif len(sys.argv) > 1 and sys.argv[1] == "ids":
        reviews, codes, _ = load(sys.argv[2])
        show(sys.argv[2], [r for r in reviews if r["id"] in sys.argv[3:]], codes)
    else:
        tables()
