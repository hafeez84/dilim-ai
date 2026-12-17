"""Summarise research/data/reviews_*.json: star mix, complaint themes, and a reading sample.

  python3 research/analyse_reviews.py            # table of themes per app
  python3 research/analyse_reviews.py sample     # also print reviews to read (lowest and highest stars)
"""
import json, pathlib, re, sys

DATA = pathlib.Path(__file__).parent / "data"
apps = json.loads((DATA / "apps.json").read_text())
THEMES = {  # words counted in 1-2 star reviews; Turkish first, English second
    "price/paywall": r"ücret|paral[ıi]|pahal[ıi]|abonel|premium|sat[ıi]n al|ödeme|fiyat|para |parayla|pro s[üu]r|subscription|paywall|expensive|pay ",
    "charged/cancel/refund": r"iptal|iade|kart[ıi]m|hesab[ıi]mdan|çekildi|çekti|dolandır|refund|cancel|charged|scam",
    "wrong calories/recognition": r"yanl[ıi]ş|hatal[ıi]|tan[ıi]m[ıi]yor|tan[ıi]mad[ıi]|doğru değil|tutars[ıi]z|saçma|inaccurate|wrong|accura",
    "missing foods/Turkish food": r"türk yeme|türk mutfa|yemek(ler)? yok|bulam[ıi]|veri ?taban|çeşit|eksik|database|not found",
    "bugs/crashes/login": r"aç[ıi]lm[ıi]yor|donuyor|çök|kap(an|at)[ıi]yor|giri[şs] yap|hata ver|bug|crash|yüklenm|at[ıi]yor|sıfırland|silindi",
    "ads": r"reklam|\bads?\b",
    "language": r"türkçe|ingilizce|dil (seçene|deste)",
    "support": r"destek|müşteri|cevap ver|ulaş[ıa]m|support",
}

def load(i): return json.loads((DATA / f"reviews_{i}.json").read_text())

rows = []
for i, a in apps.items():
    r = load(i); low = [x for x in r if x["stars"] <= 2]; text = lambda x: (x["title"] + " " + x["text"]).lower()
    dates = sorted(x["date"] for x in r if x["date"])
    rows.append((a["trackName"][:30], i, a["averageUserRating"], a["userRatingCount"], len(r), len(low),
                 {k: sum(bool(re.search(p, text(x))) for x in low) for k, p in THEMES.items()}, dates[0] if dates else "", dates[-1] if dates else ""))
print(f"{'app':<30} {'rating':>6} {'ratings':>8} {'read':>5} {'1-2★':>5}  " + "  ".join(k.split('/')[0][:9] for k in THEMES))
for name, i, avg, n, read, low, th, d0, d1 in sorted(rows, key=lambda r: -(r[3] or 0)):
    print(f"{name:<30} {avg or 0:>6.2f} {n or 0:>8} {read:>5} {low:>5}  " + "  ".join(f"{(100 * v // low if low else 0):>8}%" for v in th.values()) + f"   {d0}..{d1}")

if "sample" in sys.argv:
    for name, i, *_ in sorted(rows, key=lambda r: -(r[3] or 0)):
        r = sorted(load(i), key=lambda x: x["date"], reverse=True)
        pick = [x for x in r if x["stars"] <= 2 and len(x["text"]) > 70][:11] + [x for x in r if x["stars"] >= 4 and len(x["text"]) > 70][:5]
        print(f"\n#### {name} ({i})")
        for x in pick: print(f"{x['stars']}★ {x['date']} | {x['title'][:50]} | {re.sub(r'\\s+', ' ', x['text'])[:300]}")
