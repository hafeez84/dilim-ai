"""Says which band of the owner's usage rule applies (HARNESS.md, "Saving progress and stopping").

  python3 scripts/usage.py     prints one of: opus | free | stop | unknown, then the figures

opus: under 50% of the weekly limit, builders run on Opus. free: 50% to 70%, code is written through
opencode with free models and Claude only reviews and verifies. stop: over 70%. unknown: the
status line has not written build-state/usage.json in the last ten minutes.
"""
import json, pathlib, time

if __name__ == "__main__":
    f = pathlib.Path(__file__).resolve().parent.parent / "build-state" / "usage.json"
    d = json.loads(f.read_text()) if f.exists() else {}
    week = (d.get("seven_day") or {}).get("used_percentage")
    session = (d.get("five_hour") or {}).get("used_percentage")
    stale = not d or time.time() - d["updated_at"] > 600
    band = "unknown" if stale or week is None else "stop" if week > 70 else "free" if week >= 50 else "opus"
    print(band)
    print(f"week {week}% | session {session}% | read {int(time.time() - d['updated_at'])} s ago" if d else "no usage file")
