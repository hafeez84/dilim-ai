# f10 group screen fixes (story 12)

Files owned: `mobile/app/groups/[id].tsx`, `mobile/app/groups/report.tsx` (translation files only if a key is missing).
No translation change was needed: `groups.json` already has `report.sent` in tr, en and de.

## 1. Feed (board 68): the composer touched the bottom edge

Cause: `[id].tsx` put `paddingTop`/`paddingBottom` in the `style` of the `KeyboardAvoidingView`
(`behavior="padding"` on iOS). With that behaviour React Native overwrites the view's own
`paddingBottom` with the keyboard height (0 when closed), so the board's 16 points under the
composer disappeared.

Changed in `mobile/app/groups/[id].tsx`:
- the root is now a plain `View` with `styles.screen` and
  `{ paddingTop: insets.top + size.screenTop, paddingBottom: Math.max(insets.bottom, SCREEN_BOTTOM) }`
  (`SCREEN_BOTTOM` stays 16, the board's number);
- the `KeyboardAvoidingView` sits inside it with `styles.keyboard` = `{ flex: 1, gap: space.xl }`
  (the gap moved with the children) and no padding of its own;
- the `Toast` is the last child of the outer `View`.
Lines: imports 17 and 29, `const [toast, hideToast] = useReturnToast();` at 58, the whole return
block 116-204, styles 253-254.

`mobile/app/groups/comments.tsx`: checked, it does not have the fault. Its
`KeyboardAvoidingView` (`styles.root`) has no padding; the bottom padding
`Math.max(insets.bottom, size.screenBottom)` is on the sheet `View` inside it. Left untouched.

## 2. Report (board 96): empty space between the note and the reasons

Cause: `Screen`'s scroll content is `flexGrow: 1, justifyContent: 'space-between'` (it spreads
the boards' blocks over the free height). `report.tsx` passed the intro and the reason card as
two separate children, so the card was pushed to the bottom (~150 pt below the note).
Board 96 (Sikayet.html) keeps the question, the note and the card in one top block with a
16 gap, and only the send button at the bottom.

Changed in `mobile/app/groups/report.tsx`:
- the intro and the options card are wrapped in one `View style={styles.top}` (lines 69-90);
- `top: { gap: space.xxl }` (16) added at line 105; `intro` keeps its 6 gap.
The button stays in `Screen`'s footer, at the bottom of the screen as on the board.

## 3. Feed: no confirmation after a report

Cause: `report.tsx` calls `toastOnReturn(t('report.sent'))` before going back, and
`comments.tsx` shows it with `useReturnToast()` + `<Toast message={toast} onHide={hideToast} />`;
`[id].tsx` did neither, so the message had no screen to show it.

Changed in `mobile/app/groups/[id].tsx`: same imports (`Toast` from `@/components/Toast`,
`useReturnToast` from `@/lib/profile`), the same hook at line 58 and the same
`<Toast message={toast} onHide={hideToast} />` at line 202 (last child of the root). Same
translation key (`report.sent`), set by the report screen.

## Checks (real output, last lines)

From `mobile/` after `source ~/.nvm/nvm.sh && nvm use` (Node v24.18.0):

`npx tsc --noEmit`
```
Found '/Users/hafizullahqasemi/apps/dilim-ai/mobile/.nvmrc' with version <24>
Now using node v24.18.0 (npm v11.16.0)
```
(no diagnostics: clean)

`npx expo lint`
```
Found '/Users/hafizullahqasemi/apps/dilim-ai/mobile/.nvmrc' with version <24>
Now using node v24.18.0 (npm v11.16.0)
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
```
(no warnings or errors)

From the project root, `deno test -A --quiet mobile/src/`:
```
ok | 126 passed | 0 failed (521ms)
```
