# s3-database (T065, T062, T069, fixture history D39)

## Done
- (nothing yet)

## Now
- reading documents

## Left
- 0003_dietitian.sql + rls.test.ts (fail first, then pass) -> report "migration final"
- fixture history option + fixtures.test.ts
- stats.test.ts first, then stats.ts

## Decisions

## Commands
- supabase db reset && supabase db lint
- cd supabase/functions && deno check . && deno lint && deno fmt --check && deno test -A _shared/
- deno test -A --config supabase/functions/deno.json supabase/tests/
- bash scripts/check.sh --db
