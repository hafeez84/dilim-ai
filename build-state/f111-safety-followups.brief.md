You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f111-safety-followups.md` from the first minute.

## Your work package: the safer items of the dietitian review that f107 could not apply (D161)

Read D156, D161 and `build-state/f107-health-review.md` (the "For the architect" section) and `build-state/f107-health.md`. Before a change to a pace, a deficit, the minimum intake or a sentence that promises a result, ask the `dietitian` agent (D135). Each change makes the app safer only.

1. **The rapid-loss warning** shows also on "keep" plans and the 275 plan (`mobile/app/weigh-in.tsx`). Pregnancy, an eating-disorder history and 275 users are warned too, with a doctor line. Draw a variant of board 140 first.
2. **The chat** (`chat/handler.ts`, `context.ts`) passes the user's own minimum intake to `underEating`. For a list user it passes the list's day as the target instead of maintenance.
3. **`healthScore`** scales by the share of planned meals logged, not calories eaten, so a 400 kcal day no longer scores 10 (`rules.ts`, `mobile/src/lib/logging.ts`). Add a test with the 400 kcal day.
4. **`recovery` and `day_target`**:
   - no "eat less tomorrow" or walk is offered with a no-deficit condition;
   - stacked reductions never take a day under the minimum intake (the 1,350 → 1,080 case).

   Covers the rules, `scanFlow.ts`, and a migration if `day_target` needs it.
5. **Exercise entries**:
   - at most 240 minutes each (180 if intense) and 360 a day, on the server and in the app;
   - after more than 2 hours in a day, the coach checks in once.
6. **`dietitianList.ts` swaps**:
   - refuse fixed items;
   - a sodium limit for hypertension and heart_kidney users;
   - compute the list user's minimum line from the list's own day.
7. **Onboarding**: the one-plan state at 65+ and below BMI 25, with its text and a board-10 variant.

Each server rule gets a failing test first. `contracts/rules.md` and `rules_check.py` follow the changes.

### Files you own
Everything the points name. **f110 runs before you**: start only after it has been committed. The architect will start you then.

### Running things
- Run your own build stack, Metro 8081 and "iPhone 17e". Stop them at the end, by PID.
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, "iPhone 17").
- No paid model calls.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- `python3 design/build.py` reports 0 problems.
- `rules_check.py` passes.
- Screenshots in Turkish on "iPhone 17e", beside their boards: the weigh-in warning on a keep plan, and the one-plan onboarding state.

### Report
Finish your notes with:
- each point, with how it was verified;
- the files changed;
- the gate's lines;
- what was not verified.

**Do not commit.**

### Added by the architect
8. **Dependabot alerts 16 to 18** (`mobile/package-lock.json`):
   - `@grpc/grpc-js` to 1.13.7 or later (high and low);
   - `minimatch` to 11.0.25 or later (medium).

   Find out which package pulls each in (`npm ls`). Fix them with `overrides` in `mobile/package.json`, as f90 did, only where the major version stays compatible. Show that `npm ls` resolves the fixed versions and that the gate passes. You may edit `mobile/package.json` and its lockfile for this.
