You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f30-delete-confirm.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: deleting one's own post or comment asks first (decision D92, boards 129 and 130)

In a group's feed (board 68, `mobile/app/groups/[id].tsx`) and in the comments (board 82, `mobile/app/groups/comments.tsx`), the three dots of one's own post or comment open the options sheet of `mobile/src/components/ContentMenu.tsx` (read the whole file), whose only row is "Gönderiyi sil" / "Yorumu sil". Today that row deletes at once. Decision D92: it asks first, with the popups of boards 129 (`design/screens/GonderiSil.html`, picture `design/png/129-GonderiSil.png`) and 130 (`design/screens/YorumSil.html`, `design/png/130-YorumSil.png`). Read both boards and look at both pictures.

### What to build
- In `ContentMenu.tsx`, exactly as the same file already does for blocking (the state `blocking`, `askBlock`, `confirmBlock` and the `ConfirmDialog` at the end, which shows board 97): the delete row closes the sheet and keeps the target in a new state; a `ConfirmDialog` shows board 129 for a post or board 130 for a comment; "Vazgeç" (preferred, as for the block) closes it and deletes nothing; "Sil" (tone destructive) deletes, then `onChanged()`, or `onError()` if the delete fails, as `remove` does now. Dismissing the dialog is "Vazgeç".
- Texts, through `mobile/src/i18n/{tr,en,de}/groups.json`, next to the texts the menu already uses (`feed.menu.*` and `comments.menu.*`; "Vazgeç" is the existing `feed.cancel`):
  - post, tr: title `Gönderi silinsin mi?`, message `Gönderin ve altındaki yorumlar silinir. Bu geri alınamaz.`, confirm `Sil`
  - post, en: `Delete this post?`, `Your post and its comments will be deleted. This can't be undone.`, `Delete`
  - post, de: `Beitrag löschen?`, `Dein Beitrag und die Kommentare darunter werden gelöscht. Das kann nicht rückgängig gemacht werden.`, `Löschen`
  - comment, tr: `Yorum silinsin mi?`, `Bu geri alınamaz.`, `Sil`
  - comment, en: `Delete this comment?`, `This can't be undone.`, `Delete`
  - comment, de: `Kommentar löschen?`, `Das kann nicht rückgängig gemacht werden.`, `Löschen`
  Look at how the existing German texts of `groups.json` say "delete" and "cannot be undone" (the group's delete popup, board 127): if they use other words, use theirs and say so in your notes.
- Update the comment at the top of `ContentMenu.tsx` in one line (it says what the file shows).

### Files you own
`mobile/src/components/ContentMenu.tsx`, `mobile/src/i18n/{tr,en,de}/groups.json`, two new flows `e2e/delete-own-post.yaml` and `e2e/delete-own-comment.yaml`, their rows in the table of `e2e/README.md`, your notes. Touch nothing else.

### Checks
- `bash scripts/check.sh` must end with "all checks passed" (the local stack, the functions and Metro are running; do not start or stop them, and do not reset the database).
- On the simulator "iPhone 17e", tap it through with Maestro (read `e2e/README.md` first, and copy the style of `e2e/groups-feed.yaml` and `e2e/group-menu-delete.yaml`): sign the app in as the reference user (`--groups` gives them a group with posts; the commands are in `e2e/README.md` and in the top of `supabase/tests/fixtures/reference.ts`), write a post of your own, open its three dots, tap "Gönderiyi sil": the popup of board 129 shows; tap "Vazgeç": the post is still there; open it again, "Gönderiyi sil", "Sil": the post is gone. The same for a comment of your own in the comments (board 130). Nobody has ever tapped deleting one's own comment: if it does not work, stop and report what you saw (screenshot, step, what you read in the code), and do not work around it.
- Screenshot each popup (`xcrun simctl io "iPhone 17e" screenshot <path>`) and compare it with its board (`python3 scripts/compare.py <out.png> GonderiSil=<shot.png>` and `YorumSil=<shot.png>`). Also screenshot the options sheet of your own post and of your own comment before tapping delete, and compare them with boards 131 (`GonderimMenu`) and 132 (`YorumumMenu`), which were drawn from the app: report any difference, do not change the sheet's look. Look at the pictures: the same texts, the destructive "Sil" in pink, the same sizes.
- Read the database afterwards: `docker exec supabase_db_dilim-ai psql -U postgres -d postgres -Atc "select count(*) from posts where body = '<your text>'"` gives 1 after "Vazgeç" and 0 after "Sil"; the same for comments.

### Report
Finish your notes with: the files you changed, the summary lines of `bash scripts/check.sh`, the Maestro runs (pass or the step that failed), the screenshot paths and what you saw in the comparison, and the database readings.
