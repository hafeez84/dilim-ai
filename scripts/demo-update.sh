#!/bin/bash
# Brings the owner's demo copy (~/apps/dilim-ai-demo) up to main: files, database, native build,
# its Metro on 8082 and its functions; then installs the app on the simulator the owner sees
# ("iPhone 17", shown by Xcode's DeviceHub). Needed after a native change (a new native module);
# otherwise a checkout, `supabase migration up` and an app restart are enough (HANDOVER.md).
# It ends by running the demo's Metro in the foreground: start it as a background task.
# Logs: $TMPDIR/dilim-demo-logs.
S="${TMPDIR:-/tmp}/dilim-demo-logs"; mkdir -p "$S"
cd /Users/hafizullahqasemi/apps/dilim-ai-demo || exit 1
lsof -ti:8082 | xargs kill 2>/dev/null
pkill -f "supabase functions serve --env-file /tmp/dilim-demo.env" 2>/dev/null
sleep 2
git checkout -q -- supabase/config.toml && git checkout -q --detach main || exit 1
python3 - <<'PY'
import pathlib, re
p = pathlib.Path("supabase/config.toml"); s = p.read_text()
s = re.sub(r'^project_id = "dilim-ai"', 'project_id = "dilim-ai-demo"', s, flags=re.M)
s = re.sub(r"\b5432(\d)\b", r"5532\1", s)
s = re.sub(r"^inspector_port = 8083", "inspector_port = 8084", s, flags=re.M)
p.write_text(s)
PY
supabase migration up > "$S/demo-migrate.log" 2>&1
docker exec -i supabase_db_dilim-ai-demo psql -U postgres -d postgres -q < supabase/seed/foods.sql > /dev/null 2>&1
printf 'AI_STUB=1\nCRON_SECRET=local-dev-cron-secret\nDEV_PURCHASES=1\nSTORE_WEBHOOK_SECRET=local-demo-webhook-secret\nWEATHER_STUB=1\n' > /tmp/dilim-demo.env
nohup supabase functions serve --env-file /tmp/dilim-demo.env > "$S/demo-serve.log" 2>&1 &
cd mobile || exit 1
. ~/.nvm/nvm.sh > /dev/null 2>&1
export PATH="$(dirname "$(nvm which "$(cat .nvmrc)")"):$PATH"
npm ci > "$S/demo-npm.log" 2>&1
CI=1 npx expo prebuild --platform ios --no-install --clean > "$S/demo-prebuild.log" 2>&1
( n=0; until grep -q "Build Succeeded\|Build failed\|CommandError" "$S/demo-run.log" 2>/dev/null || [ $n -ge 90 ]; do sleep 10; n=$((n+1)); done
  sleep 25
  curl -s -m 60 -X POST http://127.0.0.1:55321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret" > "$S/demo-weather.log" 2>&1
  APP=$(xcrun simctl get_app_container "Dilim AI demo" com.dilimai.app 2>/dev/null)
  if [ -n "$APP" ]; then xcrun simctl boot "iPhone 17" 2>/dev/null; xcrun simctl bootstatus "iPhone 17" -b >/dev/null 2>&1; xcrun simctl terminate "iPhone 17" com.dilimai.app 2>/dev/null; xcrun simctl install "iPhone 17" "$APP" && xcrun simctl spawn "iPhone 17" defaults write com.dilimai.app AppleLanguages -array tr && xcrun simctl launch "iPhone 17" com.dilimai.app; xcrun simctl shutdown "Dilim AI demo" 2>/dev/null; fi
  echo "demo update finished $(date +%H:%M)" > "$S/demo-done.log" ) &
: > "$S/demo-run.log"
RCT_METRO_PORT=8082 exec npx expo run:ios --device "Dilim AI demo" --port 8082 < /dev/null > "$S/demo-run.log" 2>&1
