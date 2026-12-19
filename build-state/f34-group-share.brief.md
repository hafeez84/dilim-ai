You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f34-group-share.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the group menu's "Davet bağlantısını paylaş" opens the share sheet (decision D95)

Read decision D95 in `specs/001-ai-dietitian-app/decisions.md`.

In a private group's feed (`mobile/app/groups/[id].tsx`), the three dots in the header open the group's menu (`mobile/src/components/GroupMenu.tsx`, board 125). Its row "Davet bağlantısını paylaş" calls `share()`, which closes the menu (`onClose()`) and **in the same moment** calls `Share.share({ message: link })`. The menu is a `Sheet` (`mobile/src/components/Sheet.tsx`), which is a React Native `Modal`. iOS cannot present the share sheet over a view controller that is being dismissed: on the simulator nothing opens, and the rejected promise is swallowed by `void`. The architect checked that `Share.share` with the same message, called from the feed with nothing over it, does open the share sheet.

### What to build
- The share sheet is asked for only **after the menu's modal has been dismissed**. Look up the current React Native documentation of `Modal` for the version in `mobile/package.json` (Context7 or the web; do not write it from memory): its `onDismiss` prop and on which platforms it is called.
- Add to `Sheet` one optional prop that is called once the modal is gone (pass it to the `Modal`'s `onDismiss`), with a one-line comment in the style of the file's other props. If the documentation says `onDismiss` is not called on Android, write in your notes what happens there and handle it in the simplest way the documentation supports (Android is not built yet, decision D13, but the code must not lose the share there).
- In `GroupMenu`, the share row remembers that a share was asked for, closes the menu, and the new callback then calls `Share.share` (and forgets the request). Nothing else in `GroupMenu` changes: the leave and delete popups keep working as now.
- Keep `void Share.share(...)` from failing silently in development: a rejected share may be logged with `console.warn` like other places in the app do (look at how the codebase logs failures, e.g. `console.warn('menu meal not logged', …)` in `mobile/app/menu/[mealId].tsx`).
- No new dependency, no `setTimeout` delays.

### Files you own
`mobile/src/components/Sheet.tsx`, `mobile/src/components/GroupMenu.tsx`, a flow `e2e/group-menu-share.yaml` and its row in `e2e/README.md`, your notes. Touch nothing else.

### Checks
- `bash scripts/check.sh` ends with "all checks passed" (the stack, the functions and Metro are running; do not start or stop them; do not reset the database).
- On the simulator "iPhone 17e" (the app is signed in as `deniz-a@example.com`; if it is not, read `e2e/README.md` for how to sign in the reference user with `--groups`): open the feed of a private group the user owns or belongs to (create one with `e2e/groups-new.yaml` from `/groups/new` if needed: read the README), tap the three dots, tap "Davet bağlantısını paylaş", and **see the share sheet** with the `dilimai://groups/join?token=…` link (`xcrun simctl io "iPhone 17e" screenshot <path>`, then look at the picture). Close the share sheet (tap above it). Then check that leaving or deleting from the same menu still shows their popups (boards 126, 127): open them and tap "Vazgeç".
- Write `e2e/group-menu-share.yaml` for the share step (Maestro, in the style of `e2e/group-menu-delete.yaml`); the share sheet belongs to iOS, so assert on something it shows in English or by the link text if Maestro can see it, and say in your notes what worked.
- Also check that `Sheet`'s other users still close normally: open and close the change sheet of the menu tab (`/menu` tab, "Menüyü değiştir", then "Vazgeç") and the options sheet of a post in a group's feed.

### Report
Finish your notes with: the files you changed, what the documentation says about `onDismiss` (with the link), the summary lines of `bash scripts/check.sh`, the screenshots' paths and what they show, and the flow's run.
