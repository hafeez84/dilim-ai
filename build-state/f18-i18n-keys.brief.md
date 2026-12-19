You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f18-i18n-keys.md`.

Two other builders are changing screens under `mobile/app/` and files under `mobile/src/lib/` and `mobile/src/i18n/*/profile.json`, `setup.json` at the same time. You edit none of those.

## Your work package: a test that every translation key the app uses exists

A screen showed the word "join" instead of "Katıl" because a key that one screen read as a text had been turned into an object by a later change (decision D85). The existing test in `mobile/src/i18n/` only compares the three languages with each other, so it could not see it. Write the test that would have.

### Files you own
One new test file, `mobile/src/i18n/keys.test.ts`, and nothing else. It runs with `deno test -A --quiet mobile/src/` like the other tests there (read the existing i18n test for how files are read and how tests are written in this folder).

### What the test does
- It reads every `.ts` and `.tsx` file under `mobile/app/` and `mobile/src/` (not test files, not `node_modules`).
- In each file it finds the namespaces the file asks for (`useTranslation('groups')`, `useTranslation(['a', 'b'])`, and the default namespace the app's i18n setup declares: read `mobile/src/i18n/index.ts` or wherever i18next is initialised) and every call of the translation function with a literal key: `t('key')`, `t('a.b')`, `t('ns:key')`, also when the function has another name bound from `useTranslation` or is `i18n.t`.
- For every such key it checks in the Turkish files (`mobile/src/i18n/tr/<namespace>.json`) that the key resolves to a text. A key that resolves to an object fails. Follow i18next's own rules for what counts as a text: a key used with `count` may exist only in its plural forms (`key_one`, `key_other`); a key used with `returnObjects` may be an object.
- A key built at run time (a template literal such as `` t(`report.reasons.${option}`) ``) cannot be checked exactly: check that its fixed prefix exists as an object with at least one text under it, and count these.
- A failure names the file, the line and the key. The test prints one summary line: how many literal keys and how many prefixes were checked in how many files.

First make sure the test can fail: run it once against a deliberately wrong key in a scratch copy of your own logic (for example a unit test of your extraction function with a small source text and a small JSON object that has the D85 mistake) and keep that small unit test in the file.

If the test finds real missing or object-valued keys in the app, do not edit any screen or JSON file: list each one in your notes with file, line and key, and make the test file contain a clearly named, commented list of known failures so that the suite stays green while the list is visible (the architect decides about each).

### Checks (paste the real last lines into your notes)
From the project root: `deno test -A --quiet mobile/src/` and `deno test -A mobile/src/i18n/keys.test.ts` (the summary line). From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx expo lint`.

### Report
Finish your notes with: how keys and namespaces are found, what is not covered, the summary line, and the list of real problems found (or "none").

Note: a previous builder was cut off a minute after starting and left an unfinished `mobile/src/i18n/keys.test.ts` and no notes. Treat that file as a draft: read it, then keep, correct or replace it.
