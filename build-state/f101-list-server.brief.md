You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f101-list-server.md` from the first minute.

## Your work package: the server and data side of the dietitian's list (D143, D152, D153)

Read D143, D152 and D153 in `specs/001-ai-dietitian-app/decisions.md`, the boards 168 to 180 (`design/screens/Liste*.html`, `BugunListe*.html`), `build-state/f98-dietitian-list-boards.md` and `build-state/f98-shots/selin.py` (the synthetic list and how its numbers were computed). Read `data/foods/README.md` and how the menu and plate functions are built (`supabase/functions/`, the stub of D29, the rules module and `contracts/rules.md`). A real list exists on the owner's machine (`~/.dilim-ai/samples/`): you may read it to understand the format, **never copy it or anything from it into the repository**. Tests use Selin's synthetic list.

1. **Food data** (`data/foods/`): an exchange-group column for every food (starch, lean protein, medium/fatty protein, milk, fruit, fat, free vegetable, none), filled provisionally as D153 says, with a short rule list in the README; a household-measure table (yk, tk, su bardağı, çay bardağı, dilim, adet, kase, fincan, avuç → grams, per food type, sourced: say where each figure comes from); `build_foods.py` validates both and reports no problems.
2. **Schema** (a new migration, the next free number after a `git pull`): a dietitian list per user (week, slots with times, options, items with household amount, matched food, exchange group, frequency, fixed flag, notes), its status (read, confirmed, replaced), and the user's swaps; RLS as the other user tables.
3. **Reading** (`supabase/functions/list-read/`): takes a photo, calls the vision route through `claude.ts` (free model or stub; **no paid model**), returns the structure of point 2 with each line's confidence; then matches every item to a food and group in code (never by the model) and computes kcal through the rules module. Lines it cannot read or match are marked. Schema-validate the model's answer like the plate route. In tests the stub returns Selin's list.
4. **Swaps** (`supabase/functions/list-swap/` or a pure shared module plus a thin function): for an item, 3 to 5 foods from the same exchange group and slot, within ±10 % energy, at ×1 or ×½ portion, excluding the user's exclusions, ranked by closeness; items in the dietitian's list first ("Listende var"); none for group "none". Pure function with tests.
5. **The day for a list user**: a pure function that, given the confirmed list, today's picks and logged meals, returns "Listene göre" kcal and the minimum-intake note of D153 (from the rules module's floor).
6. Tests for 3 to 5 (stub only), and a rules or data check that every food has a group.

### Files you own
`data/foods/` (columns, measures, README, `build_foods.py`), a new migration, `supabase/functions/list-read/`, `list-swap/` (or `_shared/listSwap.ts`), `_shared/` new modules, `claude.ts`/`models.ts` only to add the list route (free model by default, as every route), their tests, `contracts/` notes for the new route, your notes. Nothing in `mobile/` or `design/`.

### Running things
Use the build's local stack: if it is up (`supabase status`), use it and do not stop it; if not, start it and stop it at the end. Never touch the owner's demo (ports 5532x) or the hosted project. No paid model calls; free model calls only if the vision route can be tried on a synthetic image you generate (say what happened).

### Checks
`python3 data/foods/build_foods.py` reports no problems; `bash scripts/check.sh` ends with "all checks passed" (`--db` if you own the stack); the swap for Selin's ızgara tavuk returns the four foods of board 175 or say why it differs.

### Report
Notes: data columns and sources, the migration, the functions, the tests, the gate's lines, what was not verified. **Do not commit**; list your files. The architect commits.
