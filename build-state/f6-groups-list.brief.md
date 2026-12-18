You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: a screen reproduces its board; all copy through the translation files; strict TypeScript without `any`; simplest thing that works; no commits; install nothing). Keep notes in `build-state/f6-groups-list.md` as you go.

## Your work package: two group screens (story 12): the list of groups and the blocked list

You build boards 67 and 98 as screens of the Expo app in `mobile/`. The data layer already exists and is tested: `mobile/src/lib/groups.ts` (reads and writes) and `mobile/src/lib/groupsView.ts` (pure helpers). Use them; do not change them, and do not query the database from a screen directly.

### Files you own (touch nothing else)
- new: `mobile/app/groups/index.tsx` (board 67), `mobile/app/groups/blocked.tsx` (board 98)
- new: `mobile/src/i18n/tr/groups.json`, `mobile/src/i18n/en/groups.json`, `mobile/src/i18n/de/groups.json`
- `mobile/app/_layout.tsx`: only to register the two routes `groups/index` and `groups/blocked` inside the same guard block where `profile/support` and `weight-history` are registered (the block for a signed-in user with a plan), with a one-line comment like its neighbours
- `mobile/app/profile/index.tsx`: only the row whose label is `t('rows.groups')`: give it an `onPress` that opens `/groups` (look at how the neighbouring rows open their screens)

### Read first
- The two boards: `design/screens/Gruplar.html` (67) and `design/screens/Engellenenler.html` (98). They are plain HTML with inline styles and are the source of truth for texts, sizes, spacing, colours and order. `design/png/67-Gruplar.png` and `design/png/98-Engellenenler.png` are their pictures.
- Two finished screens to copy the structure from: `mobile/app/weight-history.tsx` (a list loaded from the database, reloaded when the screen gets focus, with a confirmation dialog) and `mobile/app/profile/index.tsx` (rows inside cards). Also `mobile/app/profile/support.tsx` for a simple screen with a header.
- The shared pieces: `mobile/src/components/Screen.tsx` (the screen frame with its back button and title), `Card.tsx`, `ListRow.tsx`, `Button.tsx`, `Toast.tsx`, `Icon.tsx`; `mobile/src/theme/tokens.ts` (colours, type sizes, spacing, radii: use tokens, do not write hex colours or font sizes that a token already has); `mobile/src/lib/i18n.ts` (how a namespace file is loaded: one JSON file per area and language, loaded automatically) and an existing namespace such as `mobile/src/i18n/tr/theme.json` with its screen `mobile/app/profile/theme.tsx` (how `useTranslation` is used).
- `mobile/src/lib/groups.ts` and `groupsView.ts`: the functions and row types you call.
- `mobile/src/lib/onboardingStore.tsx` for `useLang()` (the app's current language) and `mobile/src/lib/session.tsx` for the profile's time zone, if you need them.

### Board 67 → `mobile/app/groups/index.tsx`
- Title "Gruplar" with the line "Aynı hedefe yürüyenlerle birlikte ol." as the board draws them; the back button returns to where the user came from.
- The groups from `loadGroups()`, in the order it returns them, loaded when the screen opens and again each time it gets focus. Each row: the group's name, under it the line from `memberLine(member_count, description, lang)`, and on the right either the button "Katıl" (not a member) or the quiet label "Üyesin" (a member), exactly as the board styles the two.
- "Katıl" calls `joinGroup(id)`, then opens the group's feed at `/groups/<id>`. A tap on a row whose group the user is a member of opens `/groups/<id>` as well. (That route is built by another package; use `router.push` with the path as a string and do not create the file. If the typed routes of expo-router reject a path that does not exist yet, look at how other screens in this repository push to a route with a dynamic segment, and use the same form.)
- Private groups the user belongs to come back from `loadGroups()` too; show them in the same list in the same way.
- Under the list, the row "Arkadaşlarınla özel grup kur" opens `/groups/new` (built by another package), and the link "Engellediklerim" opens `/groups/blocked`, both as the board draws them.
- While loading for the first time show nothing but the frame; when loading fails show the same error line the other screens use (look for the key the weight-history or support screen uses for "Bir sorun oldu. Tekrar dene." and reuse that key from its namespace rather than adding a copy). A failed join shows that same line and leaves the list as it was.

### Board 98 → `mobile/app/groups/blocked.tsx`
- Title "Engellediklerim" with the line under it as the board has it.
- The people from `loadBlocked()`: the round avatar with `initial(display_name)`, the name (when the name is null show the same fallback text the app uses elsewhere for a user without a name; if there is none, add one key `noName` = "İsimsiz"), and the button "Engeli kaldır", which calls `unblockUser(user_id)` and then reloads the list.
- With nobody blocked, show one muted line: "Engellediğin kimse yok." (new copy, key `blocked.empty`).

### Copy
`groups.json` in Turkish holds every text of these two screens, copied exactly from the boards (including "Katıl", "Üyesin", the two bottom rows, the blocked list's texts). English and German are your own faithful, natural translations (German informal "du"). The three files must have exactly the same keys: `deno test -A --quiet mobile/src/i18n/` checks it. Texts produced by `groupsView.ts` (the member line) are not repeated in the JSON.

### What you must not do
No new dependency, no new shared component unless a board needs something no existing component can draw (say so in your notes), no changes to `groups.ts` or `groupsView.ts`, no data fetching outside `groups.ts`, no test or development data written into the screens.

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`.
From the project root: `deno test -A --quiet mobile/src/`.
`git status --short`: only your files.

You cannot look at the simulator; the architect compares your screens with the boards afterwards. So be exact with the boards' numbers: for every text style, padding, gap, radius and colour in the two HTML files, use the matching token or the same number.

### Report
Finish `build-state/f6-groups-list.md` with: the files, which component or screen you copied each part from, each decision where this brief was silent, the output of each check, and anything you could not do as written (stop and say why instead of working around it).
