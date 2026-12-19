You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f21-accessibility-test.md` from the first minute.

Another builder is editing `mobile/src/components/GroupMenu.tsx` and comments in `mobile/app/profile/index.tsx` at the same time. You edit no screen and no component at all.

## Your work package: a test that measures the screens' accessibility basics (task T159, first step)

The app has about a hundred screens and nobody has checked them for a screen reader. Before anything is changed we need the list. You write one test file that reads the source of every screen and component and reports what is missing. You fix nothing in the app.

### Files you own
One new file, `mobile/src/accessibility.test.ts`, run by `deno test -A --quiet mobile/src/` like the other tests there. Read `mobile/src/i18n/keys.test.ts` first: it is a finished test of the same kind (it reads source files, extracts things with its own small parser, has unit tests for the extraction, and a visible list of known failures). Follow its structure and reuse its ideas for reading JSX; do not import from it.

### What the test checks
In every `.tsx` file under `mobile/app/` and `mobile/src/components/` (not tests), for each JSX element:
1. **Something that can be pressed says what it is**: every `Pressable`, `TouchableOpacity` and `TouchableWithoutFeedback` has `accessibilityRole` (or `role`), or is explicitly taken out of the accessibility tree (`accessible={false}`, or `importantForAccessibility="no"` / `"no-hide-descendants"`).
2. **A pressable with no words in it has a name**: a pressable whose children contain no `Text` element and no component that takes a `label` prop with a value has `accessibilityLabel`.
3. **A text field has a name**: every `TextInput` has `accessibilityLabel` or `aria-label` (a placeholder alone does not count). The app's own `TextField` component is checked where it is defined, not at each use.
4. **A picture is described or hidden**: every `Image` (and `expo-image`'s `Image`) has `accessibilityLabel`, or `accessible={false}`, or sits inside an element with `accessibilityElementsHidden` or `importantForAccessibility="no-hide-descendants"`.
5. **Text may grow**: no `allowFontScaling={false}` anywhere, and no `maxFontSizeMultiplier` below 1.3.

A finding names the rule, the file and the line. The checks are heuristic: say in the file's header comment and in your notes what they cannot see (for example a role passed through a spread or set inside a shared component).

Keep unit tests for the extraction in the same file: small pieces of JSX text, one that passes and one that fails for each rule, so that the test is known to be able to fail.

### The findings
Do not edit any screen or component. Put every finding the test makes in the app into a clearly named list of known findings in the test file (rule, file, line), so that the suite stays green, the list is visible, and a new finding that is not on the list fails the test. Line numbers move when files are edited: match a known finding by rule, file and the element's own text rather than by the line alone, so that the list survives unrelated edits. The test prints one summary line: how many elements of each kind were checked in how many files, and how many known findings per rule.

### Checks (paste the real last lines into your notes)
From the project root: `deno test -A mobile/src/accessibility.test.ts` (the summary line) and `deno test -A --quiet mobile/src/`. From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx expo lint`.

### Report
Finish your notes with: how elements and their props are found, what is not covered, the summary line, and the count of findings per rule with the five files that have the most.
