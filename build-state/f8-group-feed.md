# f8: group feed (story 12, boards 68, 95, 97)

## Status: done (checks run, see below)

## Files
- new `mobile/app/groups/[id].tsx` (board 68 + the sheets of 95 and 97)
- new `mobile/src/components/Avatar.tsx` (the 36-point round letter avatar, moved out of `blocked.tsx`)
- `mobile/app/groups/blocked.tsx`: only the avatar is now `<Avatar name={person.display_name} />` (the
  TONES/toneOf/avatar styles moved to `Avatar.tsx`); nothing else changed
- `mobile/src/lib/groupsView.ts` + `groupsView.test.ts`: `genitive`, `accusative` (tests first)
- `mobile/src/i18n/{tr,en,de}/groups.json`: the `feed.*` keys, the same keys in all three
- `mobile/app/_layout.tsx`: registered `groups/[id]` beside the other group routes
- notes: `build-state/f8-group-feed.md`

## Where each part came from
- Frame, insets, back button, error line, data loading: `mobile/app/groups/index.tsx` and `blocked.tsx`
  (padding `size.screenTop` / `size.screenSide`, bottom `max(inset, board)`, `t('profile:error')` in
  13/400 centred `colors.carbs`, load on focus, a replace to `/groups` when the row is not there).
- Keyboard + composer pinned above it: `mobile/app/(tabs)/dietitian.tsx` (KeyboardAvoidingView
  `padding` on iOS, `undefined` on Android; ScrollView `keyboardShouldPersistTaps="handled"`,
  `keyboardDismissMode="interactive"`; 48-high input + round send button; `send` icon 2.5).
- Options sheet: `Sheet` as `mobile/app/(tabs)/menu.tsx` uses it (gap passed, children only).
- Block popup: `ConfirmDialog` as `mobile/app/weight-history.tsx` uses it (two actions in a row,
  `preferred` cancel, `destructive` block).
- Post card, header, composer sizes: board 68 (`design/screens/GrupDetay.html`); sheet sizes:
  board 95; popup: board 97; all numbers from the HTML, tokens from `mobile/src/theme/tokens.ts`.
- Data: `loadGroups`, `loadFeed`, `sendPost`, `deletePost`, `likePost`, `unlikePost`, `blockUser`
  from `mobile/src/lib/groups.ts`; `ago`, `initial`, `memberLine`, `validPost`, `genitive`,
  `accusative` from `groupsView.ts`; language from `useLang()`, session/time zone from
  `useSession()` (`timeZone ?? 'Europe/Istanbul'`, as `profile/guarantee.tsx` does).

## Decisions where the brief was silent
- No `Screen` for this one: board 68 stacks a 12/500 member line under an 18/700 title beside the
  44-point back button, and `Screen`'s header has one 20/700 title only (and no subtitle). The
  frame is built like `dietitian.tsx` (the composer screen the brief named), with the group
  screens' padding and insets.
- Like text: the board draws the liked state 13/600 lime; the unliked state is 13/500 in
  `colors.textMuted` (the brief states only the colours; the muted weight is the comment row's).
- Icons: `send` (exactly the board's arrow) and `back` are Icon's. Icon.tsx has no three-dots,
  flag or block glyph and is not this package's file, so those three are drawn inline with
  `react-native-svg` exactly as the boards draw them (as `menu.tsx` draws its spinner).
- Sheet cancel and dialog labels got their own keys (`feed.cancel`, `feed.block.confirm`);
  `common.json` has no "Vazgeç".
- The delete row has no icon: the brief describes only the text in the destructive colour and
  Icon has no trash glyph. The row keeps board 95's 56-high row.
- Own-post detection is `post.user_id === useSession().session?.user.id`.
- A like ignores a second tap while its call is in flight; on failure the old `liked`/count goes
  back and the error line shows.
- A failed block closes the popup first (`ConfirmDialog` has no error slot) and shows the error
  line on the feed; the same for a failed delete.
- No `maxLength` on the composer: the board's input has none, and `validPost` is the gate the
  brief names (it counts code points, unlike `maxLength`'s UTF-16 units).
- German copy: "Gefällt mir · N", "Kommentar · N", "In die Gruppe schreiben", "Teilen",
  "Noch keine Beiträge. Sei die erste Person, die schreibt.".

## Checks (real output)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`):
- `npx tsc --noEmit` → no output, `tsc exit: 0` (clean).
- `npx expo lint` → only the .env lines (`env: load .env`, `env: export EXPO_PUBLIC_...`), `lint exit: 0`.

From the project root:
- `deno test -A --quiet mobile/src/` → `ok | 126 passed | 0 failed (563ms)`.

Typed routes: `.expo/types/router.d.ts` (generated, gitignored) was regenerated with expo's own
`regenerateDeclarations` (the method of f7), so `/groups/[id]` exists and the three older
`/groups/${string}` errors are gone. The expected errors naming `/groups/comments` and
`/groups/report` did **not** appear: with this expo-router version `/groups/<one segment>?<query>`
is assignable to the `/groups/[id]` route (`SingleRoutePart<string>` is `string`), so tsc stays
clean. Both are written as plain strings, uncast, and the files were not created; the object form
would have been an error, but the brief asked for plain strings.

`git status --short`: my files (`mobile/app/groups/` untracked with the earlier group screens,
`mobile/src/components/Avatar.tsx`, the three `groups.json`, `groupsView.ts`/`.test.ts`,
`_layout.tsx`) plus the other packages' uncommitted ones (`profile/index.tsx`, `build-state/f8*`,
`f9-comments-report.brief.md`).

## Not done / not verifiable
- No simulator in this session: the screen was not compared with `design/png/68-GrupDetay.png`;
  every size was taken from the HTML.
- The feed, like, send, delete and block calls were not exercised against the local stack (the data
  layer is already tested; the screen only calls it).
- `groups/comments` and `groups/report` do not exist yet (package f9); until they do, expo-router
  would open `/groups/[id]` with id "comments"/"report", which then replaces to `/groups`.
