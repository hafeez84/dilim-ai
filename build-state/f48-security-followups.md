# f48 notes
- started; plan: 0016 (request log), rules.recordedOnTime, blocked list, removeFolder throw
- tests for cap (claude.test, guard.test, security, chat/menu/meal-advice) edited to request log; blocked list test in security step 3; migration file written, NOT yet applied
- 0016 applied; claude.ts release removed; guard/config comments done. next: run tests, then points 2 and 4, api.md
- point 2: rules.ts recordedOnTime + test, handler and purchases.ts use it (mobile tsc not yet run). next: point 4, docs, check.sh
- point 4 done (removeFolder exported, takes storage; test in account.test). docs api.md, rules.md done. next: check.sh, function tests, rules_check

## Result
1 cap by requests: 0016 reserve_ai_call counts ai_reservations 24h, release dropped; test claude.test "chat: the cap counts messages" failed before (3 daily_limit on 2nd message), passes; guard/security/chat/menu/meal-advice tests now fill ai_reservations.
2 recordedOnTime in rules.ts (+rules.test, rules.md); account handler and purchases.ts use it.
3 blocked_users view reads blocked_profile(); security.test step 3 failed before (null name), passes.
4 removeFolder exported, throws after 20 rounds; account.test passes.
check.sh: all checks passed; rules_check: all design numbers reproduced.
