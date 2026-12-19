You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f10-groups-fixes.md`.

## Your work package: three defects the architect found on the simulator in the group screens (story 12)

The general rules of `build-state/f7-group-new.brief.md` apply (board is the source of truth; copy through the `groups` translation files with the same keys in tr, en, de; strict TypeScript, no casts; tokens; install nothing; no commits). Files you own: `mobile/app/groups/[id].tsx`, `mobile/app/groups/report.tsx`, and the three `groups.json` only if a key is missing. Touch nothing else. Change only what the three defects need.

1. **Feed (board 68, `design/screens/GrupDetay.html`): the composer touches the bottom edge of the screen.** On the simulator the send button's lower edge is at the very bottom of the screen; the board leaves the screen's bottom padding (16) under it. Cause: in `mobile/app/groups/[id].tsx` the bottom padding is set in the `style` of the `KeyboardAvoidingView`, and with `behavior="padding"` React Native replaces that view's own `paddingBottom` with the keyboard's height (0 when the keyboard is closed). Fix it the way `mobile/src/components/Screen.tsx` is built: the paddings (top with the inset, sides, bottom `Math.max(insets.bottom, 16)`) belong to a plain outer `View`, and the `KeyboardAvoidingView` sits inside it with `flex: 1` and no padding of its own. Check `mobile/app/groups/comments.tsx` for the same mistake and say in your notes what you found (do not edit it if it is right; if it has the same fault, stop and report it instead of editing: it is not in your file list).

2. **Report screen (board 96, `design/screens/Sikayet.html`): a large empty space between the note and the list of reasons.** On the simulator the card with the five reasons starts about 150 points below the note "Şikâyetin gizli kalır…"; on the board it follows the note directly with the board's gap (read the number from the board's HTML). Find what pushes it down in `mobile/app/groups/report.tsx` (a `flex: 1`, a `justifyContent`, a spacer or a wrong wrapper) and remove it, so the order from the top is: header, question, note, the card of reasons, and the button "Şikâyeti gönder" stays at the bottom of the screen as on the board.

3. **A report sent from the feed shows no confirmation.** `mobile/app/groups/comments.tsx` shows the toast "Şikâyetin gönderildi" when the user comes back from the report screen; the feed must do the same. Read how `comments.tsx` and `report.tsx` pass and show it, and do exactly the same in `[id].tsx` with the same translation key.

### Checks (paste the real last lines into your notes)
From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` (clean) and `npx expo lint`.
From the project root: `deno test -A --quiet mobile/src/`.

### Report
Finish `build-state/f10-groups-fixes.md` with, per defect: the cause you found, the lines you changed, and the outputs of the checks.
