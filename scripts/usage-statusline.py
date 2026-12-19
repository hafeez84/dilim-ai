#!/usr/bin/env python3
"""Status line for Claude Code that also records how much of the account's usage limits is used.

Claude Code passes a JSON object on stdin (the documented status line input). For claude.ai
subscriptions it carries rate_limits.five_hour and rate_limits.seven_day, each with
used_percentage (0 to 100) and resets_at (Unix seconds). This script prints a one-line status and
writes the two figures to build-state/usage-<account>.json (the account is the name of
CLAUDE_CONFIG_DIR, so two signed-in accounts on this Mac never mix their figures), which the build harness reads before it starts
new work (HARNESS.md, "Saving progress and stopping").

Settings entry (Claude Code settings.json):
  "statusLine": {"type": "command", "command": "python3 <repo>/scripts/usage-statusline.py", "refreshInterval": 30}
"""
import json, os, pathlib, sys, time

ACCOUNT = pathlib.Path(os.environ.get("CLAUDE_CONFIG_DIR", "~/.claude")).name.lstrip(".")
OUT = pathlib.Path(__file__).resolve().parent.parent / "build-state" / f"usage-{ACCOUNT}.json"

if __name__ == "__main__":
    d = json.load(sys.stdin)
    limits = d.get("rate_limits") or {}  # absent on API-key sessions and before the first response
    if limits:  # keep the last good file when the field is missing
        try:
            old = json.loads(OUT.read_text())
        except (OSError, ValueError):
            old = {}

        def highest(window):
            # Different responses report different figures for the same window (seen: 26% and 10%
            # within seconds, same reset time). The rule must not be passed unnoticed, so the
            # highest figure of the running window is kept; a new reset time starts again.
            new, was = limits.get(window), old.get(window)
            if new and was and was.get("resets_at") == new.get("resets_at"):
                return {**new, "used_percentage": max(new.get("used_percentage") or 0, was.get("used_percentage") or 0)}
            return new or was

        tmp = OUT.with_suffix(".tmp")
        tmp.write_text(json.dumps({"updated_at": int(time.time()), "five_hour": highest("five_hour"), "seven_day": highest("seven_day"), "last_reading": limits}, indent=1) + "\n")
        os.replace(tmp, OUT)  # a reader never sees a half-written file

    def pct(window):
        value = (limits.get(window) or {}).get("used_percentage")
        return "--" if value is None else f"{value:.0f}%"

    model = (d.get("model") or {}).get("display_name", "?")
    folder = os.path.basename((d.get("workspace") or {}).get("current_dir", ""))
    print(f"[{model}] {folder} | session {pct('five_hour')} | week {pct('seven_day')} (pause at session 80%, stop at week 65%)")
