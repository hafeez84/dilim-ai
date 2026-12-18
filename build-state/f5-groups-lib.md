# f5-groups-lib: the data layer of the groups screens (story 12)

## Files (only these)
- `mobile/src/lib/groupsView.ts` — pure, tested with Deno
- `mobile/src/lib/groupsView.test.ts`
- `mobile/src/lib/groups.ts` — Supabase reads/writes

## State
- [x] read brief, `s12-shapes.md`, `0010_community.sql`, `0001_core.sql`, `menu.ts`, `menuWeek.ts`, `menuWeek.test.ts`, `profile.ts`, `profileView.ts`, `format.ts`, boards 67, 68, 69, 96, 98
- [x] tests written, seen failing (`TS2307 Cannot find module groupsView.ts`)
- [x] groupsView.ts implemented (14 tests pass)
- [x] groups.ts implemented
- [x] checks: deno, tsc, expo lint
- [x] report finished

## Exported names and signatures

### `mobile/src/lib/groupsView.ts`
```ts
export type Lang = 'tr' | 'en' | 'de';
export type Instant = string | Date;
export function ago(createdAt: Instant, now: Instant, lang: Lang, timeZone: string): string;
export function initial(name: string | null): string;
export const inviteLink: (token: string) => string;
export function tokenFrom(url: string): string | null;
export function memberLine(count: number, description: string | null, lang: Lang): string;
export const REPORT_REASONS: readonly ['harmful_advice', 'harassment', 'spam', 'inappropriate', 'other'];
export type ReportReason = (typeof REPORT_REASONS)[number];
export function validGroupName(text: string): boolean;
export function validDescription(text: string): boolean;
export function validPost(text: string): boolean;
export function validComment(text: string): boolean;
```

### `mobile/src/lib/groups.ts`
```ts
export type GroupRow = { id: string; created_at: string; name: string; description: string | null; is_private: boolean; owner_id: string | null; invite_token: string | null; member_count: number; is_member: boolean };
export type PostRow = { id: string; group_id: string; user_id: string; author_name: string | null; body: string; created_at: string; like_count: number; liked: boolean; comment_count: number };
export type CommentRow = { id: string; post_id: string; user_id: string; author_name: string | null; body: string; created_at: string };
export type BlockedUserRow = { user_id: string; display_name: string | null; created_at: string };
export type ReportTarget = { postId: string } | { commentId: string };
export async function loadGroups(): Promise<GroupRow[]>;
export async function joinGroup(groupId: string): Promise<void>;
export async function leaveGroup(groupId: string): Promise<void>;
export async function joinByToken(token: string): Promise<string | null>;
export async function createGroup(name: string, description: string | null): Promise<GroupRow>;
export async function renameGroup(id: string, name: string, description: string | null): Promise<void>;
export async function deleteGroup(id: string): Promise<void>;
export async function loadFeed(groupId: string): Promise<PostRow[]>;
export async function sendPost(groupId: string, body: string): Promise<void>;
export async function deletePost(id: string): Promise<void>;
export async function likePost(id: string): Promise<void>;
export async function unlikePost(id: string): Promise<void>;
export async function loadComments(postId: string): Promise<CommentRow[]>;
export async function sendComment(postId: string, body: string): Promise<void>;
export async function deleteComment(id: string): Promise<void>;
export async function report(target: ReportTarget, reason: ReportReason): Promise<void>;
export async function blockUser(userId: string): Promise<void>;
export async function unblockUser(userId: string): Promise<void>;
export async function loadBlocked(): Promise<BlockedUserRow[]>;
export async function setHideWeight(hide: boolean): Promise<void>;
```

## Decisions where the brief was silent or clashed

1. `ago` takes a fourth, required parameter `timeZone` (the brief's signature line omitted it, its
   text requires the profile's time zone). `createdAt` and `now` accept ISO strings or `Date`; an
   invalid date throws; a future instant reads as now. The calendar day in the zone is read with
   `Intl.DateTimeFormat('en-GB', numeric parts)` exactly as `day.ts`'s `wallClock` does; no display
   text is formatted by `Intl` (D15). Output text comes from local tables.
2. Could not import `format.ts`: Deno resolves a relative import only with `.ts`, and `tsc` refuses
   a `.ts` extension without `allowImportingTsExtensions`, which `mobile/tsconfig.json` does not
   set. `groupsView.ts` therefore duplicates only the month names and the integer grouping from
   `format.ts`, the same precedent as `progressView.ts` repeating `rules.ts`'s `addDays`. The
   numbers and dates match `format.ts` (tested: 1.600/1,600, "14 Aralık"/"14 December"/"14. Dezember").
3. `tokenFrom` accepts `dilimai://groups/join?...` and the host-less `dilimai:///groups/join?...`
   (some clients drop the host). It requires the `dilimai` scheme, exactly that path, and a token
   that is exactly 32 lower-case hex characters (`^[0-9a-f]{32}$`); the first `token` query
   parameter decides; no percent-decoding. Another scheme, another path, missing token, upper case
   or wrong length gives null.
4. `memberLine` trims the description; null, empty or whitespace-only omits the ` · ` part. Turkish
   `üye` is invariant; English `member`/`members`; German `Mitglied`/`Mitglieder`. The count goes
   through language grouping (`.` tr/de, `,` en).
5. `validGroupName` and `validDescription` trim first, as the brief says. `validPost` and
   `validComment` count the raw text by code point (Postgres `char_length`, no trim), so a
   whitespace-only post passes validation as it passes the database's check. All four count code
   points (`[...text].length`), tested with `😀` (2 UTF-16 units, 1 character); 40/41, 100/101,
   500/501, 300/301 are tested at the borders.
6. `groups.ts`: every write that names the caller gets the user id from
   `supabase.auth.getSession()` (throw `no session` when absent, as `menu.ts` does) and filters by
   it in addition to RLS. `renameGroup` and `deleteGroup` rely on the owner RLS (a non-owner affects
   0 rows, no error).
7. `createGroup` and `renameGroup` trim `name` and store a blank description as `null`.
   `sendPost` and `sendComment` send `body` verbatim. `createGroup` inserts into `groups` with
   `.select('id').single()` and then reads the row back from `group_list` so it has `member_count`,
   `is_member` and the invite token.
8. `joinByToken` checks `typeof data === 'string'` before returning it (else null), because the
   scalar `uuid` result is typed loosely by supabase-js; errors throw. `report` inserts without
   `.select()` and treats code `23505` as success; every other error throws. `joinGroup`, `likePost`
   and `blockUser` still throw on a unique violation (only `report` was specified as idempotent).
9. `setHideWeight` is written: `0001_core.sql` grants `update (..., hide_weight_in_groups, ...)` on
   `profiles` and the "profiles: update own" policy allows the user's own row, so it updates
   `hide_weight_in_groups` where `id` is the caller.
10. Views read explicit column lists matching `s12-shapes.md`: `group_list` order `created_at`,
    `group_feed` `created_at` descending, `post_comments` `created_at` ascending, `blocked_users`
    `created_at` descending.

## Checks (real output)

From `mobile/`, `source ~/.nvm/nvm.sh && nvm use` (Node v24.18.0):
- `npx tsc --noEmit`: no output, exit 0.
- `npx expo lint`: only
  ```
  env: load .env
  env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
  ```
  exit 0.

From the project root:
- `deno test -A --quiet mobile/src/lib/groupsView.test.ts`:
  ```
  ok | 14 passed | 0 failed (24ms)
  ```
- `deno test -A --quiet mobile/src/`:
  ```
  ok | 124 passed | 0 failed (693ms)
  ```

`git status --short`:
```
 M supabase/tests/rls.test.ts
?? build-state/f4-reports.md
?? build-state/f5-groups-lib.md
?? mobile/src/lib/groups.ts
?? mobile/src/lib/groupsView.test.ts
?? mobile/src/lib/groupsView.ts
```
Mine are the three `mobile/src/lib/` files and this note. `supabase/tests/rls.test.ts` and
`build-state/f4-reports.md` are another builder's concurrent work in the same folder; I did not
touch them.

## Could not do as written
- Use `format.ts`'s exported helpers from `groupsView.ts`: blocked by the Deno `.ts` extension vs
  `tsc` (`TS5097`) conflict without editing `mobile/tsconfig.json` (not in my files). Duplicated
  the two small formatting tables instead; noted above.
