#!/bin/bash
# Starts what a build session needs on this Mac: the stub environment files, the local Supabase
# stack and the build simulator. It does not start the two long-running servers: run those as
# background tasks of the session (the commands are printed at the end, and in HANDOVER.md).
cd "$(dirname "$0")/.." || exit 1
# Local development values only: every model call, purchase and weather reading is a stub.
# Never set AI_STUB, DEV_PURCHASES or WEATHER_STUB on a deployed project (D66).
printf 'AI_STUB=1\nCRON_SECRET=local-dev-cron-secret\nDEV_PURCHASES=1\nSTORE_WEBHOOK_SECRET=local-dev-webhook-secret\nWEATHER_STUB=1\n' > /tmp/dilim-stub.env
printf 'AI_STUB=1\nCRON_SECRET=local-dev-cron-secret\nDEV_PURCHASES=1\nSTORE_WEBHOOK_SECRET=local-demo-webhook-secret\nWEATHER_STUB=1\n' > /tmp/dilim-demo.env
supabase start 2>&1 | grep -a -i "error" | tail -2
xcrun simctl boot "iPhone 17e" 2>/dev/null
cat <<'TXT'
Now start, each as a background task of the session:
  supabase functions serve --env-file /tmp/dilim-stub.env
  cd mobile && . ~/.nvm/nvm.sh && nvm use && npx expo start --port 8081     (never with CI=1)
Then, after any database reset:
  curl -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret"
And open the app on the simulator:
  xcrun simctl launch "iPhone 17e" com.dilimai.app
TXT
