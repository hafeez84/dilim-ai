# s45-database (T082, T093, fixtures menu + review)

Files: supabase/migrations/0004_menu.sql, 0005_progress.sql; supabase/tests/rls.test.ts,
fixtures/reference.ts, fixtures.test.ts.

## Done
- (nothing yet)

## Now
- reading docs

## Left
- 0004_menu.sql, 0005_progress.sql, rls tests, "migrations final" message
- fixture options menu, review; fixtures.test.ts asserts

## Decisions

## Commands
- supabase db reset && supabase db lint
- deno test -A --config supabase/functions/deno.json supabase/tests/
- bash scripts/check.sh --db
