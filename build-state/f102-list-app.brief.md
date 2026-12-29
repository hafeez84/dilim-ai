You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f102-list-app.md` from the first minute.

## Your work package: the dietitian's list in the app (D143, D152, D153, D154)

Read D143 and D151 to D154 in `specs/001-ai-dietitian-app/decisions.md`, boards 168 to 180 (`design/screens/Liste*.html`, `BugunListe*.html`), `build-state/f98-dietitian-list-boards.md`, and the server side built in f101: `build-state/f101-list-server.md`, `supabase/functions/list-read/`, `list-swap/`, `_shared/dietitianList.ts`, migration 0024, `contracts/api.md` (the list section).

1. **Onboarding**: board 144 "Evet" → 168 → 169 (photo: camera or library; the photo kept on the phone) → the account is created as today → then 171 (reading through `list-read`) → 172 (check, each line correctable through 173 and `list-read`'s line mode) → confirm. List users skip the goal (07) and pace (10) screens; current weight asked, target weight optional, health conditions (09) always asked (D153 (5)). "Hayır" and "Sonra yüklerim" continue as today.
2. **Today for a list user** (174, 179): the slot's options with days eaten, items with kcal and the swap button, "Tabağı çek" and "Yedim", the ring "Listene göre" with the minimum-intake line of D153 (2) when it applies, the sleep rule card and water goal from the list's notes.
3. **Swap** (175, 176) through `list-swap`; picking one records it (`list_swaps`) and logs it.
4. **"Listem" tab** (177) instead of the weekly menu for list users; "Yeni liste yükle" (→ 170) and "Dilim AI planına dön" (178).
5. `config.dailyCaps.list` = 5 (D154 (3)); the account export and deletion include `dietitian_lists` and `list_swaps` (D154 (4)): find where export and deletion are built and add them, with a test.
6. Use only `colors.*` tokens for every colour (another builder, f100, makes the accent switch pink/lime underneath at the same time; never hard-code lime or pink).
7. Turkish copy from the boards; English and German strings added in the same i18n files (mark them for a native reader in your notes).

### Files you own
New screens and components for the list (e.g. `mobile/app/list/`, `mobile/src/components/list/`, `mobile/src/lib/list.ts`), the Today tab and the tab bar only where a list user's view differs, the onboarding screens `expert.tsx` and the new list steps, `mobile/src/lib/onboardingFlow.ts` / `onboardingStore.tsx` for the branch, `mobile/src/lib/config.ts` (the cap), the export/deletion code and its test, i18n files for the list, your notes, `build-state/f102-shots/`. Not `mobile/src/theme/`, `_layout.tsx`, `app.config.ts`, `package.json` (f100's).

### Running things
You own the local stack this time: `supabase start` and functions serve yourself; f100 will not reset it. Metro on port 8081. Use the Android emulator `Dilim_AI_Pixel` (f100 uses "iPhone 17e"); never `sahada_pixel7`. Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17"). Stop only what you started, by PID. **No paid model calls**: the functions run with the stub (no model key), which returns Selin's synthetic list. The real list in `~/.dilim-ai/samples/` is private: do not use it.

### Checks
`bash scripts/check.sh --db` ends with "all checks passed"; walk on the emulator as a new female user: "Evet" at 144 → photo (any image; the stub reads Selin's list) → account → reading → check (correct one line) → confirm → Today shows the list → swap ızgara tavuk → the swap is logged → Listem tab; screenshots beside boards 168 to 179 in `build-state/f102-shots/`; read the database afterwards (`dietitian_lists` confirmed, `list_swaps` row, the logged meal).

### Report
Notes: files, the flow as built, the tests, the gate's lines, screenshots, the database read, what was not verified. **Do not commit**; list your files.
