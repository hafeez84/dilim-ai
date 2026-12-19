# f34-group-share: group menu's "Davet bağlantısını paylaş" opens the share sheet (D95)

## State
- 2026-12-19: code done, flow written and passing, checks done on the simulator. `scripts/check.sh` running (result below).

## Docs (RN 0.88.2, mobile/package.json)
- https://reactnative.dev/docs/0.88/modal : `onDismiss` is marked **iOS** only: "The `onDismiss` prop allows passing a function that will be called once the modal has been dismissed."
- So it is never called on Android. There is no documented dismissal event for a programmatic `visible={false}` there (`onRequestClose` is only the back button / drag dismissal). Simplest supported handling: on Android share at once, right after closing (the iOS view-controller problem does not exist there, the share sheet is an intent). The code does this in GroupMenu; the share is not lost.

## What changed
- `mobile/src/components/Sheet.tsx`: new optional prop `onDismissed?: () => void`, passed to the `Modal`'s `onDismiss`; one-line comment with the other props.
- `mobile/src/components/GroupMenu.tsx`: `sharing` state; the share row sets it and closes on iOS; `dismissed()` (the Sheet callback) clears it and calls `Share.share`; on Android it shares right after closing. Share rejections are logged: `console.warn('invite link not shared', error)`.
- `e2e/group-menu-share.yaml` + its row in `e2e/README.md`.

## Verified on the simulator ("iPhone 17e", signed in as deniz-a@example.com)
- Private group "Ofis ekibi" feed -> three dots -> "Davet bağlantısını paylaş": the iOS share sheet opened with `dilimai://groups/join?token=87666b5c...` (full token in the a11y tree), Reminders, More, Copy, Save to Files. Menu gone behind it. BEFORE the fix this opened nothing (brief).
- Tap above the sheet closes it; feed back.
- Delete popup (board 127) from the same menu on "Ofis ekibi" (owner): opened, "Vazgeç" closed it. Screenshot in maestro run.
- Leave popup (board 126) on the public group "Haftada yarım kilo" (member, not owner): opened, "Vazgeç" closed it. (No private group where the user is a non-owner member exists; the popup is the same component, only its message differs.)
- Sheet's other users: menu tab change sheet ("Değiştir" -> sheet -> "Vazgeç") and a post's options sheet in the group feed (Seçenekler -> "Vazgeç"): both close normally.
- Side effect: no weekly menu existed in the local DB, so "Menümü hazırla" was tapped once on /menu (the stub) to reach the change sheet. One weekly menu was written for the user; nothing was reset.

## Maestro
- `maestro --device 6B3E1ED2-46A3-4F6B-8E9D-D6BF2B87AB1A test e2e/group-menu-share.yaml`: all steps COMPLETED (final run after the probe).
- What Maestro sees of the iOS share sheet: the full link text `dilimai://groups/join?token=...`, "Copy", "Save to Files", "Reminders". The flow asserts the link by regex `dilimai://groups/join\\?token=.*` and "Copy", then closes the sheet with `tapOn: point "50%,20%"`.
- Flow screenshot: ~/.maestro/tests/2026-12-19_151155/group-menu-share/takeScreenshot/share-sheet.png

## Screenshots (simctl)
- /tmp/f34/share-first.png: the share sheet open over the "Ofis ekibi" feed with the invite link.
- /tmp/f34/after-close.png: the feed after closing the share sheet.
- /tmp/f34/group-menu.png: board 125 menu (share + delete, owner).
- /tmp/f34/popup127.png (maestro run): the delete popup, board 127.
- /tmp/f34/menu-tab.png: the exclusions question before a menu existed.
- Maestro run screenshots: ~/.maestro/tests/2026-12-19_151242/probe3/takeScreenshot/popup127.png, .../2026-12-19_15153*/probe5/takeScreenshot/popup126-public.png, .../probe6/.../menu-change-sheet.png, .../probe7/.../post-options-sheet.png.

## scripts/check.sh
`bash scripts/check.sh` (no --db; the database was not reset) ended with **all checks passed**. Summary lines:
- `131 boards, 0 problems;`
- `all design numbers reproduced; 163213 plan options checked against the safety limits`
- `305 foods`
- server `_shared`: `ok | 143 passed (18 steps) | 0 failed`
- `evals/`: `ok | 37 passed | 0 failed`
- `mobile/src/`: `ok | 182 passed | 0 failed`
- `all checks passed`
(The DB test suite of `--db` was not run: nothing in this package touches the database schema or server code.)

## Final
- Files changed: `mobile/src/components/Sheet.tsx`, `mobile/src/components/GroupMenu.tsx`, `e2e/group-menu-share.yaml` (new), `e2e/README.md` (one row), this file.
- Type check and lint pass (part of check.sh).
- Nothing outside my files was touched; one weekly menu row was written by tapping "Menümü hazırla" (see above).
