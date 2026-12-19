# f27 e2e signup + invite

Package: one tap-through of a whole sign-up that starts from an invite link.
Deliverables: `e2e/signup-invite.sh`, `e2e/signup-invite.yaml`, `e2e/signup-invite-code.yaml`, a row in
`e2e/README.md`. No app code changed.

## Result

The whole chain passes, three times in a row: invite link -> welcome -> nine questions ->
account screen -> e-mail address -> code from the mail catcher -> Today, with
`profiles.invited_by` equal to the inviter's id. No app fault was found.

## What the script does

`e2e/signup-invite.sh`:
1. signs the app out (`scripts/shot.py --signout`);
2. reads `id, invite_code` of the first profile (the reference user
   `deniz-a@example.com`, id `008c3afa-1f1f-4504-baf4-0d42950cb610`, code `53A477E3`; it creates the
   reference user only when `profiles` is empty);
3. makes a fresh address `f27-signup-invite-<date>-<time>-<pid>@example.com`;
4. restarts the app (terminate, launch, 15 s) and clears the stored sign-up answers with the
   development preset route `/(onboarding)/sex?preset=empty` (an earlier interrupted run would
   otherwise resume in the middle);
5. opens `dilimai://invite?code=<code>` and waits 2 s for the code to reach the answers' store;
6. runs `e2e/signup-invite.yaml` with `-e EMAIL=...`;
7. reads the six-digit code from the Mailpit API (`http://127.0.0.1:54324`, search
   `to:<email>`, the code is in the subject "Dilim AI: 123456");
8. runs `e2e/signup-invite-code.yaml` with `-e CODE=...`;
9. reads `profiles.invited_by` of the new user (joined to `auth.users` on the e-mail), prints
   e-mail, `invited_by` and inviter, and exits 0 only when they match.

The flows answer with ordinary values: male, 0-2 workouts, the birth date's default
(1 January, 30 years ago), 170 cm, 70.0 kg, lose weight, the default target (65.0 kg), no health
conditions, the balanced pace.

## Commands run

```sh
python3 scripts/shot.py --session
python3 scripts/shot.py --signout
xcrun simctl terminate "iPhone 17e" com.dilimai.app; xcrun simctl launch "iPhone 17e" com.dilimai.app
xcrun simctl openurl "iPhone 17e" "dilimai://invite?code=53A477E3"
maestro --device 6B3E1ED2-46A3-4F6B-8E9D-D6BF2B87AB1A hierarchy
maestro --device 6B3E1ED2-46A3-4F6B-8E9D-D6BF2B87AB1A test <exploration flow>
python3 scripts/shot.py "/(onboarding)/sex?preset=empty" <png> --wait 4
docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select ..."
e2e/signup-invite.sh        # three times
```

## The runs

Required two runs (`e2e/signup-invite.sh`):

```
e-mail:     f27-signup-invite-20261219-054802-47574@example.com
invited_by: 008c3afa-1f1f-4504-baf4-0d42950cb610
inviter:    008c3afa-1f1f-4504-baf4-0d42950cb610
signup-invite: PASS
```

```
e-mail:     f27-signup-invite-20261219-054925-48311@example.com
invited_by: 008c3afa-1f1f-4504-baf4-0d42950cb610
inviter:    008c3afa-1f1f-4504-baf4-0d42950cb610
signup-invite: PASS
```

A third run after the last script edit (removing the preset screenshot, checking `simctl launch`):

```
e-mail:     f27-signup-invite-20261219-055135-49284@example.com
invited_by: 008c3afa-1f1f-4504-baf4-0d42950cb610
inviter:    008c3afa-1f1f-4504-baf4-0d42950cb610
signup-invite: PASS
```

## Places that needed something unusual

- **`env:` in a flow wins over `maestro test -e`.** With `env: EMAIL: ...` in the YAML the app got
  the YAML's address, not the script's fresh one (the code screen said
  "sent to signup-invite@example.com"). The `env:` blocks were removed; the flows take `EMAIL` and
  `CODE` from the command line only. This is in `e2e/README.md` now.
- **The number pad has no dismiss action.** `hideKeyboard` fails on the six-box code field; the
  footer's "Verify" is tapped while the pad is up (the screen's scroll view has
  `keyboardShouldPersistTaps="handled"`). For the e-mail field the text keyboard's
  `hideKeyboard` works.
- **An option card is one accessibility element.** "Balanced" alone is not found; the element is
  "Balanced, Recommended, 70 days, ...", so the flow taps `Balanced.*` (Maestro matches the whole
  text as a regex).
- **The answers persist between runs.** An interrupted run leaves answers in the secure store, and
  the welcome screen resumes at the first unanswered question. The script clears them with the
  development preset before opening the invite link (in the other order the preset would clear
  the invite code too).
- **The mail catcher is Mailpit, not Inbucket,** at `http://127.0.0.1:54324` (`supabase status`'s
  `MAILPIT_URL`); its API is `/api/v1/search?query=to:<email>`. `signInCode()` in
  `supabase/tests/fixtures/reference.ts` uses the admin `generateLink` API and works for a known
  user; here the address has no account yet, so the app's own `signInWithOtp` (which creates it)
  is the one that sends the code, and the script reads that mail.
- **The "Open in Dilim AI?" dialog** did not appear in these runs (the app is already running when
  the URL is opened). The flow still starts with a conditional tap on "Open" for a cold start.
- Maestro's text match is exact (whole-string regex): the screen titles are asserted with their
  full text, and the welcome title is not a single element ("Your personal\nAI\ndietitian").

## Anything that looked wrong in the app

Nothing on this chain. The invite link was kept through the questions, the code was carried into
`onboarding-complete`, and the new profile came out linked to the inviter. No step had to be
worked around.

## Final state

The simulator is signed out, text size `large`, Reduce Motion off (`com.apple.Accessibility
ReduceMotionEnabled = 0`).
