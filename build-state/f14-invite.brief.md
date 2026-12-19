You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: tests first and seen failing, a screen reproduces its board, all copy through the translation files, strict TypeScript without `any` or casts, the simplest thing that works, format server files only with `deno fmt --config supabase/functions/deno.json <files>`, no commits, install nothing). Keep notes in `build-state/f14-invite.md` from the first minute: if you are cut off, another builder continues from them.

Two other builders are working at the same time, in `mobile/app/groups/` with `design/`, and in `evals/`. If a check shows an error in their files, it is not yours: wait a minute and run it again; never edit their files.

## Your work package: inviting a friend (story 13, board 63, requirement FR-141)

Every profile already has an invite code (`profiles.invite_code`, 8 characters from 0-9 and A-Z, unique) and a column `profiles.invited_by` (`supabase/migrations/0001_core.sql`). Nothing uses them yet. Decisions taken by the architect for this package (D87):
- An invitation travels as a link: `dilimai://invite?code=<the 8 characters>`. No screen asks a new user to type a code.
- A friend who opens the link and then signs up is linked to the inviter (`invited_by`). An invitation must never stop a sign-up: a malformed, unknown or own code is ignored without an error.
- The reward is not decided yet (`inviteReward` is `null` in `mobile/src/lib/config.ts`): nothing is granted, and the screen shows the reward sentence only when a reward is configured.

### Files you own (touch nothing else)
- Server: `supabase/functions/onboarding-complete/handler.ts` and `supabase/tests/functions/onboarding-complete.test.ts`
- App: new `mobile/src/lib/invite.ts` with `invite.test.ts`; new `mobile/app/profile/invite.tsx` (board 63); new `mobile/app/invite.tsx` (the link's route); `mobile/app/_layout.tsx` (register the two routes, nothing else); `mobile/app/profile/index.tsx` (only the `onPress` of the row "Arkadaşını davet et"); `mobile/src/i18n/{tr,en,de}/profile.json` (your keys, the same in all three); and the two places that keep the sign-up's answers and send them to `onboarding-complete` (find them from `mobile/src/lib/onboardingStore.ts`), only to carry the code

### Read first
- The board `design/screens/Davet.html` with `design/png/63-Davet.png`: the source of truth for texts, sizes, spacing, colours and order.
- Finished profile screens to copy the structure from: `mobile/app/profile/support.tsx`, `mobile/app/profile/index.tsx`, `mobile/app/groups/new.tsx` (the system share sheet with React Native's `Share`, the dashed invite box) and `mobile/app/groups/join.tsx` with `mobile/src/lib/groupsView.ts` (`inviteLink`, `tokenFrom`: a link's route and its pure, tested helper; build yours the same way).
- `supabase/functions/onboarding-complete/handler.ts` and its test file, completely; `specs/001-ai-dietitian-app/contracts/api.md` for the function's contract.
- `mobile/src/components/Toast.tsx` and a screen that shows a toast; `mobile/src/lib/profile.ts` (how a screen reads a column of the user's own profile).
- For copying to the clipboard the architect has installed `expo-clipboard`: read its type definitions under `mobile/node_modules/expo-clipboard/` for the call to use (it may still be installing when you start; do the server half first).

### Server half (tests first, seen failing)
`onboarding-complete` takes an optional `invite_code` in its body. After trimming and upper-casing, a code of exactly 8 characters from 0-9 and A-Z is looked up; when a profile has it and that profile is not the caller's, the caller's `invited_by` becomes that profile's id, but only if it is still null (never overwritten). In every other case nothing is written and the call succeeds as before. The answer gains a boolean `invited` saying whether the link was made. Tests: linked by a valid code; an unknown code; the caller's own code; a malformed code (wrong length, lower case is accepted after upper-casing, other characters are not); a second call with another valid code does not overwrite. The tests need the local stack that is already running (`supabase functions serve` with the stubs); you may not reset the database (it is denied): write tests that make their own users, as the existing ones do.

### App half
- `mobile/src/lib/invite.ts` (pure, tests first): `inviteUrl(code)` gives `dilimai://invite?code=<code>`; `codeFrom(value)` takes the `code` search parameter (or undefined) and returns the upper-cased code when it is well-formed, else null.
- `mobile/app/invite.tsx`: reads `code` with `useLocalSearchParams`, keeps a well-formed one with the sign-up's answers (same place and lifetime as they have), then replaces to `/`. Nothing is shown. For a user who has already finished the sign-up nothing else happens.
- The sign-up's final call sends `invite_code` when one was kept.
- Board 63 → `mobile/app/profile/invite.tsx`: the title; the sentence under it: when `inviteReward` is null show "Kodunla katılan arkadaşların hesabınla eşleşir." (new copy), otherwise the board's sentence with the reward in place of the bracketed word (never show brackets); "Davet kodun" with the user's own `invite_code` in place of the bracketed placeholder, as the board styles it; "Kodu kopyala" copies the code and shows the toast "Kod kopyalandı" (new copy); "Davet bağlantısını paylaş" opens the system share sheet with the text "Dilim AI'a katıl: " followed by `inviteUrl(code)` (new copy). While the code is loading show only the frame; a failed load shows the error line the profile screens show.
- The profile's row "Arkadaşını davet et" opens the screen.

### Checks (paste the real last lines into your notes)
From the project root: `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/onboarding-complete.test.ts` and `deno test -A --quiet mobile/src/`.
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`.

### Report
Finish `build-state/f14-invite.md` with: the files, what you copied from where, each decision where this brief was silent, the outputs of the checks, and anything you could not do as written (stop and say why instead of working around it).
