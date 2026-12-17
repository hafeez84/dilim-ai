"""Google Play reviews for the Turkish store, newest first. Play has no public feed, so this uses the
open-source google-play-scraper package, run without installing anything into the project:

  uv run --with google-play-scraper python research/fetch_play_reviews.py com.yazio.android app.mealbird

Writes research/data/play_reviews_<package>.json (same fields as the App Store files) and play_apps.json.
"""
import json, pathlib, sys
from google_play_scraper import Sort, app, reviews

DATA = pathlib.Path(__file__).parent / "data"
COUNT = 2000  # newest reviews per app; raise for more history

info_path = DATA / "play_apps.json"
info = json.loads(info_path.read_text()) if info_path.exists() else {}
for pkg in sys.argv[1:]:
    a = app(pkg, lang="tr", country="tr")
    info[pkg] = {k: a.get(k) for k in ("title", "developer", "installs", "score", "ratings", "reviews", "histogram", "released", "inAppProductPrice", "containsAds")}
    rows, token = [], None
    while len(rows) < COUNT:
        batch, token = reviews(pkg, lang="tr", country="tr", sort=Sort.NEWEST, count=200, continuation_token=token)
        rows += batch
        if not batch or token is None or not getattr(token, "token", None): break
    out = [{"id": r["reviewId"], "stars": r["score"], "title": "", "text": r["content"] or "", "version": r.get("reviewCreatedVersion") or "",
            "date": r["at"].strftime("%Y-%m-%d"), "votes": r.get("thumbsUpCount") or 0} for r in rows]
    (DATA / f"play_reviews_{pkg}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    stars = [sum(r["stars"] == s for r in out) for s in (1, 2, 3, 4, 5)]
    print(f"{pkg:<28} {a['title'][:34]:<34} {a['developer'][:24]:<24} {a['installs']:>12} {a['score']:.2f} | {len(out)} reviews {out[-1]['date'] if out else ''}..{out[0]['date'] if out else ''} stars {stars}")
info_path.write_text(json.dumps(info, ensure_ascii=False, indent=1))
