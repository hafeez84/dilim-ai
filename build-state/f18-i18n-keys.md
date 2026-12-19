# f18: the i18n keys test (build-state/f18-i18n-keys.md)

Only `mobile/src/i18n/keys.test.ts` was edited (the file already held the FR-186 tests;
those are kept at the top). The new part is the key-existence test plus three extraction
unit tests.

## How keys and namespaces are found

- Every `.ts` / `.tsx` file under `mobile/app/` and `mobile/src/` is read (test files and
  `node_modules` are skipped).
- Namespaces come from `useTranslation('ns')`, `useTranslation(['a', 'b'])` and
  `useTranslation()` (falls back to the defaultNS of the i18next setup in
  `mobile/src/lib/i18n.ts`, which declares `defaultNS: 'common'`).
- Namespace resolution is scope-based: a translation function call is resolved in the
  namespaces of the nearest preceding `const { ... } = useTranslation(...)` binding for
  that function alias.
- The translation function may be bound under other names: `t`, `t: tp`, `t: tc`, and
  `i18n` from `const { t, i18n } = useTranslation()`; calls of `i18n.t(...)` are also
  found.
- Literal keys: `t('key')`, `t('a.b')`, `t('ns:key')`, also via ternary branches (only
  top-level ternary branch literals count; comparison literals such as `'gain'` in
  `x === 'gain' ? 'a' : 'b'` are not keys).
- Options in the options object are honoured: `ns: 'x'` and `keyPrefix: 'y'`
  (for example `t('back', { ns: 'common', keyPrefix: 'actions' })`).
- A key used with `count` may resolve to a text or to its plural forms (`key_one` /
  `key_other`); a key used with `returnObjects` may be an object.
- A key built at run time (a template literal such as `` t(`report.reasons.${option}`) ``)
  cannot be checked exactly: it is checked by its fixed prefix, and the prefix must exist
  as an object with at least one text under it. A prefix that does not end with `.` has
  its incomplete last segment dropped (only the closed part is guaranteed).

The check itself is done against the Turkish files (`mobile/src/i18n/tr/<ns>.json`):
each literal key must resolve to a text (or to the plural forms for count keys), each
object key must be an object, and each runtime prefix must be an object with a text
under it. A failure names the file, the line and the key; the test prints one summary
line.

## What is not covered

- Keys whose full path is built at run time (only the fixed prefix is checked).
- Keys passed as variables (`t(someKey)`), function-call-produced strings, etc.
- Comparison literals in ternary conditions.
- i18next's resolve/fallback rules (defaultValue, fallback ns) are not modelled.
- Extraction is regex/scanner based (no TS parser).

## Real problems found

None. Every extracted key and prefix resolves in the Turkish JSON files. The list of
known failures is empty (the suite contains a commented `KNOWN_FAILURES` list; any
issue that is not listed fails the suite).

## Summary line

`checked 1043 literal keys and 104 prefixes in 82 files`

## Checks (real last lines)

From the project root:

- `deno test -A --quiet mobile/src/`
  → `ok | 155 passed | 0 failed (570ms)`
- `deno test -A mobile/src/i18n/keys.test.ts`
  → last lines: `checked 1043 literal keys and 104 prefixes in 82 files` and
    `ok | 9 passed | 0 failed (29ms)`

From `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`):

- `npx expo lint` → exit 0, no lint problems (only Expo's env-loader debug lines
  `env: load .env` / `env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL`
  appear).

## Kept unit tests (the test can fail)

- `extraction: a key that a later change turned into an object (D85)`: a scratch source
  (`const { t } = useTranslation('groups'); const label = t('join');`) and a scratch
  JSON where `join` is an object; the check must fail with `'join' resolves to an object`.
- `extraction: a missing literal key fails`: scratch source with a missing key; the
  check must fail with `missing key '...'`.
- `extraction: a key built at run time is checked by its fixed prefix`: scratch source
  with `` t(`group.${id}`) ``; the prefix must exist as an object with a text under it.
