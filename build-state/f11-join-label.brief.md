You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f11-join-label.md`.

## Your work package: one defect in the group list (story 12, board 67)

On the simulator the lime button of a group the user has not joined reads "join" instead of "Katıl" (board 67, `design/screens/Gruplar.html`). Cause: `mobile/app/groups/index.tsx` calls `t('join')`, and in `mobile/src/i18n/{tr,en,de}/groups.json` the key `join` was later turned into an object (`join.title`, `join.invalid`, `join.back`, used by `mobile/app/groups/join.tsx`), so the button's text was lost and i18next prints the key.

Fix it with the smallest change: give the invite screen's three texts their own object name (`invite.title`, `invite.invalid`, `invite.back`) in all three JSON files and in `join.tsx`, and make `join` a plain string again: "Katıl" (tr), "Join" (en), "Beitreten" (de). Then search every file under `mobile/app/groups/` and `mobile/src/components/ContentMenu.tsx` for each `t('…')` key of the `groups` namespace and confirm that every one of them exists in `tr/groups.json` as a string (not an object); list in your notes any other key that is missing or points at an object, and fix it the same way.

Files you own: `mobile/src/i18n/{tr,en,de}/groups.json`, `mobile/app/groups/join.tsx`, and `mobile/app/groups/index.tsx` only if its key must change. Nothing else. No commits, install nothing.

Checks (paste the real last lines into your notes): from `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`; from the project root: `deno test -A --quiet mobile/src/`.
