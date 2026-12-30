#!/usr/bin/env bash
# f105: a list user on "iPhone 17e" with Metro on 8081 and the build's stack (functions serve with the stub).
# Signed out first: xcrun simctl keychain $UDID reset, then reopen the app.
set -uo pipefail
cd "$(dirname "$0")"
UDID=7393B9C5-0F3A-432C-B2F5-26C4090F1C6F
EMAIL="f105-list-$(date +%Y%m%d-%H%M%S)@example.com"
maestro --device "$UDID" test -e EMAIL="$EMAIL" "${FIRST:-list-signup.yaml}" || exit 1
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
maestro --device "$UDID" test -e CODE="$CODE" list-code.yaml || exit 1
echo "$EMAIL"
