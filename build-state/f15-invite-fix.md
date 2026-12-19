# f15-invite-fix (story 13, board 63): three defects from the architect's review

## Status
- done: all three defects, all checks green
- files: mobile/app/invite.tsx, mobile/app/profile/invite.tsx, mobile/src/lib/onboardingFlow.ts
  (+ onboardingFlow.test.ts), mobile/src/lib/onboardingStore.tsx, mobile/src/lib/api.ts,
  mobile/src/lib/invite.ts (+ invite.test.ts), mobile/app/(onboarding)/_layout.tsx (type only)

## Defect 1: invite code lost before sign-up ends
- cause confirmed: `app/invite.tsx` wrote the secure store directly, while `OnboardingProvider`
  keeps the answers in memory (read once at mount, whole object written back on every `set`);
  the next answer overwrote the code. `OnboardingAnswers` had no `inviteCode` either (f14 kept
  it out and cast in `api.ts`).
- change:
  - `onboardingFlow.ts`: `inviteCode?: string` on `OnboardingAnswers`; a stored answer only.
  - `app/invite.tsx`: wraps the route in `OnboardingProvider`, waits for `ready`, keeps the code
    with `useOnboarding().set({ inviteCode })`, then replaces to `/`. No storage access. A
    malformed code changes nothing. A `kept` ref runs the effect once per code: a later link's
    code replaces an earlier one (last link wins).
  - `onboardingStore.tsx`: `read()` waits for the write queue before reading, so a provider that
    mounts after the invite write reads the new answers, never the old ones (the cold-start race).
  - `app/(onboarding)/_layout.tsx`: `inviteCode: undefined` in the `nobody` preset (the type
    forces it).
- test first: `onboardingFlow.test.ts` written before the type had the field; the Deno type check
  failed with `TS2353 Object literal may only specify known properties, and 'inviteCode' does not
  exist in type 'OnboardingAnswers'` (the runtime assertions cannot fail on an extra property, so
  the failure is the type check; the app's tsc excludes `*.test.ts`).
- why the kept test does not import the module: `onboardingFlow.ts` imports `./format` and
  `./rules` without extensions; Deno resolves those only with `--sloppy-imports`, which the
  required command does not pass (tsc and Metro do). The behavioural version (answers with and
  without a code give the same resume step, progress and completeness) was run once:
  `deno test -A --sloppy-imports --quiet mobile/src/lib/onboardingFlow.test.ts` -> `ok | 2 passed
  | 0 failed`. The kept `onboardingFlow.test.ts` reads the source and pins the rule: `inviteCode`
  is named only in its type field, so no step, progress or completeness function reads it.
- verified on the simulator ("iPhone 17e", signed in as deniz-a@example.com; answers were empty):
  - `/invite?code=ab12cd34` -> store `{"inviteCode":"AB12CD34"}` (lower case upper-cased)
  - `/invite?code=BAD` -> store unchanged `{"inviteCode":"AB12CD34"}` (malformed changes nothing)
  - `/invite?code=ZZZZZZZZ` -> store `{"inviteCode":"ZZZZZZZZ"}` (last link wins)
  - the key was deleted afterwards (it was `null` before), so the device is as found.

## Defect 2: casts
- cause: the type lacked the field, so `api.ts` widened it with
  `(answers as OnboardingAnswers & { inviteCode?: string })` and `app/invite.tsx` cast the parsed
  store JSON.
- change: `api.ts` destructures `inviteCode` from the typed answers and spreads
  `inviteField(inviteCode)` (`invite.ts`), which returns `invite_code` only when a code is set;
  `app/invite.tsx` no longer reads storage. `invite.test.ts` covers both cases.
- could not test `onboardingRequest` itself: it is pure, but `api.ts` imports the Supabase client,
  which imports `expo-secure-store` and `react-native`; Deno cannot load it without the app's
  runtime. `inviteField` is the body fragment, tested instead.

## Defect 3: board 63 (design/screens/Davet.html, design/png/63-Davet.png)
Copied the back-only header + heading block from `app/why.tsx` (`Screen` without `title`).
Each number, board -> before:
- header row: title 20/700 beside the back button -> back button only; title 28/700
  (`typography.title`) on its own line below
- gap back -> heading block: 24 (`headerGap={space.x4}`) -> was 16 with the title in the row
- gap heading -> sentence: 8 (`space.md`)
- sentence line height: 22.5 (15 x 1.5) -> token body 1.45
- box top/bottom padding: 24 each (`space.x4`) -> 16
- box side padding: 18 -> 18 (unchanged)
- gap between label, code and button: 12 (`space.lg`) -> 10
- box radius: 24 (`radius.card`) -> 20 (`radius.panel`)
- code: Inter 700, 30/30, tracking 2.4 (0.08em x 30) -> system font via `fontWeight: '700'`,
  same size/tracking -> letters now the board's size and shape
- label: Inter 500 -> 400 plus a `fontWeight` override
- copy button: height 44 (`size.touch`), padding 0 18, radius 14 (`radius.controlSmall`),
  14/600 text, 1-line border, card background -> the 52-high `Button` secondary with 16 padding
- share button: unchanged (the primary `Button` is the board's 52/16/16-600 lime)
- simulator: `/profile/invite` vs board 63 - the box, code, label and copy button line up; the
  subtitle is one line where the board's placeholder sentence wraps to two (the null-reward copy
  is shorter), so the box sits 22.5 points higher, the spacing itself matches (checked by
  measuring the screenshot: title at 89 + status-bar inset, box at 171 + inset).

## Checks (real output)

### `cd mobile && npx tsc --noEmit` (Node 24)
```
(no output, exit code 0)
```

### `cd mobile && npx expo lint`
```
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
(no errors, exit code 0)
```

### `deno test -A --quiet mobile/src/` (project root)
```
ok | 133 passed | 0 failed (759ms)
```
(131 before; + the invite-field test and the onboarding-flow guard)

### `grep -n " as " mobile/app/invite.tsx mobile/src/lib/api.ts`
```
mobile/src/lib/api.ts:25:] as const;
mobile/src/lib/api.ts:31:/** `data` holds the other fields of the error object, such as `renews_on` of `no_changes_left`. */
mobile/src/lib/api.ts:37: * on the screen that sent the request: `invalid` inline, `not_found` as its empty state,
mobile/src/lib/api.ts:38: * `internal`, `offline` and `unknown` as the general retry message. */
mobile/src/lib/api.ts:56:    ({ ok: false, error: { code, message, status, data } }) as const;
mobile/src/lib/api.ts:62:  if (!error) return { ok: true, data: data as T }; // null only for a 204, where T is null
mobile/src/lib/api.ts:79:/** A code that arrived some other way (an error event in the chat's stream) as an ApiErrorCode. */
mobile/src/lib/api.ts:176: * the code. `stubCase` as in `mealAdvice`. */
```
- 25 and 56: `as const` on literal objects (a literal type, not a cast of data); pre-existing.
- 62: `data as T` - the Supabase function client returns `unknown`; the generic `T` is the
  declared answer type; pre-existing, not the invite code.
- 31, 37, 38, 79, 176: the English word "as" in comments.
- `mobile/app/invite.tsx`: no hits.

## Notes
- No i18n changes: `invite.title`, `invite.subtitle`, `invite.codeLabel`, `invite.copy`,
  `invite.copied` and `invite.share` already existed in tr/en/de.
- The invite route keeps its own `OnboardingProvider` (like `app/index.tsx` and the sign-up
  screen); the root layout is not mine and needed no change.
