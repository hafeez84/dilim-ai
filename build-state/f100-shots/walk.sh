#!/usr/bin/env bash
# f100: a woman's sign-up on "iPhone 17e" with Metro on 8083 (D148). Screenshots land here.
set -uo pipefail
cd "$(dirname "$0")"
UDID=7393B9C5-0F3A-432C-B2F5-26C4090F1C6F
EMAIL="f100-pink-$(date +%Y%m%d-%H%M%S)@example.com"
maestro --device "$UDID" test -e EMAIL="$EMAIL" female-signup.yaml || exit 1
CODE=""
for _ in $(seq 1 30); do
  CODE="$(curl -sf "http://127.0.0.1:54324/api/v1/search?query=to%3A$(python3 -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1]))' "$EMAIL")" | python3 -c '
import json, re, sys
for m in json.load(sys.stdin).get("messages", []):
    h = re.search(r"\b(\d{6})\b", m.get("Subject", "") + " " + m.get("Snippet", ""))
    if h: print(h.group(1)); break')"
  [ -n "$CODE" ] && break; sleep 1
done
[ -n "$CODE" ] || { echo "no code"; exit 1; }
maestro --device "$UDID" test -e CODE="$CODE" ../../e2e/signup-invite-code.yaml || exit 1
sleep 3; xcrun simctl io "$UDID" screenshot today-pink.png >/dev/null 2>&1
echo "$EMAIL"
