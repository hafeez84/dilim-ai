# s3-evals (T078): evaluation sets advice, safety, chat

Owner of: `evals/**` only (+ this file).

## Done
- read brief, HARNESS, decisions, agent.md

## Now
- reading evals/run.ts and the shared modules

## Left
- advice set (20x20), safety set (>=40), chat set (30), runner extension, tests, READMEs
- checks: deno check/lint/fmt/test on evals/, one dry run per set

## Decided

## Commands
```sh
deno check --config supabase/functions/deno.json evals/
deno lint evals/
deno fmt --check --config supabase/functions/deno.json evals/
deno test -A --config supabase/functions/deno.json evals/
```
