You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f25-translations-test.md` from the first minute.

Another builder is editing `mobile/src/components/TextField.tsx`, `TimePickerSheet.tsx` and `mobile/src/accessibility.test.ts` at the same time. You edit no screen and no component.

## Your work package: a test for the quality of the English and German texts (task T164, first step)

The app's texts live in `mobile/src/i18n/{tr,en,de}/<namespace>.json`. Turkish is the source; English and German were written by builders and nobody has read them all. One existing test makes sure the three languages have the same keys, another (`mobile/src/i18n/keys.test.ts`, read it: it is the model for the structure, the unit tests of the logic and the visible list of known findings) that the screens' keys exist. Neither looks at the texts themselves. Write the test that does, and report what it finds. Fix nothing in the JSON files.

### Files you own
One new file, `mobile/src/i18n/texts.test.ts`, run by `deno test -A --quiet mobile/src/`.

### What the test checks, for every key in every namespace
1. **The same variables in all three languages**: the set of `{{name}}` placeholders of a text is the same in tr, en and de (i18next's forms count as one: `{{count}}`, `{{count, number}}`). A translation that lost or renamed a variable prints a hole or a raw `{{…}}` on the screen.
2. **Plural forms are complete**: a key that has `_one` or `_other` in one language has the forms that language needs in every language (Turkish: `_other`, and `_one` only if the Turkish file uses it; English and German: `_one` and `_other`).
3. **Nothing left untranslated**: an English or German text that is identical to the Turkish text and contains a letter only Turkish uses (ç, ğ, ı, İ, ö, ş, ü; for German leave out ö and ü, which German has too), or is identical and longer than three words, is a finding. Identical short texts (units such as "kcal", brand names, numbers, proper names) are fine.
4. **No leftovers of writing**: no text in any language contains square-bracket placeholders (`[ … ]` with capital letters inside), "TODO", "FIXME", "lorem", a doubled space, a leading or trailing space, or the replacement character.
5. **No Turkish word left inside an English or German text**: a text in en or de that contains one of the Turkish-only letters above (for German: ç, ğ, ı, İ, ş) is a finding, unless the word is a Turkish proper name or dish name: keep a small, explained allow-list of such words in the test (names of people on the boards such as Elif and Deniz have no such letters; dishes like "çorba" may be kept in Turkish on purpose: list what you allow and why).

A finding names the rule, the language, the namespace and the key, and shows the texts. Keep unit tests of the logic in the same file with tiny made-up texts, one passing and one failing per rule.

### The findings
Do not edit any JSON file. Put every finding in a clearly named list of known findings in the test file so that the suite stays green, the list is visible and a new finding fails the test. The three bracketed placeholders in `tr/profile.json` that wait for the owner (the data controller's name and address, the privacy notice's full text, the support answer time) and their translations are expected: put them on the list with a comment saying they are the owner's. The test prints one summary line: texts checked per language and known findings per rule.

### Checks (paste the real last lines into your notes)
From the project root: `deno test -A mobile/src/i18n/texts.test.ts` (the summary line) and `deno test -A --quiet mobile/src/`. From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx expo lint`.

### Report
Finish your notes with: what each rule can and cannot see, the summary line, and the findings per rule with the ten that matter most to a user written out (language, key, the texts).
