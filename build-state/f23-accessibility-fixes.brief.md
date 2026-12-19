You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f23-accessibility-fixes.md`.

Another builder is editing `mobile/app/groups/comments.tsx`, `mobile/app/groups/[id].tsx`, `mobile/src/lib/profile.ts` and `mobile/app/_layout.tsx` at the same time. Do not touch those four files: if a finding is in one of them, leave it on the known list and say so.

## Your work package: fix the accessibility findings that do not change how a screen looks (task T159)

`mobile/src/accessibility.test.ts` (read it and its notes `build-state/f21-accessibility-test.md`) lists nine known findings. Run `deno test -A mobile/src/accessibility.test.ts` to see them.

- **Fix** every finding of the rules `pressable-needs-role`, `pressable-needs-name`, `textinput-needs-name` and `image-needs-alt-or-hidden`, in the file where it is. Give each element what a screen-reader user needs: the role that matches what the element does (look at how the same kind of element is marked elsewhere in the app and copy that), and a name that says what it is in the user's language, through the translation files (`mobile/src/i18n/{tr,en,de}/<namespace>.json`, the same key in all three; reuse an existing text when one fits). A picture that is only decoration is hidden from the screen reader rather than named. Nothing that is drawn may change.
- **Do not change** the three `text-must-scale` findings (`maxFontSizeMultiplier={1}` on the large number of `TextField` and on the digits of `TimePickerSheet`): changing them changes the layout, which needs a look at the simulator. Leave them on the known list and add a one-line comment above the list saying they wait for a visual decision.
- Remove the fixed findings from the known list in the test, so that the list holds only what is really open.

Files you own: the files the fixed findings are in, the translation files for the new names, and `mobile/src/accessibility.test.ts` (only its known list). No commits, install nothing, strict TypeScript without casts.

Checks (paste the real last lines into your notes): from the project root `deno test -A mobile/src/accessibility.test.ts` (the summary line) and `deno test -A --quiet mobile/src/`; from `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`.

Report: per finding, what the element is, the role and name you gave it and where you copied the pattern from.
