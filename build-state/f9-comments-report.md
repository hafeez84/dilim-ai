# f9 comments + report: builder report

Status: done. Story 12, boards 82 and 96 (plus the shared menus of 95 and 97).

## Files
- new `mobile/src/components/ContentMenu.tsx`: board 95's options sheet + board 97's block popup,
  moved out of `mobile/app/groups/[id].tsx`; exports `ContentMenu`, `ContentTarget`, `DotsIcon`.
- new `mobile/app/groups/comments.tsx`: board 82, a sheet route (`/groups/comments?post=<id>`).
- new `mobile/app/groups/report.tsx`: board 96 (`/groups/report?post=<id>` or `?comment=<id>`).
- `mobile/app/groups/[id].tsx`: only the extraction. It now renders
  `<ContentMenu target={...} visible={menuOpen} .../>`; the menu sheet, the block dialog and their
  handlers/state moved out. Behaviour is the same: same titles (genitive / "Gönderin"), same rows,
  same report push, block confirm, delete, cancel, same error line. The local flag/block/dots
  glyphs moved too; `DotsIcon` is imported back for the post header.
- `mobile/src/i18n/{tr,en,de}/groups.json`: added `comments.*` and `report.*` (same keys in all
  three; `deno test`'s keys test passes).
- `mobile/app/_layout.tsx`: registered `groups/comments` (with the shared `sheet` options, as
  `add` and `water` are) and `groups/report` beside the other group routes.

## Copied from where
- Menu sheet, block dialog, icons, title suffixes: `[id].tsx` as it was (board 95/97 markup);
  the dialog is the existing `ConfirmDialog`.
- Sheet look (grabber, backdrop, top radius/border, paddings) and `backdropColor`:
  `mobile/src/components/Sheet.tsx`; the backdrop colour is imported from it.
- Comment row, avatar: board 68's `PostCard` (`[id].tsx`) and `Avatar.tsx`; the age is `ago`.
- Composer: `[id].tsx`'s composer, with the board's canvas field and the `send` icon.
- Error line: the other group screens (`t('profile:error')`, note type, centred, carbs).
- Report rows: the board's grouped card, with `OptionRow`'s 22-point indicator language.
- Toast on return: `support.tsx` (`toastOnReturn`) + `profile/index.tsx` (`useReturnToast`/`Toast`).

## Decisions where the brief was silent
- A comment's options are reached by the three-dot control the board draws on each row (not a
  long press), so no long press was added.
- The comments sheet draws its own sheet body instead of using `Sheet`: Sheet's body is one
  ScrollView, so the composer would scroll away in a long list. The board's composer must stay
  pinned above the keyboard; a `footer` prop on Sheet would be the clean fix, but `Sheet.tsx` is
  not mine. The body repeats Sheet's numbers and imports its `backdropColor`; the bottom padding
  is the board's 24 (Sheet pads 28).
- Title while the comments load: plain "Yorumlar" (`titlePlain`), then "Yorumlar · N"; no flash
  of a wrong 0.
- The shared block row and block dialog reuse the existing `feed.menu.block` and `feed.block.*`
  keys (the board's texts are the same for a post and a comment); only the report/delete/title
  texts got new `comments.menu.*` keys.
- Board 96's radio is drawn as the board draws it (22, lime with a dark dot when chosen, grey
  ring when not) rather than OptionRow's check, because the board is a radio list inside one
  grouped card, not separate option rows.
- Board 96 draws the send button always enabled and the first reason checked; the brief says
  "enabled once a reason is chosen" and "one choice at a time", so nothing is preselected and the
  button is disabled until one is (the brief wins over the board there).
- Board 96's card is placed with the HTML's `justify-content: space-between` (via `Screen`); the
  PNG draws it right under the question, but the HTML is the source of truth.
- Missing `post` on the comments sheet: `router.back()`, or `replace('/groups')` when there is no
  stack (the group screens' fallback).
- After a report opened from the feed, no toast is shown: the feed renders no return messages
  and adding that would change `[id].tsx` beyond the extraction. The comments sheet shows
  "Şikâyetin gönderildi" through `useReturnToast`.

## Checks (real last lines)
From `mobile/` with Node 24:
- `npx tsc --noEmit` → `tsc: clean` (exit 0; a first run caught one missing `size` import in
  report.tsx, fixed).
- `npx expo lint` → env lines only, then `lint: clean` (exit 0). `npx eslint app/groups
  src/components/ContentMenu.tsx` also exits 0.

From the project root:
- `deno test -A --quiet mobile/src/` → `ok | 126 passed | 0 failed (695ms)`.

`git status --short` (only my files, next to the earlier packages' uncommitted ones):
```
 M mobile/app/_layout.tsx
 M mobile/app/profile/index.tsx
 M mobile/src/lib/groupsView.test.ts
 M mobile/src/lib/groupsView.ts
?? build-state/f8-group-feed.brief.md
?? build-state/f8-group-feed.md
?? build-state/f9-comments-report.brief.md
?? build-state/f9-comments-report.md
?? mobile/app/groups/
?? mobile/src/components/Avatar.tsx
?? mobile/src/components/ContentMenu.tsx
?? mobile/src/i18n/de/groups.json
?? mobile/src/i18n/en/groups.json
?? mobile/src/i18n/tr/groups.json
```
(`profile/index.tsx`, `groupsView*` and the rest of `groups/` are earlier packages' work, not mine.)

## Not done as written
- Nothing was worked around. Not verified: the screens in the simulator (not available here); the
  report toast from the feed (see above).
