# f78 menu quality (D138)
Status: started. Plan: 1 sodium in menuLines, 2 prompt lines, 3 menuCheck breakfast exempt, 4 evals/menus.ts measures + HBP profile, 5 gate.
Decisions: no calcium column in food list -> calcium set by slugs in one place (menuCheck.ts CALCIUM_SLUGS).
Commands: deno test -A --quiet --config supabase/functions/deno.json supabase/functions/_shared/menuCheck.test.ts ; bash scripts/check.sh
Done: menuCheck breakfast exempt (+tests, red then green); CALCIUM_SLUGS in menuCheck.ts; sodium_mg 9th column in menuLines; stub.ts stubFoods filter 8->9 (one-line edit outside my list, needed); prompt 3 lines.
Size: lines 19,771 -> 20,840 chars (+5.4%); system block 24,339 -> 25,947 chars (+6.6%, incl ~540 chars of new text). /3 => ~ +536 tokens.
Next: evals/menus.ts measures (+ m31 HBP profile in set.json, counts 30->31 in menus.test.ts, run.test.ts), run on 2 saved menus, gate.
Done: evals/menus.ts measures (sodium_mg min/max, veg_days, calcium_days, top_snack; max_repeat skips breakfast); m31 hypertension profile; counts 30->31 in menus.test.ts, run.test.ts; new measure test.
Calcium set trimmed to >=~100 mg/portion: 7 slugs. System block now 25,924 chars (+1,585, +6.5%).
Saved menus: m02 sodium 3689-4722, veg 1/7, calcium 4/7 (not lactose user), top snack suzme_yogurt x7; m15 sodium 2425-3175, veg 4/7, calcium 3/7, top snack ceviz x3.
NOTE: evals/run.ts is mid-edit by f77 (type errors/duplicate const) -> my evals tests run with --no-check until it settles. Scratch scripts in session scratchpad (m.ts, size.ts).
Next: gate (bash scripts/check.sh), supabase/tests.
Gate: all checks passed (evals 48, mobile+rest 216, functions 160); supabase/tests 53 passed. DONE, report sent.
