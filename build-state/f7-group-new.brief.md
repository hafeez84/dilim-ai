You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: a screen reproduces its board; all copy through the translation files; strict TypeScript without `any`; simplest thing that works; no commits; install nothing). Keep notes in `build-state/f7-group-new.md` as you go, from the first minute: if you are cut off, another builder continues from them.

## Your work package: creating a private group and joining one through an invite link (story 12)

The data layer exists and is tested: `mobile/src/lib/groups.ts` and `mobile/src/lib/groupsView.ts`. Two group screens exist and were checked against their boards: `mobile/app/groups/index.tsx` (board 67) and `mobile/app/groups/blocked.tsx` (board 98). Read both before you write anything: they show how a group screen is built here (the `Screen` frame, tokens, the `groups` translation namespace, loading and the error line). Match them.

### Files you own (touch nothing else)
- new: `mobile/app/groups/new.tsx` (board 69) and `mobile/app/groups/join.tsx` (no board: it handles the invite link)
- `mobile/src/i18n/{tr,en,de}/groups.json`: add your keys; keep the three files with exactly the same keys
- `mobile/app/_layout.tsx`: only to register `groups/new` and `groups/join` next to the two group routes that are already there

### Read first
- The board: `design/screens/OzelGrup.html` (69) and its picture `design/png/69-OzelGrup.png`. Plain HTML with inline styles; it is the source of truth for texts, sizes, spacing, colours and order.
- `mobile/app/profile/support.tsx` and `mobile/app/food/manual.tsx`: finished screens with text fields and a main button at the bottom (how `TextField`, `Button` and the keyboard are handled). `mobile/app/profile/preferences.tsx`: a row with a check box or toggle (how `Toggle` or the check box of the boards is drawn and saved).
- `mobile/src/components/TextField.tsx`, `Button.tsx`, `Toggle.tsx`, `Screen.tsx`, `Toast.tsx`; `mobile/src/theme/tokens.ts`.
- `mobile/src/lib/groups.ts` (`createGroup`, `joinByToken`, `setHideWeight`) and `groupsView.ts` (`validGroupName`, `validDescription`, `inviteLink`, `tokenFrom`).
- `mobile/src/lib/profile.ts`: how the screens read the signed-in user's profile row, to learn the current value of `hide_weight_in_groups`. If no existing function returns that column, read it in your screen through the smallest existing helper and say so in your notes; do not edit `profile.ts` or `groups.ts`.

### Board 69 → `mobile/app/groups/new.tsx`
- Title "Özel grup kur"; the back button returns to the list of groups.
- Field "Grup adı" and field "Açıklama (isteğe bağlı)", as drawn. The main button "Grubu kur" is enabled only when `validGroupName(name)` and `validDescription(description)` hold.
- The row "Kilomu grupta gösterme" with its line "Yalnızca serin ve paylaşımların görünür": it shows and changes the user's own setting `profiles.hide_weight_in_groups` (checked means hidden, which is the default). Changing it saves at once with `setHideWeight`; on a failure put the row back and show the error line.
- The box "Davet bağlantısı" with the explanation under it, as drawn. Before the group exists the box shows no link (the board's bracketed "[DAVET BAĞLANTISI]" is a placeholder for the real link: never show brackets; show the box empty with the muted text the board uses for its explanation).
- "Grubu kur" calls `createGroup(name, description)`. When it succeeds the screen stays, the two fields become read-only, the box shows the real link `inviteLink(row.invite_token)`, a tap on the box opens the system share sheet with that link (React Native's own `Share`, no new dependency) and the main button now reads "Gruba git" and opens the group's feed with `router.replace` to `/groups/<id>`. New Turkish copy you add for this state: "Gruba git" and, as the accessibility label of the box, "Bağlantıyı paylaş". A failure (for example the limit of 10 groups) shows the error line the other group screens show and leaves the form as it was.

### `mobile/app/groups/join.tsx` (the invite link)
The app's scheme is `dilimai`, and an invite link is `dilimai://groups/join?token=<32 hex characters>`; expo-router opens this file for it with `token` as a search parameter.
- Read the parameter with `useLocalSearchParams`. Check its form with the same rule as `tokenFrom` (build the link with `inviteLink(token)` and pass it to `tokenFrom`, or compare with what `tokenFrom` returns: do not write the rule a second time).
- A well-formed token: call `joinByToken(token)` once; with a group id, `router.replace` to `/groups/<id>`; with null, or a malformed or missing token, show one screen with the title "Gruplar", the line "Bu davet bağlantısı geçersiz ya da süresi dolmuş." (new copy) and a button "Gruplara dön" that replaces to `/groups`. While the call runs show only the frame. A thrown error shows the error line and the same button.

### The typed routes
`npx tsc --noEmit` reports an error in `mobile/app/groups/index.tsx` for the route `/groups/new` until your file exists: it must disappear with your work. The route `/groups/<id>` (the feed, board 68) is another package: pushes and replaces to it stay plain strings and stay type errors until that file exists. Do not cast them and do not create that file: list the remaining errors in your notes (there should be only ones that name `/groups/${string}`).

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`.
From the project root: `deno test -A --quiet mobile/src/`.
`git status --short`: only your files (other uncommitted group files of earlier packages are already there: `mobile/app/groups/index.tsx`, `blocked.tsx`, the three `groups.json`, `_layout.tsx`, `profile/index.tsx`).

You cannot look at the simulator; the architect compares your screen with the board afterwards. Be exact with the board's numbers: for every text style, padding, gap, radius and colour in the HTML, use the matching token or the same number.

### Report
Finish `build-state/f7-group-new.md` with: the files, which screen you copied each part from, each decision where this brief was silent, the outputs of the checks, and anything you could not do as written (stop and say why instead of working around it).
