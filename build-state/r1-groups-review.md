# r1: reading of the groups code (D84)

Read on 19 December 2026 against 0010_community.sql and 0012_private.sql, the boards 67, 68, 69, 82, 95, 96, 97 and the three i18n files. `deno test src/lib/groupsView.test.ts`: 17 passed. Nothing was changed, nothing run against the database.

## Findings, most serious first

1. **`mobile/app/groups/join.tsx` (route is inside `Stack.Protected guard={planSaved}`, `mobile/app/_layout.tsx:125-148`): an invite link opened by a signed-out user, or one without a saved plan, is lost.** The router redirects to the welcome or sign-up stack; `token` is not kept anywhere (D87's invitation code is kept, a group token is not). After sign-up the person is not in the group and is told nothing. Make it happen: sign out, open `dilimai://groups/join?token=<32 hex>`. Traced in the layout; the redirect target is the guard's `redirectTo`. Certain for the loss, the product impact depends on how the owner wants the link to work for new users (the custom scheme only opens with the app installed anyway).

2. **`mobile/app/groups/new.tsx:92` with `useFocused` (`mobile/src/lib/profile.ts:133-148`): when the read of `hide_weight_in_groups` fails (offline, a slow start), the screen stays an empty title forever.** `useFocused` swallows the error and keeps `null`; the screen returns an empty `Screen` while `hidden === null`, with no error line, no spinner, no retry; only a refocus retries. Creating a group does not need the setting. Make it happen: airplane mode, open Gruplar then "Özel grup kur". Certain (traced).

3. **`mobile/src/lib/groups.ts:80-96` (`createGroup`) with `new.tsx:67-79`: two requests, and the second failing leaves the group created but the screen says it failed.** If the insert succeeds and the `group_list` read fails (network drop between them), `createGroup` throws, `setFailed(true)` shows "Bir sorun oldu. Tekrar dene.", the button is still "Grubu kur", and a second tap inserts a second group with the same name (there is no unique name; counts towards the limit of 10). Make it happen: drop the connection right after the insert returns. Likely (the window is narrow, the path is traced).

4. **`mobile/app/groups/new.tsx:73-75` and `0010_community.sql` trigger `groups_owner_limit`: the 11th group fails with the general "Bir sorun oldu. Tekrar dene."** The trigger raises `check_violation` (23514); `main()` swallows the code and shows the line that invites a retry that can never work. Make it happen: create 10 private groups, then an 11th. Certain (traced). Same pattern as D94 fixed for the menu.

5. **`mobile/app/groups/[id].tsx:65-78` (`refresh`) and `comments.tsx:55-63`: no guard against answers arriving out of order or after the screen is gone; `index.tsx` and `blocked.tsx` have one (`let current`).** Two refreshes overlap easily (focus refresh still running when the user sends a post, deletes, or likes). The older answer can land last and (a) hide the user's new post until the next focus, (b) bring back a post just deleted, (c) overwrite the optimistic like, so the heart shows "not liked" while the server has it; the next tap then inserts a duplicate like, gets 23505, shows the error line and rolls back to the wrong state (`toggleLike`, lines 89-104, does not treat 23505 as success the way `report` does). Make it happen: open a feed on a slow connection and tap "Beğen" before the first load finishes the second time round, or send a post and delete it at once. Likely (traced, depends on timing).

6. **`mobile/app/groups/[id].tsx:182-195` and `comments.tsx:158-171`: the composer inputs have no `maxLength`, and `canSend` (`validPost(draft)`, counts the untrimmed text) just turns the send button off.** Paste 600 characters (posts allow 500, comments 300): the button is dead with no message; also 499 characters with five leading spaces cannot be sent although the trimmed text is valid. new.tsx sets `maxLength` on its fields, the composers do not. Certain (traced); small.

7. **`mobile/app/groups/[id].tsx:106-119`, `comments.tsx:77-90`: the `sending` guard is state, read from the render's closure.** Two submits in the same frame (Enter on the keyboard plus a tap, `submitBehavior="submit"`) both see `sending === false` and post twice. Suspicion (a tap normally comes after a render; I could not reproduce it by reading). A ref, as `liking` does in the same file, would close it.

8. **`mobile/src/components/ContentMenu.tsx:55-59,80-84` and `GroupMenu.tsx:61-64`: a ConfirmDialog (a `Modal`) is shown in the same call that closes the Sheet (another `Modal`).** D95 found that iOS does not present a share sheet over a view that is being dismissed; presenting a second `Modal` over a dismissing one fails the same way on some iOS versions (the menu closes and the confirmation never appears, the action is silently dropped). Suspicion: not traced into React Native, and the tap-through of ca67b4e may have covered it; check on a device for delete, block, leave and delete group.

9. **`mobile/app/groups/join.tsx:25-36`: `started` is never reset when `token` changes.** Opening a second invite link while this screen shows "invalid" or "failed" keeps the old message (the new token is ignored). Suspicion, narrow (expo-router reuses the screen for a same-route link; not run).

10. **`mobile/app/groups/index.tsx:54-66` (`join`) and `groups.ts:62-66` (`joinGroup`): a join that already happened (second device, a double tap that got through) returns 23505 and shows the error line instead of opening the group.** `report` treats 23505 as success, `joinGroup` does not. Likely, low; the join button is disabled while one is running (`joining`), so it needs two devices or a stale list.

## What I checked and found right

- Policies against the screens: a non-member cannot read posts, comments, likes or a private group (the feed screen also leaves when `is_member` is false); the delete rows appear only for `user_id === session user` and RLS and the `.eq('user_id')` agree; block is refused for strangers, and both ways through `private.blocked_between`; reports are insert-only and a duplicate is treated as sent; `join_group` gives nothing to a signed-out caller and returns null for an unknown token.
- The two suffix functions: Elif'in, Ayşe'nin, Murat'ı, Ali'yi, Ayşe Nur'un, a name without vowels (i form) are right; the tests cover them. Foreign names pronounced differently (Michael) get the harmony of their spelling, which cannot be solved by rules. A display name with a trailing space would give "Elif 'in" (names are not trimmed by these functions; I did not check whether the profile trims them).
- Texts: every `t()` key used by the screens exists in tr, en and de (`groups.json` key sets are equal); `profile:error` exists; board 95's "Elif'in gönderisi" / "Elif'i engelle", board 97's "Elif engellensin mi?" and board 96's reasons match the Turkish file. Plural: `count` keys have no `_one/_other`, so every language uses the base string, which is right for "Beğen · 12".
- Dead code: `renameGroup` in `groups.ts` is used by nothing (no board draws a rename; the policy allows it). Remove or leave for the day a board does.

## Files read

- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/groups/[id].tsx: findings 5, 6, 7
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/groups/comments.tsx: findings 5, 6, 7
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/groups/report.tsx: read, nothing found
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/groups/new.tsx: findings 2, 3, 4
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/groups/join.tsx: findings 1, 9
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/groups/index.tsx: finding 10
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/groups/blocked.tsx: read (first 90 lines), nothing found
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/components/ContentMenu.tsx: finding 8
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/components/GroupMenu.tsx: finding 8
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/components/Avatar.tsx: read, nothing found
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/lib/groupsView.ts: read, nothing found (suffix functions as above)
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/lib/groups.ts: findings 3, 5, 10, dead `renameGroup`
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/lib/profile.ts (useFocused, useReturnToast): finding 2
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/app/_layout.tsx: finding 1
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/components/Sheet.tsx, ConfirmDialog.tsx (grep only)
- /Users/hafizullahqasemi/apps/dilim-ai/mobile/src/i18n/{tr,en,de}/groups.json
- /Users/hafizullahqasemi/apps/dilim-ai/supabase/migrations/0010_community.sql, 0012_private.sql: read, nothing found
- /Users/hafizullahqasemi/apps/dilim-ai/specs/001-ai-dietitian-app/decisions.md (D81 to D95, grep)
- /Users/hafizullahqasemi/apps/dilim-ai/design/screens/GrupDetay.html, OzelGrup.html, Yorumlar.html, GonderiMenu.html, Sikayet.html, Engelle.html (text only); design/boards.json
- Not read: contracts/api.md (the groups part), board files for 67, 98, 125 to 127 beyond route lookup.
