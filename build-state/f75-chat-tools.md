# f75 chat tools (D136 step 1)
## Done
- migration supabase/migrations/0019_chat_tools.sql written AND applied locally (supabase migration up)
- tests written (failing): supabase/tests/functions/chat.test.ts, last Deno.test "chat tools that act (D136)"
- server done: chatTools.ts (3 tools, food_id in search, ACTIONS), chat/handler.ts (proposal_id, water_glasses), prompts/chat.ts (tools + dietetics block), stub.ts (sentence-driven plain case)
- tests green: chat.test.ts (5 tests 28 steps), rls.test.ts (meal_proposals entry + checks)
- evals: user.ts stand-ins, chat.ts `calls` check, cases c31-c33, run.test/chat.test updated; evals tests 42+ green
- sim walked (iPhone 17e B, users f75-deniz@ / f75-board@example.com, ?now=2026-12-28T19:34): water chip, apple card 94 kcal, Kaydet -> chip "Ara öğüne eklendi", replay -> "used", Today 1.374 + Elma 94 kcal row, Düzelt -> /food/search q=Elma, "Planım nasıl?" -> open_plan -> pace screen
- shots: build-state/f75-shots/compare-137.png, saved.png, today-elma.png
- free model (nvidia/nemotron-3.5-super-vl:free, key from keychain, no AI_TIER): c31+c33 then c32; ~9 requests (3 calls/question, inferred from tokens); all three tools called right; answers duplicated text, c31 leaked an English reasoning line; RESULTS.md + 2 JSON files in evals/
- gate: scripts/check.sh "all checks passed" (136 boards 0 problems; _shared 155 passed; evals 43 passed; mobile 215 passed)
- supabase/tests with 0019 applied (no reset): 53 passed (408 steps) 0 failed
- evals/README.md: chat 33 questions, `calls`
## Now
- done; report sent
## Left
- architect: reset gate (scripts/check.sh --db); commit
- not done (outside files): specs data-model.md/api.md for meal_proposals, log_meal_proposal, chat_messages.proposal_id/water_glasses
## Decided
- proposal store: new table meal_proposals (chat_messages.action is a checked text, no payload); one open per user (partial unique index), state open|logged|replaced; RLS select own; written by chat fn (service role)
- chat_messages gains proposal_id (fk) + water_glasses (1..4) so the app can draw card/chip from history
- confirm: SQL fn log_meal_proposal(p_proposal, p_local_date, p_eaten_at) security definer, auth.uid() only; atomic claim (update ... where state='open'); writes meals(source 'chat')+meal_items like logPortion/itemRow; returns 'logged'|'lapsed'|'replaced'|'used'|'not_found'
- search_foods now returns food_id; propose_meal accepts only ids search_foods returned in this answer
- water: one 250 ml row per glass (FR-074, GLASS_ML of logView.ts); one log_water per answer
- app done: dietitian.tsx (ProposalCard, Chip, open_plan -> /profile/personal?edit=pace, open_add/Düzelt -> /food/search), lib/chat.ts (proposal embed, logProposal), chatStream.ts actions, i18n dietitian.json x3; tsc+lint ok; mobile deno tests 215 ok
- sim walk: user f75-deniz@example.com (fixture), DILIM_SIM="iPhone 17e B", dev clock ?now=2026-12-28T19:34
## Commands
- deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/chat.test.ts --filter D136
- bash scripts/check.sh
- deno test -A --quiet --config supabase/functions/deno.json supabase/tests/
- DILIM_SIM="iPhone 17e B" python3 scripts/shot.py "/dietitian?now=2026-12-28T19:34" out.png
