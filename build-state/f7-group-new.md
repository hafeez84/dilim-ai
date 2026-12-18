# f7-group-new: creating a private group (board 69) and the invite link (join)

## Status: done (checks run, see below)

## Files
- new `mobile/app/groups/new.tsx` (board 69)
- new `mobile/app/groups/join.tsx` (invite link, no board)
- `mobile/src/i18n/{tr,en,de}/groups.json`: new `new.*` and `join.*` keys, same keys in all three
- `mobile/app/_layout.tsx`: registered `groups/new` and `groups/join` next to `groups/index` and `groups/blocked`

## Where each part came from
- Screen frame, header + back, footer, keyboard: `mobile/app/groups/index.tsx` and `blocked.tsx`
  (back goes to `/groups` when nothing is behind), footer with the main button: `food/manual.tsx`.
- Text fields: `TextField small` (`support.tsx`, `manual.tsx`).
- Checkbox row: `Toggle variant="setting"` (`profile/preferences.tsx`).
- Error line: `t('profile:error')` in 13/400 centred `colors.carbs`, as in both group screens.
- Create / join / hide-weight calls: `mobile/src/lib/groups.ts`; name/description/link/token
  rules: `mobile/src/lib/groupsView.ts`.
- Invite box, row, field sizes: board 69 (`design/screens/OzelGrup.html`), tokens from
  `mobile/src/theme/tokens.ts`.

## Decisions where the brief was silent
- Reading `hide_weight_in_groups`: no existing function in `profile.ts` returns that column, so
  `new.tsx` reads it with the smallest existing helper, `useFocused` (profile.ts) around a
  module-level query on `supabase.from('profiles').select('hide_weight_in_groups')` (the pattern of
  `profile/ramadan.tsx` and `profile/reminders.tsx`). `profile.ts` and `groups.ts` were not edited.
  If the read fails the screen keeps the loading frame (useFocused swallows the error), as the
  other profile screens do.
- The board's setting row is a bordered card with `padding: 14px 16px`, but `Toggle` has its own
  64 minHeight. The wrapper is 67 high (14 + 39.35 content + 14) with horizontal padding 16 and
  the Toggle centred inside, so the row keeps the board's height and the text sits ~1 px off
  centre; a padded wrapper would be 92 high instead of 67.
- Board 69's description input is 16/400; `TextField small` is 16/500 (the shared component is not
  mine to change). Height 52, radius 16, padding 16 and border/background match exactly.
- `new.tsx`: the main button is disabled only before the group exists; after creation it is always
  enabled ("Gruba git"). The hide-weight row stays usable after creation. `editable={false}` makes
  the fields read-only. One `failed` flag serves both the create and the hide-weight save; the
  hide box is put back when its save fails, and overlapping saves are ignored while one runs.
- Invite box: before creation it is a plain View with the label and the explanation only (no
  brackets, no placeholder); after creation it is a Pressable (role button, label "Bağlantıyı
  paylaş") that calls React Native's `Share.share({ message: link })`.
- Field `maxLength` 40 / 100 (the database's limits); the button's rule (`validGroupName`,
  `validDescription`) is the real gate, so a too-long value only disables it.
- `join.tsx`: the token is validated by building `inviteLink(raw)` and reading it back with
  `tokenFrom` (the rule is not repeated). `joinByToken` runs once (a ref guard). No back button:
  it is a deep-link entry point and the board-less screen offers "Gruplara dön" instead; the
  button is `primary`. The invalid and failed states share the layout, with the error line for a
  thrown call.
- Typed routes: no Metro runs in this session, so `.expo/types/router.d.ts` (generated,
  gitignored) was regenerated with expo's own `regenerateDeclarations` from
  `node_modules/.../@expo/router-server/build/typed-routes` (EXPO_ROUTER_APP_ROOT=app). This is
  how `/groups/new` stops being an error; no tracked file outside my list was touched.

## Remaining tsc errors (expected: the feed `/groups/<id>` is another package)
```
app/groups/index.tsx(52,44): error TS2345: Argument of type '`/groups/${string}`' is not assignable ... (router.push in open)
app/groups/join.tsx(33,29): error TS2345: Argument of type '`/groups/${string}`' is not assignable ... (router.replace to the feed)
app/groups/new.tsx(68,47): error TS2345: Argument of type '`/groups/${string}`' is not assignable ... (router.replace to the feed)
```
All three name `/groups/${string}`; nothing names `/groups/new` or `/groups/join` any more.

## Checks (real output)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`):
- `npx tsc --noEmit` → exit 2, only the three `/groups/${string}` errors above.
- `npx expo lint` → no output beyond the .env lines, `lint exit: 0`.

From the project root:
- `deno test -A --quiet mobile/src/` → `ok | 124 passed | 0 failed (682ms)` (includes the
  translation keys test: same keys in tr/en/de).

- `git status --short` shows my files (`mobile/app/groups/` untracked with the earlier group
  screens, the three `groups.json`, `_layout.tsx` modified) plus the other packages' uncommitted
  files (`profile/index.tsx`, `build-state/f6*`, `f7-group-new.brief.md`).

## Not done / not verifiable
- No simulator in this session: the screens were not compared with the board's picture; sizes
  were taken from the HTML.
- Real group creation / joining / limit-of-10 and the share sheet were not exercised against the
  local stack; the data layer is already tested and the screens only call it.
