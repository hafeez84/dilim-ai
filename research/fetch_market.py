"""Market data for Dilim AI from public Apple endpoints (no key needed).

  python3 research/fetch_market.py charts          # Health & Fitness top charts, Turkey
  python3 research/fetch_market.py search          # what a Turkish user finds for our keywords
  python3 research/fetch_market.py reviews ID...   # App Store reviews (TR storefront), newest first

Everything is written to research/data/ as JSON. Google Play has no public review feed; see market.md.
"""
import json, pathlib, sys, time, urllib.parse, urllib.request

DATA = pathlib.Path(__file__).parent / "data"
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"}
KEYWORDS = ["kalori", "kalori sayacı", "diyet", "diyetisyen", "yapay zeka diyetisyen", "kilo verme", "cal ai", "yemek fotoğraf kalori"]

def get(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.load(r)
        except Exception as e:  # the RSS endpoints drop requests now and then
            last = e; time.sleep(2 * (attempt + 1))
    print("  failed:", url, last, file=sys.stderr); return None

def lookup(ids):
    out = {}
    for i in range(0, len(ids), 50):
        r = get("https://itunes.apple.com/lookup?country=tr&id=" + ",".join(ids[i:i + 50])) or {"results": []}
        for a in r["results"]:
            out[str(a["trackId"])] = {k: a.get(k) for k in ("trackName", "sellerName", "primaryGenreName", "averageUserRating",
                "userRatingCount", "formattedPrice", "releaseDate", "currentVersionReleaseDate", "bundleId", "languageCodesISO2A", "description")}
    return out

def charts():
    res = {}
    for kind in ("topfreeapplications", "topgrossingapplications"):
        feed = get(f"https://itunes.apple.com/tr/rss/{kind}/limit=100/genre=6013/json")
        entries = (feed or {}).get("feed", {}).get("entry", [])
        res[kind] = [{"rank": n + 1, "id": e["id"]["attributes"]["im:id"], "name": e["im:name"]["label"], "seller": e["im:artist"]["label"]} for n, e in enumerate(entries)]
    ids = sorted({a["id"] for v in res.values() for a in v})
    info = lookup(ids)
    for v in res.values():
        for a in v: a.update({"rating": (info.get(a["id"]) or {}).get("averageUserRating"), "ratings": (info.get(a["id"]) or {}).get("userRatingCount")})
    (DATA / "charts_tr.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
    for kind, v in res.items():
        print(f"== {kind} (Health & Fitness, TR): {len(v)}")
        for a in v[:60]: print(f"{a['rank']:>3} {a['id']:>11} {a['name'][:52]:<52} {a['seller'][:24]:<24} {a['rating'] or 0:.1f} {a['ratings'] or 0}")

def search():
    seen, res = {}, {}
    for kw in KEYWORDS:
        r = get("https://itunes.apple.com/search?" + urllib.parse.urlencode({"term": kw, "country": "tr", "entity": "software", "limit": 25})) or {"results": []}
        res[kw] = [str(a["trackId"]) for a in r["results"]]
        for a in r["results"]: seen[str(a["trackId"])] = a
        time.sleep(1)
    (DATA / "search_tr.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
    score = {}
    for kw, ids in res.items():
        for pos, i in enumerate(ids): score.setdefault(i, []).append(f"{kw}#{pos + 1}")
    print("== apps found for our keywords, by number of keywords they rank for")
    for i, hits in sorted(score.items(), key=lambda kv: (-len(kv[1]), kv[0]))[:70]:
        a = seen[i]
        print(f"{i:>11} {a['trackName'][:48]:<48} {a.get('sellerName', '')[:22]:<22} {a.get('averageUserRating') or 0:.1f} {a.get('userRatingCount') or 0:>7} {len(hits)} {hits[0]}")

def reviews(ids):
    info = lookup(ids)
    (DATA / "apps.json").write_text(json.dumps(info, ensure_ascii=False, indent=1))
    for i in ids:
        rows = []
        for sort in ("mostrecent", "mosthelpful"):
            for page in range(1, 11):
                feed = get(f"https://itunes.apple.com/tr/rss/customerreviews/page={page}/id={i}/sortby={sort}/json")
                entries = (feed or {}).get("feed", {}).get("entry", [])
                if isinstance(entries, dict): entries = [entries]
                new = [{"id": e["id"]["label"], "stars": int(e["im:rating"]["label"]), "title": e["title"]["label"], "text": e["content"]["label"],
                        "version": e["im:version"]["label"], "date": e.get("updated", {}).get("label", "")[:10], "votes": int(e.get("im:voteSum", {}).get("label", 0))}
                       for e in entries if "im:rating" in e]
                rows += new
                if len(new) < 40: break
                time.sleep(0.5)
        uniq = list({r["id"]: r for r in rows}.values())
        (DATA / f"reviews_{i}.json").write_text(json.dumps(uniq, ensure_ascii=False, indent=1))
        name = (info.get(i) or {}).get("trackName", "?")
        print(f"{i} {name[:40]:<40} {len(uniq)} reviews, stars:", [sum(r['stars'] == s for r in uniq) for s in (1, 2, 3, 4, 5)])

if __name__ == "__main__":
    {"charts": charts, "search": search}.get(sys.argv[1], lambda: reviews(sys.argv[2:]))()
