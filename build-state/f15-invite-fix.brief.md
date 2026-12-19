You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f15-invite-fix.md` from the first minute.

## Your work package: three defects in the invitation package (story 13, board 63)

Another builder wrote the package described in `build-state/f14-invite.brief.md` (read it: its rules are yours too; its notes are `build-state/f14-invite.md`). The server half is right and tested. The architect's review found three defects in the app half.

### Files you own (touch nothing else)
`mobile/app/invite.tsx`, `mobile/app/profile/invite.tsx`, `mobile/src/lib/onboardingFlow.ts` with its test file, `mobile/src/lib/onboardingStore.tsx`, `mobile/src/lib/api.ts`, `mobile/src/lib/invite.ts` with `invite.test.ts`, and `mobile/app/(onboarding)/_layout.tsx` only if a type forces a change there.

### Defect 1: the invite code is lost before the sign-up ends
`mobile/app/invite.tsx` writes the code straight into the secure store under the key of the sign-up answers. But the answers live in memory in `OnboardingProvider` (`mobile/src/lib/onboardingStore.tsx`): it reads the store once when the app starts and writes its whole in-memory object back on every answer (`persist(next)`). So the next answer overwrites what `invite.tsx` wrote, and on a cold start from the link the two race. The code never reaches `onboarding-complete`.

Fix the cause: the invite code is one of the sign-up's answers.
- `OnboardingAnswers` (in `mobile/src/lib/onboardingFlow.ts`) gets an optional `inviteCode?: string`. Nothing that decides the flow may depend on it: the step to resume at, the progress and "is the sign-up complete" are the same with and without it. Write that test first and see it fail where it can.
- `mobile/app/invite.tsx` stores the code through the provider's own way of changing an answer (`useOnboarding()`), after the provider has finished loading, so memory and storage agree; then it replaces to `/`. It reads and writes no storage itself. A malformed code changes nothing. Read the provider fully first: if it has no "loaded" signal you can wait on, add the smallest one.
- A code arriving when answers already hold another code replaces it (the last link opened wins).

### Defect 2: casts
`mobile/src/lib/api.ts` reads the code with `(answers as OnboardingAnswers & { inviteCode?: string })`, and `invite.tsx` casts the parsed store value. This project allows no casts. With defect 1 fixed the type has the field: `api.ts` reads `answers.inviteCode` plainly and sends `invite_code` only when it is set. If the part of `api.ts` that builds the body of `onboarding-complete` is a pure function, add a test that a kept code is sent and that no key is sent without one; if it cannot be tested without the app's runtime, say so in your notes.

### Defect 3: the invite screen does not follow board 63
Compare `mobile/app/profile/invite.tsx` with `design/screens/Davet.html` (picture `design/png/63-Davet.png`) number by number. Seen on the simulator:
- The board's header row holds only the round back button; the title "Arkadaşını davet et" is a large heading on its own line under it, with the sentence below. The app puts the title into the header row beside the back button in the small header style. Build it as the board draws it; find a finished screen with a back-only header and a large heading under it and copy that (search `mobile/app` for how `Screen` is used without a title, for example the sign-in or the paywall screens).
- The dashed box is lower than on the board and its three parts (the label "Davet kodun", the code, the button "Kodu kopyala") sit closer together; the code's letters are smaller. Take the box's padding, the gaps, the code's font size, weight and letter spacing and the button's height and padding from the HTML.
List in your notes each number you corrected.

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` (clean) and `npx expo lint`. From the project root: `deno test -A --quiet mobile/src/`. Then `grep -n " as " mobile/app/invite.tsx mobile/src/lib/api.ts` and explain every hit that is left.

### Report
Finish `build-state/f15-invite-fix.md` with, per defect: the cause you confirmed, what you changed, and the outputs of the checks.
