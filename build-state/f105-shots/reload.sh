#!/usr/bin/env bash
# f105: records board 02's Continue (reload under the cover) on "iPhone 17e". Needs Metro 8081 and the
# app signed out and lime: xcrun simctl keychain $UDID reset, then reopen the app.
set -uo pipefail
cd "$(dirname "$0")"
UDID=7393B9C5-0F3A-432C-B2F5-26C4090F1C6F
OUT="${1:-reload-after.mp4}"
xcrun simctl io "$UDID" recordVideo --codec h264 --force "$OUT" & REC=$!
sleep 2
maestro --device "$UDID" test reload.yaml; STATUS=$?
sleep 2; kill -INT "$REC"; wait "$REC"
exit $STATUS
