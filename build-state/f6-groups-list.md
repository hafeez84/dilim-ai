# f6-groups-list: boards 67 (Gruplar) and 98 (Engellenenler)

## Files (only these)
- new `mobile/app/groups/index.tsx` (board 67)
- new `mobile/app/groups/blocked.tsx` (board 98)
- new `mobile/src/i18n/{tr,en,de}/groups.json`
- `mobile/app/_layout.tsx`: register `groups/index` and `groups/blocked` in the planSaved guard
- `mobile/app/profile/index.tsx`: `rows.groups` opens `/groups`
- this note

## State
- [x] read brief, builder brief, boards 67/98, tokens, Screen/Card/ListRow/Button/Toast/Icon,
      weight-history, profile/index, profile/support, theme, groups.ts, groupsView.ts, i18n test
- [ ] write groups.json (tr/en/de)
- [ ] write `mobile/app/groups/index.tsx`
- [ ] write `mobile/app/groups/blocked.tsx`
- [ ] register routes in `_layout.tsx`, wire profile row
- [ ] checks: tsc, expo lint, deno test, git status
- [ ] report finished

## Decisions (where the brief was silent)
- to fill

## Checks (real output)
- to fill

# Finished by a second builder

## What the draft already had
- `mobile/app/groups/index.tsx` (board 67) was written in full: header/back, subtitle, the
  `loadGroups()` list reloaded on focus, `memberLine`, "Katıl" (join then open the feed), the
  "Üyesin" member card, the bottom "Arkadaşlarınla özel grup kur" row and the "Engellediklerim"
  link. It matched the board's numbers except for the lint errors below (checked against
  `design/screens/Gruplar.html`: 14 gaps, 12 card padding, 20 radius, 56 thumb, 36/12 join and
  member heights, 52/16 and 44 bottom rows).
- `mobile/app/groups/blocked.tsx` (board 98) was written in full too (the cut-off was not
  visible in the file): `loadBlocked()` on focus, 36 avatar with `initial`, 64 rows, 24 card
  radius, 16 card padding, 36/12 unblock button, the empty line and the error line. The board
  was checked the same way.
- The three `groups.json` files already had exactly the same keys
  (`title, subtitle, join, member, create, blockedLink, blocked.{title,subtitle,unblock,empty,noName}`);
  the Turkish copy is the boards' verbatim, the English and German are natural translations
  (German informal "du").
- Not done: the two routes in `_layout.tsx`, the Gruplar row's `onPress`, and any check.

## What I corrected and why
- `index.tsx` and `blocked.tsx`: `setFailed(false)` was called synchronously in the load
  effect, which `npx expo lint` rejects (`react-hooks/set-state-in-effect`). The error is now
  cleared in the `.then` callback after a successful load, as the other screens do; a failed
  reload still keeps the old list and shows the error.
- `blocked.tsx`: removed the unused `size` import (lint warning) and corrected a comment that
  named people and avatar colours this board does not draw.
- `_layout.tsx`: registered `groups/index` and `groups/blocked` inside the `planSaved` guard,
  beside `weight-history` and `profile/support`, with a one-line comment.
- `profile/index.tsx`: the `rows.groups` row now has `onPress={go('/groups')}`; the comment above
  it now says only that board 66 (widgets) still waits for story 13.

## Decisions where the brief was silent
- A group has no image in `GroupRow`, so the board's 56 dish picture is drawn as a 56 round
  muted circle with the shared bowl icon (no new component).
- A tap on a non-member row does nothing; only its "Katıl" button acts (the brief says member
  rows open the feed, and a non-member cannot read it). A member row opens `/groups/<id>`.
- A blocked person's avatar colour is picked from the name (the row has no colour), so the same
  person keeps it; the board's two names happen to land on its blue and pink.
- Spans the boards give without a line height use the browser's normal value (about 1.21 for
  Inter), like the neighbouring screens.
- The blocked screen shows the same `profile:error` line if loading or unblocking fails; the
  brief only asked for it on board 67.
- No empty state on board 67 when the user has no groups: neither the board nor the brief has
  a text for it, so none was invented.

## Checks (real output)
- `npx tsc --noEmit` (mobile/, Node 24): exit 2, exactly the two expected errors, both in
  `app/groups/index.tsx`, both because the other package's routes do not exist yet:
  - `app/groups/index.tsx(52,44): error TS2345: Argument of type '`/groups/${string}`' is not assignable to parameter of type ...`
  - `app/groups/index.tsx(72,45): error TS2345: Argument of type '"/groups/new"' is not assignable to parameter of type ...`
  The two `router.push` calls stay plain strings; no cast and no route files were added.
- `npx expo lint`: exit 0 (only the `.env` lines, no problem).
- `deno test -A --quiet mobile/src/`: `ok | 124 passed | 0 failed (472ms)`.
- `deno test -A --quiet mobile/src/i18n/`: `ok | 5 passed | 0 failed (28ms)` (the three
  `groups.json` have the same keys).
- `git status --short`: `M mobile/app/_layout.tsx`, `M mobile/app/profile/index.tsx`,
  `?? mobile/app/groups/`, `?? mobile/src/i18n/{tr,en,de}/groups.json`, plus the build-state
  files (this note, its brief, and `f6b-groups-list.brief.md`, which was already there and is
  not mine).

## Could not do as written
- Nothing. The two tsc errors are the known ones and wait for the package that builds
  `/groups/new` and `/groups/<id>`.
- The screens were not looked at on the simulator (the brief says the architect compares them
  with the boards).
