"""Build the reading sets for the top-5 complaint study: 1 to 3 star reviews of the last 12 months, 40+ characters,
newest first, at most 200 per store per app. Output: research/data/coding/<app>.jsonl (one review per line)."""
import json, pathlib, re

DATA = pathlib.Path(__file__).parent / "data"
SINCE, CAP, MIN_CHARS = "2025-12-17", 200, 40
APPS = {  # short name: (App Store id, Google Play package)
    "yazio": ("946099227", "com.yazio.android"),
    "mealbird": ("6794577462", "app.mealbird"),
    "eatbetter": ("6639614109", "com.aisparkslabs.eatbetter"),
    "foodvisor": ("1064020872", "io.foodvisor.foodvisor"),
    "fatsecret": ("347184248", "com.fatsecret.android"),
}

def sample(path, store):
    rows = json.loads(path.read_text())
    recent = [r for r in rows if r["date"] >= SINCE]
    low = sorted((r for r in recent if r["stars"] <= 3 and len(r["text"]) >= MIN_CHARS), key=lambda r: r["date"], reverse=True)
    picked = [{"id": f"{store}-{n:03d}", "store": store, "stars": r["stars"], "date": r["date"],
               "text": re.sub(r"\s+", " ", (r["title"] + ". " if r["title"] else "") + r["text"]).strip(), "source_id": r["id"]} for n, r in enumerate(low[:CAP], 1)]
    return picked, {"store": store, "all_fetched": len(rows), "last_12_months": len(recent), "stars_last_12_months": [sum(r["stars"] == s for r in recent) for s in (1, 2, 3, 4, 5)],
                    "low_star_with_text": len(low), "read": len(picked), "oldest_read": picked[-1]["date"] if picked else None}

if __name__ == "__main__":
    meta = {}
    for name, (ios, pkg) in APPS.items():
        a, ma = sample(DATA / f"reviews_{ios}.json", "ios"); b, mb = sample(DATA / f"play_reviews_{pkg}.json", "play")
        (DATA / "coding" / f"{name}.jsonl").write_text("\n".join(json.dumps({k: v for k, v in r.items() if k != "source_id"}, ensure_ascii=False) for r in a + b) + "\n")
        (DATA / "coding" / f"{name}.index.json").write_text(json.dumps({r["id"]: r["source_id"] for r in a + b}))
        meta[name] = [ma, mb]
        chars = sum(len(r["text"]) for r in a + b)
        print(f"{name:<10} ios read {ma['read']:>3} of {ma['low_star_with_text']:>3} (back to {ma['oldest_read']}) | play read {mb['read']:>3} of {mb['low_star_with_text']:>3} (back to {mb['oldest_read']}) | {chars} chars")
        print(f"{'':<10} written reviews, last 12 months, stars 1..5: ios {ma['stars_last_12_months']} play {mb['stars_last_12_months']}")
    (DATA / "coding" / "samples.json").write_text(json.dumps(meta, indent=1))
