You are a builder in the Dilim AI build harness, working as a screen designer. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` and `CLAUDE.md` first. Keep notes in `build-state/f88-light-boards.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: every board in the light palette (decision D144)

Read D144 in `specs/001-ai-dietitian-app/decisions.md` and `build-state/light-palette.md` (the palette; follow it exactly). Look at Cal AI's light screens in `research/calai-screens/` (open several: the onboarding 03 to 33 and the app screens after it) for how a light screen is lit: card shadows instead of borders, how selection looks, how charts read on white.

1. **Board 00** (`design/screens/Marka.html`, the brand sheet) first: the new palette, with the token names, and a short note on lime as a fill only and `accentInk` for lime meaning on white. The apple-slice mark and app icon stay as they are unless they become unreadable on white; if so, say what you changed.
2. **Every board** in `design/screens/` (not `screens-before-redesign/`): write one script (keep it at `design/tools/to_light.py`) that maps each old colour to its light token, including the rgba tints and the shades boards repeat, then go through the result board by board and fix by hand what a mapping cannot: lime used as text or icon (to `accentInk`), borders a light card no longer needs (Cal AI uses a soft shadow), dark overlays, charts, pills, the season boards (21, 28 to 30 and the theme screen), the system popups (they are iOS's light alerts now), and illustrations drawn with dark assumptions. The camera and photo screens keep a dark camera view.
3. Make sure contrast passes AA on every board (a small check in the script is enough: list the text colours used on each background and their ratios).
4. `python3 design/build.py` reports 0 problems; render `python3 design/build.py --png` and **look at every PNG**. Put side-by-side pictures of 8 typical boards (Today, a question with options, the plate result, the menu, the chat, a season board, a popup, the paywall) with the Cal AI screen nearest to each in `build-state/f88-shots/`.
5. Update CLAUDE.md's "Design language" line to the light palette (one line), and `design/review.html` if it hard-codes colours.

### Files you own
`design/` (screens, boards.json only if a title changes, build.py only if it hard-codes the dark colours, tools/), `CLAUDE.md` (the one line), your notes, `build-state/f88-shots/`. Touch nothing in `mobile/` (another builder does the app at the same time from the same palette file) or `supabase/`.

### Checks
- `python3 design/build.py` reports 0 problems; `python3 specs/001-ai-dietitian-app/contracts/rules_check.py` passes (no number changes).
- `grep -rlE "0F1110|181D1B|2A302D" design/screens` lists only the camera boards, each named in your notes with why.
- You looked at every PNG; the notes list any board you were unsure about.

### Report
Finish your notes with: what changed on board 00, the mapping, the boards fixed by hand and why, contrast results, the screenshots' paths, and what was not verified. Commit (identity from the repo's config; message starts with "f88:", ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), `git pull --rebase`, and push to main over SSH. Another session may push to main: never force-push, never discard others' work.
