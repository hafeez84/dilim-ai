You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f110-coach-legal.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: "beslenme koçu" everywhere (D159) and the legal requirements in the app (D160)

Read D156, D157, D159 and D160 in `specs/001-ai-dietitian-app/decisions.md`, `legal/research.md`, `legal/tr/*.md` and the f106 notes (`build-state/f106-legal.md`, the section "Needed outside my files").

1. **D159, the rename.** The AI persona is never called "diyetisyen" (any case or suffix: diyetisyen, diyetisyenin, diyetisyenim, Diätassistent/Ernährungsberater, dietitian), in:
   - the app's texts (all i18n files in tr, en and de) and the route and tab labels; the tab becomes "Koç" / "Coach" / "Coach";
   - the boards (`design/screens/*.html`, then `python3 design/build.py`, 0 problems, and `--png` at the end);
   - the notification copy deck;
   - the store texts (`store/*.md`), with D159's store name and two lines;
   - the model's system prompts and fixed messages in `supabase/functions/` and the evaluation sets' expected wording in `evals/`;
   - the README, CLAUDE.md, HANDOVER.md and the spec, where they describe the product (do not rewrite history in decisions.md).

   Where it is introduced, say "yapay zekâ beslenme koçu". Keep "diyetisyen" where it means a real person: the user's own diyetisyen, the list feature (D143, boards 168 to 180), the legal texts' disclaimers and the agent files in `.claude/agents/`. Make a list of every remaining "diyetisyen" with why it stays (`grep -rni diyetisyen` over the repository, excluding `research/`, `build-state/` and decisions.md). Route file names may stay as they are if renaming them would break links; say which.
2. **D160 (1) the renewal reminders**: a yearly subscriber gets a reminder 30 and 7 days before renewal, as a push from the server's existing cron or trial-ending mechanism, and a card in the app. The texts follow `legal/tr/subscription-terms.md`. Write a failing test first (server). E-mail waits for a sender.
3. **D160 (2) the paywall**: before the buy button, show:
   - the price and period;
   - automatic renewal and how to cancel;
   - the withdrawal-exception line;
   - links to the terms and the privacy notice.

   Change the paywall boards first.
4. **D160 (3)**: add an unguarded route `legal/[doc]` that renders the Markdown of `legal/{lang}/*.md`. Bundle the texts, or generate a TS module from them with a script and check it in, so they cannot drift. Board 19 and the paywall link to it; the profile's privacy screens link to it too.
5. **D160 (4)**:
   - `supabase/functions/_shared/config.ts` `consentTextVersions` becomes `2026-12-30`, the same as the app.
   - The analytics switch of f108 records a consent row with its text version. Use the existing consents table if its check allows a new kind; otherwise add a migration (the next number) with a test.
   - Default off.
6. **D160 (5) retention**: delete support messages older than 2 years, `ai_calls` older than 1 year, and replaced dietitian lists (and their photos) 12 months after replacement. Use the existing cron, with a database test for each.

### Files you own
Everything the points name. No other builder runs when you start; if the architect starts one later, the architect will tell you which files it owns.

### Running things
- Run your own build stack and Metro 8081, and the simulator "iPhone 17e". Stop them at the end, by PID.
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17").
- No paid model calls.

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed".
- `python3 design/build.py` reports 0 problems.
- `rules_check.py` passes.
- Screenshots on "iPhone 17e" beside their boards: the welcome screen, Today, the tab bar, the coach chat, the paywall, the legal route opened signed out, and the renewal card. Take them in Turkish.
- The remaining-"diyetisyen" list.

### Report
Finish your notes with:
- each point, with how it was verified;
- the files changed;
- the remaining-"diyetisyen" list;
- the gate's lines;
- what was not verified.

**Do not commit.**

### Added by the architect (D161)
7. In `supabase/functions/` `prompts/system.ts` (which you edit for the rename anyway), add the four hard-limit lines of `build-state/f107-health-review.md`: minors and other people; no promised results; weight-loss medicines and surgery; exercise used to make up for food. Add or adjust their safety cases in `evals/safety/` if they are not already among s48 to s61.
