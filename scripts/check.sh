#!/bin/sh
# The gate of the build harness. Usage: scripts/check.sh [--db]
set -e
cd "$(dirname "$0")/.."
python3 design/build.py | cut -c1-24
python3 specs/001-ai-dietitian-app/contracts/rules_check.py | head -1
python3 data/foods/build_foods.py | cut -c1-9
if [ -f supabase/functions/deno.json ]; then
  (cd supabase/functions && deno check . && deno lint && deno test -A --quiet _shared/)
fi
if [ -f evals/run.ts ]; then
  (deno check --config supabase/functions/deno.json evals/ && deno lint evals/ && deno test -A --quiet --config supabase/functions/deno.json evals/)
fi
if [ -f mobile/package.json ]; then
  # the Expo SDK needs a newer Node than this machine's default: take the one in mobile/.nvmrc
  if [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh" && export PATH="$(dirname "$(nvm which "$(cat mobile/.nvmrc)")"):$PATH"; fi
  (cd mobile && npx tsc --noEmit && npx expo lint)
  if ls mobile/src/lib/*.test.ts mobile/src/i18n/*.test.ts >/dev/null 2>&1; then deno test -A --quiet mobile/src/; fi
fi
if [ "$1" = "--db" ]; then
  supabase db reset >/dev/null
  # The API reconnects to the database after a reset; tests that start before that fail with
  # "Database client error". Wait until both the table API and sign-in answer.
  eval "$(supabase status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY)=')"
  n=0
  until curl -sf -o /dev/null -H "apikey: $ANON_KEY" "$API_URL/rest/v1/" && curl -sf -o /dev/null -H "apikey: $ANON_KEY" "$API_URL/auth/v1/health"; do
    n=$((n + 1)); [ "$n" -gt 90 ] && { echo "the local stack did not come back after the reset" >&2; exit 1; }
    sleep 1
  done
  deno test -A --quiet --config supabase/functions/deno.json supabase/tests/
fi
echo "all checks passed"
