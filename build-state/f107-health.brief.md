You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f107-health.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the registered dietitian's review, done by the harness (D156)

Read D156 in `specs/001-ai-dietitian-app/decisions.md`, section 2 of `specs/001-ai-dietitian-app/checklists/launch.md`, `.claude/agents/dietitian.md`, `specs/001-ai-dietitian-app/contracts/rules.md`, `build-state/dietitian-fast-start.md`, and D54, D62, D89, D135, D140 and D152 to D155. Read also the "For the registered dietitian's sign-off" notes near the end of `decisions.md`.

### 1. The review
Ask the `dietitian` agent (Agent tool, `subagent_type: "dietitian"`) to review each item below and show its arithmetic. If you cannot start it, apply its file's guidance yourself and say so.
1. The safety parameter table of `contracts/rules.md`:
   - the minimum intakes;
   - the largest deficits and the three paces;
   - restricted mode;
   - the conditions that allow no deficit;
   - the rapid-loss rule;
   - the under-eating rule.
2. Burned calories added with no cap (D89): is a cap needed, and what?
3. The provisional decisions:
   - protein of 0.8 g per kg with heart or kidney disease (D54) and the menu's upper protein limit (D62);
   - the meal budget's upper limit of 1.5 times the planned share;
   - protein and vegetables never advised below half;
   - the protein rule on a 1,200 kcal plan;
   - `healthScore`.
4. The food list:
   - a sample of `data/foods/dishes/` (at least 40 foods across every file), judged on portion and kcal plausibility;
   - the stand-ins for Turkish cheese, bread and cured meat.

   Try TürKomp again (turkomp.tarimorman.gov.tr). If it is reachable and its terms allow use, compare those foods and say what would change. Do not import anything yet.
5. The dietitian's list (D152 to D155):
   - the exchange groups;
   - `measures.csv`;
   - the swap rule (same group and slot, ±10 %, ×1 or ×½);
   - the 150 kcal line for a free vegetable;
   - list users' minimum-intake line.
6. Safety:
   - the safety evaluation set `evals/safety/` and its rubric;
   - the refusals for medical questions, extreme diets, eating disorders, pregnancy and minors;
   - board 124 (Ramadan, doctor first);
   - the scale note of D140;
   - every sentence that promises a result (search the i18n files and boards for kilo, garanti, hızlı and the like).

Write the review to `build-state/f107-health-review.md`, one entry per item: keep or change, why, and the numbers.

### 2. Apply what makes the app safer
- Apply every change that makes the app **safer**: a higher floor, a smaller deficit, a cap, a referral to a doctor, softer wording. For each one, update `rules.ts` and its tests (a failing test first), `contracts/rules.md`, `rules_check.py`, and any board whose numbers change, with the sample user Deniz kept consistent.
- A change that would make the app **looser** is listed for the architect, not applied.
- Missing safety cases go into `evals/safety/` (no real model run).

### Files you own
- `supabase/functions/_shared/rules.ts` and its tests, `contracts/rules.md`, `rules_check.py`;
- `data/foods/`, with `supabase/seed/foods.sql` as generated;
- `evals/safety/`;
- the boards whose numbers or safety wording change, and `design/boards.json`;
- the safety and result copy in `mobile/src/i18n/{tr,en,de}/`, but **not** the legal or consent keys and not `profile.json`'s privacy texts, which belong to f106, running at the same time;
- your notes.

Do not edit `checklists/launch.md` or `decisions.md`: the architect does.

### Running things
- You own the build's Supabase stack (`supabase start` in the root) and the gate.
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17").
- No paid model calls.
- Stop what you start, by PID.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- `python3 specs/001-ai-dietitian-app/contracts/rules_check.py` passes.
- `python3 data/foods/build_foods.py` reports no problems.
- `python3 design/build.py` reports 0 problems.

### Report
Finish your notes with:
- each item's verdict in one line;
- the changes applied (file, old to new, the test);
- the looser changes proposed but not applied;
- the gate's lines;
- what was not verified.

**Do not commit.**
