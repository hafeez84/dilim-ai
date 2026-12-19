You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f13-group-menu.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: a group's own menu (story 12): share the invite link again, leave a group, delete a group

The group screens exist (`mobile/app/groups/`), but a member cannot leave a group, an owner cannot delete one, and a private group's invite link can be shared only once, right after creating it. The data layer already has `leaveGroup`, `deleteGroup` (`mobile/src/lib/groups.ts`) and `inviteLink` (`groupsView.ts`). In this project a screen is drawn as a board before it is built, so this package has two halves: boards first, then the app.

The general rules of `build-state/f7-group-new.brief.md` apply word for word (a screen reproduces its board exactly; copy through the `groups` translation files with the same keys in tr, en, de; strict TypeScript, no casts, no `any`; tokens; install nothing; no commits; you cannot see the simulator, so be exact with the boards' numbers).

### Files you own (touch nothing else)
- Boards: new `design/screens/GrupMenu.html`, `design/screens/GruptanAyril.html`, `design/screens/GrubuSil.html`; `design/screens/GrupDetay.html` (one addition, below); `design/boards.json` (three entries)
- App: `mobile/app/groups/[id].tsx`; a new `mobile/src/components/GroupMenu.tsx` if it keeps `[id].tsx` readable; `mobile/src/lib/groupsView.ts` and `groupsView.test.ts` (one pure function, below); `mobile/src/i18n/{tr,en,de}/groups.json`; `mobile/app/groups/new.tsx` (one change, below)

### Half 1: the boards
Read `CLAUDE.md` ("Rules that matter most" and "How the owner wants work done"), then `design/boards.json` and the boards you copy from: `design/screens/GrupDetay.html` (68, the feed), `GonderiMenu.html` (95, a sheet over the dimmed feed), `Engelle.html` (97, a popup). Copy their markup; invent no style. Numbers: the next three free board numbers in `boards.json` (expected 125, 126, 127), same row and story as the other group boards, routes following the pattern of boards 95 and 97.

- **Board 68 `GrupDetay`**: add at the right end of the header a round 44-point button with the same three dots the post cards use, in the style of the back button on the left; it links to the new board `GrupMenu`. Nothing else on the board changes.
- **`GrupMenu`** (a sheet, copied from board 95): in the dimmed feed behind it the header reads "Ofis ekibi" with "4 üye". The sheet's title is "Ofis ekibi". Rows in the style of board 95's rows: "Davet bağlantısını paylaş" in the neutral colour (it opens the phone's own share sheet, so it links nowhere new: give it the same kind of link board 69's invite box has, or back to `GrupDetay` if the build needs a link) and "Gruptan ayrıl" in the destructive colour of "Elif'i engelle" (links to `GruptanAyril`). Under them "Vazgeç" as on board 95 (back to `GrupDetay`).
- **`GruptanAyril`** (a popup, copied from board 97): title "Gruptan ayrılmak istiyor musun?", text "Yeniden katılmak için davet bağlantısı gerekir.", buttons "Vazgeç" (back to `GrupDetay`) and "Ayrıl" in the destructive colour (to `Gruplar`).
- **`GrubuSil`** (a popup, copied from board 97): title "Grup silinsin mi?", text "Grup, içindeki bütün paylaşımlar ve yorumlarla birlikte silinir. Bu geri alınamaz.", buttons "Vazgeç" (back to `GrupDetay`) and "Sil" in the destructive colour (to `Gruplar`). No board links to this one from a row that is drawn (the owner's menu is not drawn separately), so link it from `GrupMenu` the way other boards link a second state, or accept that `design/build.py` lists it under "not linked from another board" and say so in your notes.

Then run `python3 design/build.py` (it must report 0 problems) and `python3 design/build.py --png`.

### Half 2: the app
- **`groupsView.ts`, tests first and seen failing**: `groupMenuRows(group, userId)` returns the rows of the menu in order, from `{ is_private, owner_id }` and the signed-in user's id: `'share'` only for a private group; then `'delete'` when `owner_id === userId`, otherwise `'leave'`. So: a public group's member gets `['leave']`; a private group's member `['share', 'leave']`; a private group's owner `['share', 'delete']`.
- **`[id].tsx`**: the header gets the round options button of board 68 (accessibility label "Grup seçenekleri", new copy). It opens the sheet of board `GrupMenu` with the group's name as its title and the rows `groupMenuRows` gives:
  - "Davet bağlantısını paylaş": closes the sheet and opens the system share sheet with `inviteLink(group.invite_token)` (React Native's own `Share`, as `mobile/app/groups/new.tsx` does).
  - "Gruptan ayrıl": closes the sheet and opens the popup of board `GruptanAyril`; its text is the board's for a private group and "İstediğin zaman yeniden katılabilirsin." for a public one (new copy); "Ayrıl" calls `leaveGroup(id)` and then replaces to `/groups`.
  - "Grubu sil": closes the sheet and opens the popup of board `GrubuSil`; "Sil" calls `deleteGroup(id)` and then replaces to `/groups`.
  - A failed call closes the popup and shows the error line, exactly as the block action in this file does.
  Use `Sheet` and `ConfirmDialog` the way `mobile/src/components/ContentMenu.tsx` uses them; keep that file as it is.
- **`new.tsx`, one change**: the field "Grup adı" shows the keyboard's red spelling underline under a group's name. Switch spelling help and auto-correction off for that field, the way another screen in this app does it for a name (search for `autoCorrect` in `mobile/app` and `mobile/src/components/TextField.tsx`). If `TextField` does not pass such a prop through, stop and say so in your notes instead of editing `TextField`.

### Checks (paste the real last lines into your notes)
`python3 design/build.py` (0 problems). From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` (clean) and `npx expo lint`. From the project root: `deno test -A --quiet mobile/src/`.

### Report
Finish `build-state/f13-group-menu.md` with: the boards' numbers and links, the files, what you copied from where, each decision where this brief was silent, the outputs of the checks, and anything you could not do as written (stop and say why instead of working around it).
