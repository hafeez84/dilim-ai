# f30-delete-confirm

Package: deleting one's own post or comment asks first (D92, boards 129/130).

## Result
- `mobile/src/components/ContentMenu.tsx`: the delete row now closes the sheet and keeps its target in a new `deleting` state (like `blocking`); a `ConfirmDialog` shows board 129 for a post or board 130 for a comment; "Vazgeç" (preferred) closes it and deletes nothing, "Sil" (destructive) deletes, then `onChanged()`, or `onError()` when the delete fails. Dismissing is "Vazgeç". Top comment updated.
- `mobile/src/i18n/{tr,en,de}/groups.json`: `feed.menu.deleteTitle/deleteMessage/deleteConfirm` and `comments.menu.deleteTitle/deleteMessage/deleteConfirm`; cancel reuses `feed.cancel`.
- `e2e/delete-own-post.yaml`, `e2e/delete-own-comment.yaml`, two rows in the table of `e2e/README.md`.
- Notes: this file.

## Files changed
- M e2e/README.md
- M mobile/src/components/ContentMenu.tsx
- M mobile/src/i18n/de/groups.json
- M mobile/src/i18n/en/groups.json
- M mobile/src/i18n/tr/groups.json
- A e2e/delete-own-post.yaml
- A e2e/delete-own-comment.yaml
- A build-state/f30-delete-confirm.md

## Decisions
- Keys sit under the existing `feed.menu.*` / `comments.menu.*`.
- German: the group delete popup (board 127, `groupMenu.deleteMessage/deleteConfirm`) already says
  "wird ... gelöscht", "Das kann nicht rückgängig gemacht werden." and "Löschen", so the package
  texts use exactly those words; no deviation from the brief's German.
- The i18n key extractor reads `deleting?.kind` inside `t(...)` as a ternary branch; the kind test
  is hoisted to `deletingComment` so all keys stay literals.

## Checks
`bash scripts/check.sh` (final run):
- design: `131 boards, 0 problems;`
- rules: `all design numbers reproduced; 163213 plan options checked against the safety limits`
- foods: `305 foods`
- functions: `ok | 143 passed (18 steps) | 0 failed`
- evals: `ok | 37 passed | 0 failed`
- mobile: `ok | 182 passed | 0 failed`
- last line: `all checks passed`

## Maestro on "iPhone 17e" (udid 6B3E1ED2-46A3-4F6B-8E9D-D6BF2B87AB1A)
Fixture: `deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --groups`,
signed in with `python3 scripts/shot.py --signin deniz-a@example.com 175100`, group "Haftada yarım kilo" opened with shot.py.

- `e2e/delete-own-post.yaml`: PASS (final run, output dir f30-post-final2). Writes a post, its menu shows "Gönderin", "Gönderiyi sil" shows board 129, "Vazgeç" keeps the post, reopen, "Sil" removes it.
- `e2e/delete-own-comment.yaml`: PASS (output dir f30-comment7). Opens the 0-comment post, writes a comment, its menu shows "Yorumun", "Yorumu sil" shows board 130, "Vazgeç" keeps it, reopen, "Sil" removes it. Deleting one's own comment works.
- Earlier failed runs were dropped taps under heavy machine load (load average 7-10 while another simulator runs): the tap that focuses a text field sometimes does nothing. The flows now tap the field area up to three times (the extra taps land on the space bar if the keyboard opened) and `eraseText` before typing; with that the flows passed repeatedly. No app change was made for this.

## Screenshots (xcrun simctl io "iPhone 17e" screenshot)
- options sheet of own post: `/tmp/f30-post-menu.png`
- popup board 129: `/tmp/f30-post-popup.png`
- options sheet of own comment: `/tmp/f30-comment-menu.png`
- popup board 130: `/tmp/f30-comment-popup.png`
- comparisons: `/tmp/f30-compare-popups.png` (129+130), `/tmp/f30-compare-menus.png` (131+132)

What I saw: board and app are the same in width, radii, title/message texts, text sizes and the pink destructive "Sil"/"Gönderiyi sil"/"Yorumu sil"; "Vazgeç" is semibold and white, as drawn. Only expected differences: the app shots carry the iOS status bar and show the feed/comments dimmed behind the dialog or below the sheet, while the boards draw the popup on an empty dark canvas.

## Database readings
`docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select count(*) from posts where body = '<text>'"`:
- `f30 vazgec denemesi`: 1 after "Vazgeç", 0 after "Sil".
`... from comments where body = '<text>'`:
- `f30 vazgec yorumu`: 1 after "Vazgeç", 0 after "Sil".
Final sweep: posts like 'f30%' = 0, comments like 'f30%' = 0.
