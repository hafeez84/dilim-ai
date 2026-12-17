"""Look for existing apps named like a candidate name on the App Store (iTunes Search API) and Google Play (search page).

  python3 research/namecheck.py "Porsi" "Dengeli AI"

A search only shows published apps. The real test is reserving the name in App Store Connect; trademarks are not checked.
"""
import json, re, sys, urllib.parse, urllib.request

UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"}

def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read().decode("utf-8", "replace")

TR = str.maketrans("ıİöÖüÜğĞşŞçÇâÂ", "iioouuggssccaa")
def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.translate(TR).lower())

def app_store(name, country):
    url = "https://itunes.apple.com/search?" + urllib.parse.urlencode({"term": name, "country": country, "entity": "software", "limit": 200})
    res = json.loads(get(url))["results"]
    key = norm(name)
    exact = [r for r in res if norm(r["trackName"]) == key]
    starts = [r for r in res if key in norm(r["trackName"]) and r not in exact]  # anywhere in the name: "AI Calorie Tracker: Tabak AI" counts
    return len(res), exact, starts

def play(name, gl):
    html = get("https://play.google.com/store/search?" + urllib.parse.urlencode({"q": name, "c": "apps", "hl": "en", "gl": gl}))
    ids = list(dict.fromkeys(re.findall(r"/store/apps/details\?id=([A-Za-z0-9_.]+)", html)))[:12]
    out = []
    for i in ids:
        try:
            page = get(f"https://play.google.com/store/apps/details?id={i}&hl=en&gl={gl}")
            m = re.search(r'<meta property="og:title" content="([^"]*)"', page)
            title = (m.group(1) if m else "?").replace(" - Apps on Google Play", "")
            dev = re.search(r'/store/apps/dev(?:eloper)?\?id=[^"]*"[^>]*><span[^>]*>([^<]*)<', page)
            out.append((title, dev.group(1) if dev else "?", i))
        except Exception as e:
            out.append((f"(error {e})", "?", i))
    return out

for name in sys.argv[1:]:
    key = norm(name)
    print(f"\n===== {name} =====")
    for c in ("tr", "us"):
        n, exact, starts = app_store(name, c)
        print(f"App Store [{c}]: {n} results; exact-name matches: {len(exact)}; other names containing it: {len(starts)}")
        for r in exact + starts[:12]:
            print(f"   {'EXACT ' if r in exact else '      '}{r['trackName']!r} by {r['artistName']} ({r.get('primaryGenreName')}) id{r['trackId']}")
    for gl in ("TR",):
        apps = play(name, gl)
        hits = [a for a in apps if key in norm(a[0])]
        print(f"Google Play [{gl}]: {len(apps)} top results checked; names containing it: {len(hits)}")
        for t, d, i in hits[:12]:
            print(f"   {'EXACT ' if norm(t) == key else '      '}{t!r} by {d} ({i})")
