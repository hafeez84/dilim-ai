# s4-menu-server (T080 T081 T083 T084 T085 T086) — finished, reported

## Done
- _shared/menuCheck.ts + menuCheck.test.ts (22 tests): normalize, violations, scaleDays, mainDish, eatenDays
- _shared/prompts/menu.ts: menuSystem (8-column food lines), menuMessage, promptOf, MenuPrompt
- _shared/stub.ts: STUB_WEEKS A/B, cannedMenu (skips avoided/replaced/excluded), menuStubFor (D48)
- menu/handler.ts + index.ts: generate (app D46, cron), change, rebuild, dislike; 202 + EdgeRuntime.waitUntil
- supabase/tests/functions/menu.test.ts (10 steps; seen failing on a skeleton first)
- chatTools: get_menu from rows, menuBreakfast; get_summary from first plan start (D51); tests
- chat/handler.ts greeting line (architect allowed); chat.test.ts 2 steps
- templates.ts dislikeNote; config.toml [functions.menu] verify_jwt=false
- serve process restarted (AI_STUB=1, CRON_SECRET) and serving menu; HTTP walk done

## Decisions (details in the report)
- main dish = item with most protein; repetition and 70% over PARAMS.mainMeals
- whole-day checks vs plan target (+-5% of target), protein >= 90%; eatenDays for days partly eaten outside the menu
- AI checks (consent, subscription, cap) run in each action just before work, not on every request
- STALE_MINUTES = 10 (menu/handler.ts): preparing older than that counts as failed

## State on the machine
- serve: `supabase functions serve --env-file /tmp/dilim-stub.env` from project root (background)
- HTTP test users: menu-http@example.com, menu-http2@example.com (removable)
- HTTP walk script: scratchpad http-run.ts (not in the repo)

## Commands
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- deno test -A --config supabase/functions/deno.json supabase/tests/
- deno test -A --config supabase/functions/deno.json evals/   (1 failure: evals builder's A2, not menu)
