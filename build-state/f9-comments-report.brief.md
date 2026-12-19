You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f9-comments-report.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: comments on a post and reporting (story 12, boards 82 and 96)

Read `build-state/f7-group-new.brief.md` first: its general rules apply to you word for word (a screen reproduces its board exactly; copy through the `groups` translation files with the same keys in tr, en, de; strict TypeScript, no casts, no `any`; tokens instead of raw colours and sizes; install nothing; no commits; you cannot see the simulator, so be exact with the boards' numbers). Then read the group screens that exist and match their structure and style: `mobile/app/groups/[id].tsx` (the feed, with the options sheet of board 95 and the block popup of board 97), `index.tsx`, `blocked.tsx`, `new.tsx`, and `mobile/src/components/Avatar.tsx`.

### Files you own (touch nothing else)
- new: `mobile/app/groups/comments.tsx` (board 82) and `mobile/app/groups/report.tsx` (board 96)
- new: `mobile/src/components/ContentMenu.tsx`: the options sheet of board 95 together with the block popup of board 97, taken out of `mobile/app/groups/[id].tsx` so that the feed and the comments use the same one; `[id].tsx` is yours for that one change (it must behave exactly as before)
- `mobile/src/i18n/{tr,en,de}/groups.json`: your keys
- `mobile/app/_layout.tsx`: only to register `groups/comments` and `groups/report` beside the other group routes; `groups/comments` is presented as a sheet, the way `add` and `water` are registered there

### Read first
- Boards: `design/screens/Yorumlar.html` (82), `Sikayet.html` (96), `GonderiMenu.html` (95), `Engelle.html` (97), with their pictures in `design/png/`.
- `mobile/app/water.tsx` or `mobile/app/add.tsx`: a route presented as a sheet. `mobile/src/components/OptionRow.tsx` and a screen with a single choice from a list (`mobile/app/profile/language.tsx`). `mobile/src/components/Toast.tsx` and how a screen shows a toast after returning (`mobile/app/profile/support.tsx` sends a message and the profile shows "Mesajın gönderildi": do it the same way).
- `mobile/src/lib/groups.ts`: `loadComments`, `sendComment`, `deleteComment`, `report`, `blockUser`; `groupsView.ts`: `ago`, `initial`, `validComment`, `REPORT_REASONS`, `genitive`, `accusative`.

### Board 82 → `mobile/app/groups/comments.tsx` (a sheet), opened as `/groups/comments?post=<post id>`
- The title "Yorumlar · N" with the number of comments shown.
- The comments from `loadComments(post)`, oldest first: the avatar, the name, the age after a middle dot as the board writes it ("· 1 saat önce", from `ago`), the text, exactly as drawn. With no comments: one muted line "Henüz yorum yok." (new copy).
- Each comment has the same options as a post in the feed, through `ContentMenu`: for someone else's comment "Yorumu şikâyet et" (new copy, in place of "Gönderiyi şikâyet et"), which opens `/groups/report?comment=<comment id>`, and "{{name}}'i engelle" with the popup of board 97; for the user's own comment one row "Yorumu sil" (new copy) calling `deleteComment`. Look in the board for how a comment's options are reached (a control on the row, or a long press) and follow it; if the board draws no control, a long press on the comment opens the menu, and say so in your notes. The sheet's title for a comment is "{{name}}'in yorumu" (with `genitive`) and "Yorumun" for one's own (new copy).
- The composer as the board draws it: the input with the placeholder "Yorum yaz" and the send button. Sending is possible only when the trimmed text is not empty and `validComment(text)` holds; it calls `sendComment(post, text.trim())`, clears the input and reloads. It stays above the keyboard.
- A missing `post` parameter closes the sheet. A failed load or action shows the error line the other group screens show.

### Board 96 → `mobile/app/groups/report.tsx`, opened with `?post=<id>` or `?comment=<id>`
- Title "Şikâyet et", the question and the note under it as the board has them, then the five reasons in the order of `REPORT_REASONS` with the board's five texts, one choice at a time, and the button "Şikâyeti gönder", enabled once a reason is chosen.
- Sending calls `report({ postId } or { commentId }, reason)`, goes back to where the user came from and shows there the toast "Şikâyetin gönderildi" (new copy). A failure shows the error line and stays. Neither parameter: go back.

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` (it must be clean now: no error may remain anywhere) and `npx expo lint`.
From the project root: `deno test -A --quiet mobile/src/`.

### Report
Finish `build-state/f9-comments-report.md` with: the files, what you copied from where, each decision where this brief was silent, the outputs of the checks, and anything you could not do as written (stop and say why instead of working around it).
