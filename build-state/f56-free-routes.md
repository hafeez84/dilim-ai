# f56 notes
## Doing: reading, starting stack
serve env /var/folders/7k/lzd67xm11b181kf159b4x1080000gn/T//f56/serve.env (delete at end); stack started by me (supabase start)
- plate on nemotron: 503 again (call 1). Rate-limit header check pending. Next gemma-4-31b via ai_models
- COORDINATOR: stack shared with f57: do NOT supabase stop; stop only my serve (PID in $TMPDIR/f56/serve.pid), delete $TMPDIR/f56/serve.env; avoid db reset (if needed last step, note "DB RESET at <time>")
- free image models (20 Dec list): nemotron-3.5-super-vl, nemotron-nano-omni, gemma-4-31b, gemma-4-26b.
- plate: nemotron-3.5 503 (nvidia safety screening), nano-omni 503 same raw msg (curl), gemma-31b + 26b 429 "rate-limited upstream, Google AI Studio shared pool" on 12 spaced tries over 4 min. Image routes blocked externally.
- helpers: $TMPDIR/f56/run.sh <route>, sql.sh "<sql>". ai_models plate/label currently nano-omni (restore to nemotron-3.5 at end)
- Next: menu/review with glm-5.3:free, intellect-4:free
- menu/review: glm-5.3 + intellect-4 429 upstream on menu run and 16 spaced curl probes (8 min). Nothing but nemotron-3.5 answers text. ai_models restored to nemotron.
- EVAL chain started 23:01Z (stop by 2h later), PID 67216: chat, safety, menus, advice --limit 40 on nemotron-3.5; outputs $TMPDIR/f56/ev-*.out; done flag evdone
- 23:15Z chat 30 ran: 28/30 (c09 misses 92, c20 misses 150). Account cap STILL 50/day (X-RateLimit-Limit 50, remaining 0, reset 00:00Z 22 Dec): credits < $5 apparently. safety/menus/advice sections were all 'failed' at 0 tokens = cap; removed from RESULTS.md + json. Plan: after 00:00Z reset run safety --limit 12, menus --limit 3 (<=~35 requests)
- 00:30Z safety 12 and menus 3 ran (see RESULTS). serve stopped, env deleted. Stack left up.
