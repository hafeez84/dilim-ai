You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f96-provinces-check.md` from the first minute.

## Your work package: check the 81 province coordinates against an official source

`supabase/functions/weather-refresh/cities_tr.json` (find it with `grep -rl cities_tr supabase`) holds coordinates of the 81 province centres, written from memory by a builder (see the decision about it in `specs/001-ai-dietitian-app/decisions.md`, "From story 9's server work"). The launch checklist wants them checked against an official source.

1. Find an official or authoritative open source for the province centres' coordinates (for example the Harita Genel Müdürlüğü / TUCBS gazetteer, TÜİK, or OpenStreetMap's `place=city` nodes with `admin_level` province capitals, cross-checked with Wikidata's coordinates of each province centre). Prefer one whose terms allow use; write down the source, its licence and the date read.
2. Compare all 81: list the distance in km between ours and the source for each. Fix every one further than 5 km, and keep the file's format and order. If the weather of a city is cached anywhere by coordinates, say so.
3. If a test reads this file, keep it passing; add one small test that every entry lies inside Turkey's bounding box and that there are 81 unique plate codes, if no such test exists.
4. Tick the line in `specs/001-ai-dietitian-app/checklists/launch.md` about the province coordinates, with the source named, if all are within 5 km after the fix.

### Files you own
The cities file, its test, the checklist line, your notes. Nothing else.

### Checks
`bash scripts/check.sh` ends with "all checks passed" (another builder owns the local stack; if it is not up, run only the deno test of your file and say so).

### Report
Notes: source and licence, the table of distances before and after, the fixes, the checks. **Do not commit**; list your files. The architect commits.
