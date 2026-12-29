#!/usr/bin/env bash
# f104: records the sweep (wipe.mp4) while wipe.yaml runs. Needs Metro on 8083 and the app signed out
# on the welcome screen (xcrun simctl keychain $UDID reset, then reopen the app).
set -uo pipefail
cd "$(dirname "$0")"
UDID=7393B9C5-0F3A-432C-B2F5-26C4090F1C6F
xcrun simctl io "$UDID" recordVideo --codec h264 --force wipe.mp4 & REC=$!
sleep 2
maestro --device "$UDID" test wipe.yaml; STATUS=$?
sleep 2; kill -INT "$REC"; wait "$REC"
exit $STATUS
