# f22 comment report toast

Brief: `build-state/f22-comment-report-toast.brief.md`.
Files owned: `mobile/app/groups/comments.tsx`, `mobile/app/groups/[id].tsx`,
`mobile/src/lib/profile.ts` (toast functions only), `mobile/app/_layout.tsx`
(`groups/report` / `groups/comments` options only).

## Status: done

- Changed: `mobile/app/groups/comments.tsx` only (one JSX move).
- `[id].tsx`, `profile.ts`, `_layout.tsx`: read, not changed (the cause was not there).

## What I read

- `toastOnReturn` (profile.ts 312-318): puts one message object in a module-level slot and
  starts a 1.500 ms timer that drops it if it is still there and not claimed.
- `useReturnToast` (profile.ts 321-336): subscribes to the slot (`useSyncExternalStore`),
  reads focus from `useIsFocused`; a focused screen claims the message in an effect (the
  claim only stops the 1.500 ms drop); a focused screen that blurs clears the slot; the text
  is returned only while the screen is focused. So a waiting toast appears on a **focus
  event** on a subscribed, mounted screen, never on a mount alone.
- `comments.tsx`: `useReturnToast` + `<Toast>`; the `Toast` was the last child of the
  `KeyboardAvoidingView`, after the sheet `View` and the `ContentMenu`.
- `[id].tsx`: the same hook and `Toast`, but the `Toast` is outside its `KeyboardAvoidingView`.
- `_layout.tsx`: `groups/comments` is the `sheet` presentation (`transparentModal`);
  `groups/report` has no options.

## Which screen takes the message

- Both the feed and the sheet listen (three listeners are mounted in this flow: the profile
  screen below, the feed, the sheet).
- On the pop the **sheet** takes it: the root stack's focused route is the report while it is
  open and the sheet again after the pop; the feed is blurred the whole time the sheet is in
  the stack. Measured with temporary logs on the simulator: `[toast] set ... 47579`, then the
  only `hook focused true message Şikâyetin gönderildi` at 47673 (94 ms later).
- The report is shown as a **modal over the sheet** by expo-router (Metro warning: `Route
  "groups/report" has no presentation option, so it is shown as a modal because a modal
  screen is below it`), and the sheet loses and regains focus around it.

## Cause of the missing toast (reproduced)

- With the keyboard open (the comments composer had focus), the `Toast` inside the
  `KeyboardAvoidingView` stayed at the screen bottom, behind the keyboard: the report was sent
  and the sheet came back but no toast was visible (screenshot
  `~/.maestro/tests/2026-12-19_045645/kb-full/takeScreenshot/kb-toast-settled.png`).
- The KAV's bottom padding lifts its in-flow children (the sheet) but not an absolutely
  positioned sibling, so the toast must live inside the sheet to move with it.

## Change

- `comments.tsx`: `<Toast>` moved from the end of the `KeyboardAvoidingView` to the end of the
  sheet `View`, after the composer, with a one-line comment. Same `message`/`onHide`.
- Nothing else.

## Verified on the simulator (iPhone 17e, Metro 8081)

- Comment report, keyboard closed: toast on the sheet over the composer.
  `~/.maestro/tests/2026-12-19_050146/nokb/takeScreenshot/nokb-settled.png`.
- Comment report, keyboard open: before the change invisible, after the change the toast shows
  above the keyboard. `~/.maestro/tests/2026-12-19_045856/kb-fix/takeScreenshot/kb-fix-settled.png`.
- Post report from the feed: toast still shows on the feed.
  `~/.maestro/tests/2026-12-19_050235/post/takeScreenshot/post-settled.png`.

## Not reproduced

- The brief's exact flow (no keyboard) always showed the toast on the sheet in my runs, before
  and after the change. I could not see the run the defect was found in, so I cannot prove the
  keyboard was up there; it is the only way I could make the toast disappear.

## Other screens using the toast functions (unchanged, must keep working)

`toastOnReturn` / `useReturnToast`: `mobile/app/profile/index.tsx`,
`mobile/app/profile/personal.tsx`, `mobile/app/profile/nutrition-goals.tsx`,
`mobile/app/profile/support.tsx`, `mobile/app/profile/ramadan.tsx`,
`mobile/app/groups/[id].tsx`, `mobile/app/groups/comments.tsx`.

Races read in `profile.ts` and left alone (not shown to fire; a change would touch every
screen above): the 1.500 ms drop can lose a message if the returning screen focuses later,
and a fading toast's `onHide` clears whatever message is in the slot.

## Checks (real last lines)

From `mobile/` with Node 24 (`nvm use`, `.nvmrc` 24):

`npx tsc --noEmit` -> no output, exit 0.

`npx expo lint`:
```
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
```
exit 0, no findings.

From the project root, `deno test -A --quiet mobile/src/`:
```
ok | 167 passed | 0 failed (704ms)
```

## Left

- Nothing in my files. The keyboard case on the feed (`[id].tsx`) has the same bottom toast but
  was out of this brief (the brief says the post toast works); not changed.
