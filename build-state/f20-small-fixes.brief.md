You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f20-small-fixes.md`.

Another builder is writing a test file `mobile/src/accessibility.test.ts` at the same time and edits nothing else.

## Your work package: two small things in the group screens and the profile (found in review)

Files you own: `mobile/src/components/GroupMenu.tsx` and `mobile/app/profile/index.tsx` (comments only). Nothing else. No commits, install nothing, strict TypeScript without casts.

1. **After leaving or deleting a group the app opens a second copy of the groups list.** `GroupMenu.tsx` ends both actions with `router.replace('/groups')`. When the user came from the list (list → feed), the history then holds two lists, and the back button of the new list leads to the old one. Wanted: after the action the user is on the groups list and going back from it never shows a second groups list or the feed of the group that was just left or deleted. Read expo-router's own navigation functions in `mobile/node_modules/expo-router` (their type definitions and doc comments; do not assume from memory) and use the one that returns to a screen already in the history and otherwise replaces; if no single function does both, go back when the screen below is the list and replace otherwise, with the smallest code that is correct. Explain in your notes which function you used and what its documentation says.
2. **Stale comments in `mobile/app/profile/index.tsx`**: the comments above the rows for groups, widgets, health data and invitations still say that those screens belong to later stories or that nothing is connected. All four rows open real screens now. Correct the comments to say what is true, in the file's own comment style; change no code.

Checks (paste the real last lines into your notes): from `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`; from the project root: `deno test -A --quiet mobile/src/`.
