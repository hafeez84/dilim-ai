You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f8-group-feed.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the feed of a group (story 12, boards 68, 95 and 97)

Read `build-state/f7-group-new.brief.md` first: its general rules apply to you word for word (a screen reproduces its board exactly; copy through the `groups` translation files with the same keys in tr, en, de; strict TypeScript, no casts, no `any`; tokens instead of raw colours and sizes; install nothing; no commits; you cannot see the simulator, so be exact with the boards' numbers). Then read the four group screens that exist and were checked against their boards, and match their structure and style: `mobile/app/groups/index.tsx`, `blocked.tsx`, `new.tsx`, `join.tsx`.

### Files you own (touch nothing else)
- new: `mobile/app/groups/[id].tsx`
- new: `mobile/src/components/Avatar.tsx` (the round letter avatar that `blocked.tsx` already draws: move it there and use it in both files, so `blocked.tsx` is yours for that one change)
- `mobile/src/lib/groupsView.ts` and `groupsView.test.ts`: only the two additions below, tests first
- `mobile/src/i18n/{tr,en,de}/groups.json`: your keys
- `mobile/app/_layout.tsx`: only to register `groups/[id]` beside the other group routes

### Read first
- Boards: `design/screens/GrupDetay.html` (68, the feed), `GonderiMenu.html` (95, the options sheet), `Engelle.html` (97, the block popup), with their pictures in `design/png/`.
- `mobile/src/components/Sheet.tsx` and a screen that uses it (`mobile/app/(tabs)/menu.tsx`, the change sheet), `ConfirmDialog.tsx` and a screen that uses it (`mobile/app/weight-history.tsx`), `Icon.tsx` (use existing icons; the board's three dots and the arrow in the send button exist or have close equivalents: say which you used).
- `mobile/app/(tabs)/dietitian.tsx`: a screen with a text input pinned above the keyboard and a send button (how the keyboard is handled).
- `mobile/src/lib/groups.ts`: `loadGroups`, `loadFeed`, `sendPost`, `deletePost`, `likePost`, `unlikePost`, `blockUser`; `groupsView.ts`: `ago`, `initial`, `memberLine`, `validPost`. `mobile/src/lib/session.tsx` for the signed-in user's id and time zone (see how other screens read them).

### `groupsView.ts`, two pure additions (tests first, seen failing)
The boards write "Elif'in gönderisi" and "Elif'i engelle": Turkish adds a suffix to the name that follows vowel harmony.
- `genitive(name)`: "Elif'in", "Murat'ın", "Onur'un", "Gül'ün", and after a vowel a buffer n: "Ayşe'nin", "Ali'nin", "Arda'nın", "Banu'nun".
- `accusative(name)`: "Elif'i", "Murat'ı", "Onur'u", "Gül'ü", and after a vowel a buffer y: "Ayşe'yi", "Arda'yı", "Banu'yu".
The last vowel of the name decides (a, ı → ı; e, i → i; o, u → u; ö, ü → ü), comparing letters by hand in both cases (no locale functions, decision D15). A name without any vowel takes the -in / -i form. English and German need no suffix: the JSON texts carry the whole sentence there (for example "{{name}}'s post", "Beitrag von {{name}}"); in Turkish the key takes the already suffixed name.

### Board 68 → `mobile/app/groups/[id].tsx`
- The header: back to the list of groups, the group's name as the title, and under it the member count written by `memberLine(member_count, null, lang)`. The group comes from `loadGroups()` (find the row with this id); if it is not there, or the user is not a member, replace to `/groups`.
- The posts from `loadFeed(id)`, loaded on open and on every focus. Each post is a card as the board draws it: the avatar (`initial(author_name)`; the board uses a different avatar colour per person: keep the colour choice `blocked.tsx` already has, now inside `Avatar.tsx`), the author's name (the existing fallback key for a user without a name), the age from `ago(created_at, now, lang, timeZone)`, the text, and under it "Beğen · N" and "Yorum · N".
- "Beğen · N" likes or takes the like back (`likePost`, `unlikePost`) and shows the new state at once; a liked post has the lime colour the board draws for it, an unliked one the muted colour of "Yorum · N". On a failure put the old state back.
- "Yorum · N" opens the comments at `/groups/comments?post=<post id>`, and the report row below opens `/groups/report?post=<post id>`. Both screens are another package: write the paths as plain strings; they will be type errors until those files exist. Do not cast and do not create those files: list the errors in your notes.
- The three dots open the options sheet of board 95 with the `Sheet` component: the title "{{name}}'in gönderisi" (with `genitive`), "Gönderiyi şikâyet et", "{{name}}'i engelle" (with `accusative`), "Vazgeç", styled as the board. "… engelle" closes the sheet and opens the popup of board 97 with `ConfirmDialog` ("{{name}} engellensin mi?", the board's sentence, "Vazgeç", "Engelle"); confirming calls `blockUser(user_id)` and reloads the feed.
- For the user's own post the sheet has one row instead of the two: "Gönderiyi sil" in the destructive colour the boards use for deleting (new copy), which calls `deletePost` and reloads. The title is then "Gönderin" (new copy).
- The composer at the bottom, as the board draws it: the input with the placeholder "Gruba yaz" and the round send button. Sending is possible only when the trimmed text is not empty and `validPost(text)` holds; it calls `sendPost(id, text.trim())`, clears the input and reloads the feed. The composer stays above the keyboard.
- An empty feed shows one muted line: "Henüz paylaşım yok. İlk yazan sen ol." (new copy). A failed load or action shows the error line the other group screens show.

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` (the only errors allowed are the ones naming `/groups/comments` and `/groups/report`; the three older errors naming `/groups/${string}` must be gone) and `npx expo lint`.
From the project root: `deno test -A --quiet mobile/src/`.

### Report
Finish `build-state/f8-group-feed.md` with: the files, what you copied from where, each decision where this brief was silent, the outputs of the checks, and anything you could not do as written (stop and say why instead of working around it).
