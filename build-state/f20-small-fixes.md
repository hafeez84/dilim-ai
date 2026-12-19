# f20-small-fixes

Builder work package: two review fixes. Files owned: `mobile/src/components/GroupMenu.tsx`,
`mobile/app/profile/index.tsx` (comments only). No commits, nothing installed.

## 1. Leaving/deleting a group opened a second groups list

- Cause: `GroupMenu.tsx` ended both actions with `router.replace('/groups')`. From list -> feed the
  history is [.., groups/index, groups/[id]]; replace turned it into [.., groups/index, groups/index].
- Read `mobile/node_modules/expo-router/build/global-state/router.d.ts`:
  - `navigate`: "Navigates to the provided href." (no pop-to semantics documented)
  - `replace`: "Navigates to route without appending to the history."
  - `dismissTo`: "Dismisses screens until the provided href is reached. If the href is not found,
    it will instead replace the current screen with the provided href."
- `dismissTo` is exactly the wanted behaviour, so `router.replace('/groups')` became
  `router.dismissTo('/groups')`. Implementation check: `dismissToImpl` enqueues a `POP_TO`
  (`router.js`), and expo-router's StackRouter `POP_TO` case pops to the matching route in the
  stack, else does `activeRoutes.slice(0, currentIndex).concat(route)` (replace current).
- `/groups` is `groups/index` in the same root Stack as `groups/[id]` (`mobile/app/_layout.tsx`),
  so the lookup finds it when the user came from the list.
- `dismissTo` is already the codebase's choice for this: `weekly-review.tsx` comments
  "dismissTo pops back to the tabs (navigate would push a second copy of them on top)".

## 2. Stale comments in the profile

- `mobile/app/profile/index.tsx`: top comment said rows of later stories are "drawn and inert"
  (D33); the health row's comment said board 14 belongs to story 11 and "nothing is connected
  before it"; the widgets row's comment said board 66 belongs to story 13. All these rows now
  open real screens. Groups and invitations have no inline comment left (they were wired in
  earlier packages), so only the top comment and those two inline comments were stale.
- No code changed.

## Checks

Node 24 (`source ~/.nvm/nvm.sh && nvm use`, `.nvmrc` 24 -> v24.18.0), from `mobile/`:

- `npx tsc --noEmit`: no output, exit 0 (pass).
- `npx expo lint`: last lines
  ```
  env: load .env
  env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
  ```
  no findings, exit 0 (pass).

From the project root:

- `deno test -A --quiet mobile/src/`: last line
  ```
  ok | 155 passed | 0 failed (518ms)
  ```
  `mobile/src/accessibility.test.ts` did not exist yet when this ran (the other builder was
  still writing it), so the run covers the 155 existing tests.

## Result

- Done: both fixes; only the two owned files changed (`git diff` shows one line in GroupMenu.tsx
  and three comment lines in profile/index.tsx).
- Not verified: the navigation on a running app (no device in this package); the behaviour rests
  on the expo-router type docs and the StackRouter `POP_TO` implementation quoted above.
- Assumption: "the groups list" means `groups/index` in the root Stack, which is where the feed's
  `groups/[id]` sits, so `dismissTo` finds it in history when the user came from the list.
- The groups and invitations rows in profile/index.tsx no longer carry inline comments (wired in
  earlier packages); the stale text about them was the file's top comment, now corrected.
