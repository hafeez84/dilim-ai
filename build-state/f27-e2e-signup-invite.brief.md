You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f27-e2e-signup-invite.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: one tap-through of a whole sign-up that starts from an invite link

Each link of this chain has been checked on its own; nobody has run it in one go: a person opens an invite link, answers the sign-up's questions, signs up, and the new profile is linked to the inviter (`profiles.invited_by`). You write the flow that does it on the simulator and you run it until it passes or you have found where the app breaks. You change no app code.

### What exists (read first)
- `e2e/README.md` and the flows beside it: how the architect taps through the app with Maestro (`maestro --device <udid> test <flow>.yaml`), what was learned (waits after a screen slides in; Maestro reads the accessibility tree; a text with its own accessibility label is found by the label; the phone's "Open in Dilim AI?" dialog after `xcrun simctl openurl`, which appears sometimes and not always: handle both; a signed-out app on this simulator is in English).
- `scripts/shot.py` (read its top): `--signout`, `--session`, opening a route, saving a screenshot. The simulator "iPhone 17e" is booted with the app; Metro, the local Supabase stack and the functions (with stubs: no real model, no real mail) are running. After changing the signed-in user restart the app (`xcrun simctl terminate "iPhone 17e" com.dilimai.app`, then `launch`, then wait about 15 seconds).
- The invitation: `build-state/f14-invite.brief.md` (decision D87), `mobile/app/invite.tsx`, `mobile/src/lib/invite.ts`. The sign-up: `mobile/app/(onboarding)/`, `mobile/app/(auth)/`, the English texts in `mobile/src/i18n/en/`.
- Sign-in codes: mail is not sent anywhere; the local stack keeps it in its mail catcher (its address is printed by `supabase status`; read how `supabase/tests/fixtures/reference.ts` gets a sign-in code in `signInCode` and whether that works for an address that has no account yet, or read the code from the mail catcher's own API).
- The database can be read with `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "<select …>"`. Only read it. You may not reset the database.

### What to deliver
- `e2e/signup-invite.sh`: from a signed-out app it picks an existing profile's invite code from the database (create the reference user first if there is none: the command is in `e2e/README.md`), opens `dilimai://invite?code=<code>` on the simulator, runs the Maestro flow or flows, and at the end prints the new user's e-mail, `invited_by` and the inviter's id, and exits with 0 only if they match. It uses a fresh e-mail address at `example.com` on every run.
- `e2e/signup-invite.yaml` (several files if that is clearer): the welcome screen, every question of the sign-up answered with ordinary values, the sign-up with the e-mail address and the code, up to the first screen of the app after the sign-up. Use the texts the app really shows (English here), `waitForAnimationToEnd` or `extendedWaitUntil` where a screen slides in, and no fixed sleeps longer than needed.
- A row in the table of `e2e/README.md`.

Run it. When it passes, run it a second time to see that it is repeatable. If a step cannot pass because the app is wrong (a button that does nothing, a screen that does not come, the link's code missing at the end), stop there: save a screenshot (`xcrun simctl io "iPhone 17e" screenshot <path>`), and write in your notes the step, what you expected, what happened and what you read in the code about why. Do not work around a fault of the app and do not edit files outside `e2e/` and your notes.

Leave the simulator as you found it when you finish: signed out is fine, the text size `large`, Reduce Motion off.

### Report
Finish your notes with: the commands you ran, the output of the two runs (the printed e-mail, `invited_by`, the inviter), every place where the flow needed something unusual, and anything in the app that looked wrong on the way.
