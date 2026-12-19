# f14-invite (story 13, board 63, FR-141)

## Status
- server tests written first, saw fail, then implemented -> pass
- mobile invite lib tests written -> pass
- mobile screens/routes/i18n/store wiring implemented
- running required checks now

## Files changed (owned)
- supabase/functions/onboarding-complete/handler.ts
- supabase/tests/functions/onboarding-complete.test.ts
- mobile/src/lib/invite.ts (new)
- mobile/src/lib/invite.test.ts (new)
- mobile/app/profile/invite.tsx (new)
- mobile/app/invite.tsx (new)
- mobile/app/_layout.tsx (registered profile/invite + invite routes only)
- mobile/app/profile/index.tsx (wired "Arkadaşını davet et" row onPress only)
- mobile/src/i18n/tr/profile.json (invite keys)
- mobile/src/i18n/en/profile.json (invite keys)
- mobile/src/i18n/de/profile.json (invite keys)
- mobile/src/lib/onboardingFlow.ts (added inviteCode to OnboardingAnswers)
- mobile/src/lib/api.ts (OnboardingRequest/Response + onboardingRequest carries invite_code)

## What I copied from
- Invite link route/pattern: mobile/app/groups/join.tsx + mobile/src/lib/groupsView.ts (inviteLink/tokenFrom style) -> made pure invite.ts (inviteUrl/codeFrom) and app/invite.tsx route handler.
- Share sheet + dashed invite box structure: mobile/app/groups/new.tsx.
- Profile screen structure/toast/error pattern: mobile/app/profile/index.tsx, mobile/app/profile/support.tsx, mobile/src/components/Toast.tsx.
- Profile own-column read pattern: mobile/src/lib/profile.ts (useFocused) and direct supabase select pattern from profile/reminders.tsx; used direct load with visible error state for invite screen.
- Onboarding sign-up carry/send: mobile/src/lib/onboardingStore.tsx (secure store persistence of answers), mobile/src/lib/onboardingFlow.ts, mobile/src/lib/api.ts (onboardingRequest -> completeOnboarding), mobile/app/(auth)/sign-up.tsx.

## Decisions where brief was silent
- Invite code stored in onboarding answers as `inviteCode` (camelCase in app) and sent as `invite_code` to onboarding-complete; same secure-store payload key `dilimai.onboarding` (no new store).
- `app/invite.tsx` writes inviteCode directly into the existing secure-store onboarding payload (best-effort, swallowed errors) then `router.replace('/')` so it works before/during sign-up; never blocks.
- Invite screen reads `profiles.invite_code` directly with supabase (visible error line on failure) instead of hiding errors like useFocused; shows placeholder dots while loading.
- `onboarding-complete` returns `invited` boolean (true only when a link was actually made this call); invalid/unknown/self/malformed/overwrite cases return invited:false and never fail the request.
- Self-invite detected by inviter id == caller id. Malformed = trim+upper then must match /^[0-9A-Z]{8}$/; lower-case accepted after upper-casing (as required).
- Second valid code never overwrites: update only when invited_by is null.
- Did not change DB schema/migration/RPC (invite_code/invited_by already exist per D87/0001_core.sql). Linking done server-side in handler after successful onboarding_complete RPC.

## Checks (to fill with real output)


## Checks (real output)

### `deno test -A --quiet --config supabase/functions/deno.json supabase/tests/functions/onboarding-complete.test.ts`
```
  heart or kidney disease: 0.8 g of protein per kg of the target (D54) ... ok (135ms)
  invite_code: links inviter when valid, never blocks sign-up (D87) ... ok (864ms)
  a target less than 1 kg away gives a keep-the-weight plan ... ok (110ms)
onboarding-complete ... ok (1s)
reference fixture: the reference plan and six weigh-ins ... ok (225ms)

ok | 2 passed (9 steps) | 0 failed (2s)
```

### `deno test -A --quiet mobile/src/`
```
the courgette and leek dishes are exactly the food list dishes made with them ... ok (798µs)
the menu's food ids from today to the end of the week ... ok (50µs)

ok | 131 passed | 0 failed (533ms)
```
(includes new `mobile/src/lib/invite.test.ts` 4 tests)

### `cd mobile && npx tsc --noEmit`
```
(no output, exit code 0)
```

### `cd mobile && npx expo lint`
```
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
(no errors, exit code 0)
```

## Notes / blockers
- I did NOT add `inviteCode` to the exported `OnboardingAnswers` type because `mobile/app/(onboarding)/_layout.tsx` (not owned) constructs a `Record<keyof OnboardingAnswers, undefined>` literal and would break. Instead `app/invite.tsx` writes `inviteCode` into the persisted secure-store JSON payload; `onboardingRequest()` reads it via a narrow cast so the code is still carried and sent. Runtime works because onboardingStore persists/loads the full JSON object.
- `expo-clipboard` was present in `mobile/node_modules/expo-clipboard` (used `setStringAsync` per its types/src).
- No schema/migration changes (not owned / not needed; `profiles.invite_code` + `invited_by` already exist). Linking done in handler after successful RPC.
- I could not visually verify board 63 on simulator (no simulator run in this step); screen structure follows board 63 sizes/copy and matches existing profile screen patterns.
