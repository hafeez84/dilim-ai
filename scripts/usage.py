"""Says which band of the owner's usage rule applies (HARNESS.md, "Saving progress and stopping").

  python3 scripts/usage.py     prints one of: work | pause | stop | unknown, then the figures

The rule of 18 December 2026: work: carry on (Fable orchestrates; cheap and easy code goes to
opencode's free models, harder code to Opus builders). pause: the five-hour session has reached
60%: start nothing new, let running work finish, save state and report. stop: the week has
reached 80%: full stop. unknown: the status line has not written build-state/usage.json in the
last ten minutes.
"""
import json, pathlib, time

if __name__ == "__main__":
    f = pathlib.Path(__file__).resolve().parent.parent / "build-state" / "usage.json"
    d = json.loads(f.read_text()) if f.exists() else {}
    week = (d.get("seven_day") or {}).get("used_percentage")
    session = (d.get("five_hour") or {}).get("used_percentage")
    stale = not d or time.time() - d["updated_at"] > 600
    band = ("unknown" if stale or week is None else "stop" if week >= 80
            else "pause" if session is not None and session >= 60 else "work")
    print(band)
    print(f"week {week}% | session {session}% | read {int(time.time() - d['updated_at'])} s ago" if d else "no usage file")
