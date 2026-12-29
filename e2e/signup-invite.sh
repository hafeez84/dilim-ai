#!/usr/bin/env bash
# One tap-through of a whole sign-up that starts from an invite link (f27).
#
# From a signed-out app: clears the sign-up answers, takes an existing profile's invite code
# from the database, opens dilimai://invite?code=<code> on the simulator, answers every
# question of the onboarding with ordinary values, signs up with a fresh e-mail address (read from the local
# mail catcher), and checks that the new profile is linked to the inviter (profiles.invited_by).
#
# Usage: e2e/signup-invite.sh            (Maestro, the app on "iPhone 17e", the stack running)
# Exit 0 only when invited_by is the inviter's id.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DEVICE="${DILIM_SIM:-iPhone 17e}"
export DILIM_SIM="$DEVICE"
DB_CONTAINER="${DILIM_DB_CONTAINER:-supabase_db_dilim-ai}"
MAILPIT_URL="${MAILPIT_URL:-http://127.0.0.1:54324}"
ARTIFACTS="$ROOT/e2e/artifacts"
mkdir -p "$ARTIFACTS"

fail() {
  echo "signup-invite: $*" >&2
  [ -n "${UDID:-}" ] && xcrun simctl io "$DEVICE" screenshot "$ARTIFACTS/signup-invite-failure.png" >/dev/null 2>&1
  exit 1
}

db() { docker exec "$DB_CONTAINER" psql -U postgres -d postgres -Atc "$1"; }

UDID="$(xcrun simctl list devices -j | python3 -c '
import json, sys
want = sys.argv[1]
for runtime in json.load(sys.stdin)["devices"].values():
    for device in runtime:
        if device["name"] == want and device["state"] == "Booted":
            print(device["udid"])
' "$DEVICE")"
[ -n "$UDID" ] || fail "no booted simulator named \"$DEVICE\""

# A fresh address on every run (local part has no plus sign, so Maestro types it as it is).
EMAIL="f27-signup-invite-$(date +%Y%m%d-%H%M%S)-$$@example.com"

echo "signup-invite: signing out"
python3 scripts/shot.py --signout | grep -q '"error":null' || fail "could not sign out"

# At least one profile to invite from; the reference user of e2e/README.md when there is none.
if [ -z "$(db 'select id from profiles limit 1;')" ]; then
  echo "signup-invite: no profile yet, creating the reference user"
  deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com \
    || fail "could not create the reference user"
fi
read -r INVITER_ID INVITE_CODE <<<"$(db 'select id, invite_code from profiles order by created_at, id limit 1;' | tr '|' ' ')"
[ -n "$INVITER_ID" ] && [ -n "$INVITE_CODE" ] || fail "could not read an invite code from profiles"

echo "signup-invite: inviting from $INVITER_ID ($INVITE_CODE) with $EMAIL"
xcrun simctl terminate "$DEVICE" com.dilimai.app >/dev/null 2>&1
xcrun simctl launch "$DEVICE" com.dilimai.app >/dev/null || fail "could not launch the app on $DEVICE"
sleep 15

# The answers of an earlier, interrupted run would resume the flow in the middle: clear them.
# (The welcome screen is read again after the link, which is opened once they are empty.)
python3 scripts/shot.py "/(onboarding)/sex?preset=empty" "$ARTIFACTS/preset.png" --wait 3 >/dev/null \
  || fail "could not clear the sign-up answers"
rm -f "$ARTIFACTS/preset.png"

xcrun simctl openurl "$DEVICE" "dilimai://invite?code=$INVITE_CODE" || fail "could not open the invite link"
# The invite route keeps the code and replaces itself with the welcome screen without showing
# anything; a moment passes before its write reaches the answers' store.
sleep 2

echo "signup-invite: answering the questions and requesting the code"
maestro --device "$UDID" test -e EMAIL="$EMAIL" e2e/signup-invite.yaml || fail "the sign-up flow failed"

# The local stack sends no mail: the code is in the mail catcher (Mailpit), subject "Dilim AI: 123456".
ENCODED_EMAIL="$(python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$EMAIL")"
CODE=""
for _ in $(seq 1 30); do
  CODE="$(curl -sf "$MAILPIT_URL/api/v1/search?query=to%3A$ENCODED_EMAIL" | python3 -c '
import json, re, sys
for message in json.load(sys.stdin).get("messages", []):
    hit = re.search(r"\b(\d{6})\b", message.get("Subject", "") + " " + message.get("Snippet", ""))
    if hit:
        print(hit.group(1))
        break
')"
  [ -n "$CODE" ] && break
  sleep 1
done
[ -n "$CODE" ] || fail "no sign-in code for $EMAIL in the mail catcher at $MAILPIT_URL"

echo "signup-invite: entering the code"
maestro --device "$UDID" test -e CODE="$CODE" e2e/signup-invite-code.yaml || fail "the code flow failed"

# The profile is written by onboarding-complete just before the tabs open; allow it a moment.
INVITED_BY=""
for _ in $(seq 1 10); do
  INVITED_BY="$(db "select p.invited_by from profiles p join auth.users u on u.id = p.id where u.email = '$EMAIL';")"
  [ -n "$INVITED_BY" ] && break
  sleep 1
done

echo
echo "e-mail:     $EMAIL"
echo "invited_by: ${INVITED_BY:-<missing>}"
echo "inviter:    $INVITER_ID"
if [ "$INVITED_BY" = "$INVITER_ID" ]; then
  echo "signup-invite: PASS"
  exit 0
fi
echo "signup-invite: FAIL (invited_by is not the inviter)" >&2
xcrun simctl io "$DEVICE" screenshot "$ARTIFACTS/signup-invite-failure.png" >/dev/null 2>&1
exit 1
