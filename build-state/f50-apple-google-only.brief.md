You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f50-apple-google-only.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: sign-in by Apple and Google only (decision D115)

Read decisions D6, D26 and D115 in `specs/001-ai-dietitian-app/decisions.md` and FR-010 in `spec.md`. The owner wants sign-in by Apple and Google only, no e-mail. Apple's sign-in is written (`mobile/src/lib/auth.ts`) and Google's is a stub; both stay behind `config.authProviders` until the owner's accounts exist. The e-mail code stays in **development builds only**, so the simulator, the Maestro flows and the owner's demo copy can still sign in.

1. **Boards first.** Board 19 (`design/screens/Hesap.html`, "Save account") and board 70 (`design/screens/Giris.html`, "Sign in") lose the e-mail button; nothing else on them changes. In `design/boards.json` retitle boards 71 and 72 "E-mail (development builds only)" and "E-mail code (development builds only)". Run `python3 design/build.py`: it must report 0 problems. If it now reports board 71 as linked from nowhere, read `build.py` for how a board without an incoming link is allowed (entry points) and use that; never add a link a release build does not have. Run `python3 design/build.py --png` and look at the PNGs of 19 and 70.
2. **The app.** In `mobile/src/lib/config.ts` add `email: __DEV__` to `authProviders`, with a one-line comment naming D115. In `mobile/app/(auth)/sign-up.tsx` and `sign-in.tsx` show the e-mail button only when `config.authProviders.email` is true. Update the header comments of `auth.ts`, `sign-up.tsx` and `sign-in.tsx` where they say e-mail is for everyone. Do not remove the e-mail screens or code. Apple is already iPhone-only (`appleAvailable`); Google stays the stub behind its flag.

### Files you own
`design/screens/Hesap.html`, `design/screens/Giris.html`, `design/boards.json`, what `design/build.py` generates (`index.html`, `screens.md`, `png/`), `design/build.py` only for point 1's last case, `mobile/src/lib/config.ts`, `mobile/src/lib/auth.ts` (comments only), `mobile/app/(auth)/sign-up.tsx`, `mobile/app/(auth)/sign-in.tsx`, an `e2e/` flow and its row in `e2e/README.md` if you add one, your notes. Touch nothing else.

### Running things
The build's local stack is stopped: start it with `supabase start` in the project root and Metro with `npx expo start --port 8081` in `mobile/`; stop both at the end (`supabase stop` in the root; Metro by its port). **Never touch the owner's demo**: `~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, the simulator "iPhone 17". Use the simulator "iPhone 17e" (`xcrun simctl boot "iPhone 17e"` if shut down).

### Checks
- `bash scripts/check.sh --db` ends with "all checks passed" (refresh the weather after the reset as `e2e/README.md` says if a step needs it).
- Development mode on "iPhone 17e": the e-mail button still shows on both screens and an existing Maestro flow that signs in by code still passes (pick one from `e2e/README.md`; say which).
- Release mode of the JavaScript (`npx expo start --no-dev --port 8081`, reload the app): no e-mail button on either screen. Screenshot both. Then turn `apple: true` on **temporarily, not committed**, and screenshot both screens beside boards 19 and 70 (`design/png/`): they must match except for the Google button, which stays off. Put `apple` back to `false` and show `git diff` has no change to it.

### Report
Finish your notes with: the files you changed and why, the summary lines of `bash scripts/check.sh --db`, each check with how it was verified, the screenshots' paths, and what was not verified.
