You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it (it points to `.claude/agents/builder.md`: tests first, simplest thing that works, strict TypeScript without `any`, no commits, install nothing). Keep notes in `build-state/f5-groups-lib.md` as you go.

## Your work package: the data layer of the groups screens (story 12), no screens

You write three new files in `mobile/src/lib/` and nothing else:
- `mobile/src/lib/groupsView.ts`: pure functions, no imports from React Native, Expo or Supabase (it is tested with Deno);
- `mobile/src/lib/groupsView.test.ts`: its tests;
- `mobile/src/lib/groups.ts`: the reads and writes against the database, thin wrappers around the Supabase client.

Do not edit any existing file. Do not write a screen. Do not start, stop or rebuild anything.

Read first:
- `build-state/s12-shapes.md`: the tables, views and functions the database gives the app, with their columns and rules. It is the contract; do not invent columns.
- `mobile/src/lib/menu.ts` and `mobile/src/lib/menuWeek.ts` with `menuWeek.test.ts`: the same split (I/O file, pure file, Deno test) done for the weekly menu. Copy its style: how the Supabase client is imported, how rows are typed, how errors are thrown, how the pure file is tested with `Deno.test` and the assertions it imports.
- `mobile/src/lib/profile.ts` and `profileView.ts`: another example of the split.
- `mobile/src/lib/format.ts`: the app formats numbers and dates with its own tables in Turkish, English and German (decision D15: no `Intl`, no locale functions of the engine). Use its helpers where they fit; read its exports before writing a new one.
- `mobile/src/lib/session.tsx` only to see how the signed-in user's id is obtained outside React (look at how `menu.ts` or `logging.ts` get it).

### `groupsView.ts` (pure, tested first)

Write each test before its function and run it to see it fail.
1. `ago(createdAt, now, lang)`: the short age of a post or comment, as the boards write it. Turkish: "şimdi" under a minute, "5 dakika önce", "1 saat önce", "2 saat önce", "Dün" for the previous calendar day, then the day and month ("16 Aralık"). English: "now", "5 minutes ago" (and "1 minute ago"), "2 hours ago", "Yesterday", "16 December". German: "jetzt", "vor 5 Minuten" (and "vor 1 Minute"), "vor 2 Stunden", "Gestern", "16. Dezember". `createdAt` and `now` are ISO strings or `Date`s; decide and document. "Yesterday" is by calendar day in the time zone given as a parameter (the app passes the profile's time zone); under 24 hours on the same calendar day it is hours. Test the borders: 59 seconds, 60 seconds, 59 minutes, 60 minutes, 23 hours on the same day, just after midnight for a post of the evening before, two days ago.
2. `initial(name)`: the letter in the avatar circle: the first letter of the display name in upper case with Turkish rules ("ilker" gives "İ", "ışık" gives "I"), and "?" for a null or empty name. Do not use `toLocaleUpperCase`; write the two Turkish cases by hand and use `toUpperCase` otherwise.
3. `inviteLink(token)` gives `dilimai://groups/join?token=<token>` and `tokenFrom(url)` gives the token back or null: null for another path, a missing token, or a token that is not exactly 32 lower-case hex characters.
4. `memberLine(count, description, lang)`: the line under a group's name on the list: Turkish "128 üye · ilk haftalar, ilk sorular", or "128 üye" without a description; English "128 members · …" ("1 member"); German "128 Mitglieder · …" ("1 Mitglied"). Numbers through the app's own number formatting from `format.ts`.
5. `REPORT_REASONS`: the five reasons in board order as a readonly array of the database's values: `harmful_advice`, `harassment`, `spam`, `inappropriate`, `other`, with a type `ReportReason`.
6. Validation that mirrors the database's limits, so a screen can disable its button: `validGroupName(text)` (1 to 40 characters after trimming), `validDescription(text)` (empty, or 1 to 100 after trimming), `validPost(text)` (1 to 500), `validComment(text)` (1 to 300). Count characters the way Postgres `char_length` does (by code point, not UTF-16 unit); test with an emoji.

### `groups.ts` (I/O)

One exported async function per action, each a thin wrapper that throws on a database error, returning typed rows (define the row types from `build-state/s12-shapes.md` and export them):
- `loadGroups()`: the rows of the view `group_list`, ordered by `created_at`.
- `joinGroup(groupId)` (inserts the caller's own membership), `leaveGroup(groupId)` (deletes it), `joinByToken(token)` (calls `join_group`; returns the group id or null).
- `createGroup(name, description)` (inserts with the caller as owner; returns the new group's row from `group_list`, which has the invite token), `renameGroup(id, name, description)`, `deleteGroup(id)`.
- `loadFeed(groupId)`: `group_feed` for the group, newest first. `sendPost(groupId, body)`, `deletePost(id)`, `likePost(id)`, `unlikePost(id)`.
- `loadComments(postId)`: `post_comments`, oldest first. `sendComment(postId, body)`, `deleteComment(id)`.
- `report(target, reason)` where `target` is `{ postId }` or `{ commentId }`: inserts without selecting back; a unique violation (code 23505: the user already reported it) counts as success.
- `blockUser(userId)`, `unblockUser(userId)`, `loadBlocked()` (the view `blocked_users`, newest first).
- `setHideWeight(hide)`: updates the caller's `profiles.hide_weight_in_groups` (check in `supabase/migrations/0001_core.sql` that a user may update that column themselves; if not, do not write this function and say so in your notes).
No caching, no React hooks, no retries.

### Checks (paste the real last lines into your notes)

From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`.
From the project root: `deno test -A --quiet mobile/src/lib/groupsView.test.ts` and `deno test -A --quiet mobile/src/`.
`git status --short` must show only your three new files and your notes.

### Report

Finish `build-state/f5-groups-lib.md` with: the exported names with their signatures, each decision you took where this brief was silent, the output of each check, and anything you could not do as written (stop and say why instead of working around it).
