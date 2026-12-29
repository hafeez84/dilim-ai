"""Says which band of the owner's usage rule applies (HARNESS.md, "Saving progress and stopping").

  python3 scripts/usage.py     prints one of: work | pause | stop | unknown, then the figures

The rule of 18 December 2026 (evening): work: carry on (Fable is the harness master; all code is
written through opencode's free models; Claude writes no code). pause: the five-hour session has
reached 80%: start nothing new, let running work finish, save state and report. stop: the week
has reached 65%: full stop (the owner's line of 19 December 2026, afternoon, for the account this
session runs on; then the app is opened for the owner on the simulator). unknown: the status
line has not written build-state/usage-<account>.json in the last ten minutes. The account is the
name of CLAUDE_CONFIG_DIR, so each signed-in account on this Mac is measured on its own.
"""
import json, os, pathlib, time

STOP_WEEK, PAUSE_SESSION = 101, 80  # owner, 29 Dec 2026: no week line this week (free reset); was 35

if __name__ == "__main__":
    account = pathlib.Path(os.environ.get("CLAUDE_CONFIG_DIR", "~/.claude")).name.lstrip(".")
    f = pathlib.Path(__file__).resolve().parent.parent / "build-state" / f"usage-{account}.json"
    d = json.loads(f.read_text()) if f.exists() else {}
    week = (d.get("seven_day") or {}).get("used_percentage")
    session = (d.get("five_hour") or {}).get("used_percentage")
    stale = not d or time.time() - d["updated_at"] > 600
    band = ("unknown" if stale or week is None else "stop" if week >= STOP_WEEK
            else "pause" if session is not None and session >= PAUSE_SESSION else "work")
    print(band)
    print(f"{account}: week {week}% | session {session}% | read {int(time.time() - d['updated_at'])} s ago" if d else "no usage file")
