# f11-join-label

## Done
- Read AGENTS.md, builder.md, CLAUDE.md, brief, groups i18n files, join.tsx, index.tsx, ContentMenu.tsx.
- Scanned every `t('…')` string in `mobile/app/groups/**/*.tsx` + `mobile/src/components/ContentMenu.tsx`
  against `tr/groups.json` (script flattens the JSON):
  - only `join` resolved to an OBJECT (duplicate key: `"join": "Katıl"` and later `"join": {…}`; JSON keeps the last).
  - every other groups-namespace key exists as a STRING; `profile:error` and `common:actions.back` are other namespaces (skipped).
- Fix: renamed the invite screen's object `join` -> `invite` in tr/en/de `groups.json`; `join` stays the plain
  string ("Katıl"/"Join"/"Beitreten"). Updated `join.tsx` to `invite.title`, `invite.invalid`, `invite.back`.
- `index.tsx` unchanged: its `t('join')` now resolves to the string again.

## Decisions
- No other defect found, so no other file touched.

## Checks (real last lines)
- `mobile/`: `npx tsc --noEmit` -> `exit=0` (no output)
- `mobile/`: `npx expo lint` -> `env: load .env` / `env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL` / `exit=0`
- root: `deno test -A --quiet mobile/src/` -> `ok | 126 passed | 0 failed (614ms)` / `exit=0`
- Final state: tr join='Katıl', en join='Join', de join='Beitreten'; `invite` object present in all three.
