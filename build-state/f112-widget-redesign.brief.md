You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f112-widget-redesign.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: beautiful widgets, from research (D162)

The owner finds the widgets too simple. Read:
- D126, D148, D158 and D162 in `specs/001-ai-dietitian-app/decisions.md`;
- board 00 (`design/screens/` brand sheet), board 66 (`Widget.html`) and board 181 (`WidgetPembe.html`);
- `build-state/light-palette.md`;
- the notes of f57, f67 and f109;
- the widget code in `mobile/targets/widget/` and `mobile/src/lib/widget*.ts`.

### Phase 1: research and three directions (stop after it)
1. **Research online** what makes a widget look beautiful. Look at:
   - Cal AI's widgets and those of other calorie, nutrition and health apps (MyFitnessPal, Lose It!, Yazio, Lifesum, Fastic, Apple Fitness and Health, Oura, Gentler Streak);
   - Apple's widget guidelines and WWDC widget design sessions, including iOS 26/27's glass and tinted modes;
   - Material You and Glance widget guidance;
   - widely praised widgets, such as Apple Design Award winners and widget galleries (Dribbble, Mobbin, Behance).

   Write `build-state/f112-research.md` with what makes them good (hierarchy, one hero number, rings and gauges, depth, colour fields, typography, small illustrations or mascots, glanceability, states over the day) and links. Save a few reference images **only outside the repository** (scratchpad); they are other companies' work and the repository is public.
2. **What the platforms really allow.** Check what expo-widgets' SwiftUI components support today (gradients, shadows, images, `Gauge`, containerBackground, accented and tinted rendering modes) and what Glance supports (image backgrounds, gradients through drawables, its fixed-size circular indicator f109 found; a bitmap ring drawn in Kotlin or by the app is a possible way round). Write the limits down.
3. **Draw three directions** as new boards (the next numbers in `design/boards.json`). Each covers:
   - every size, iOS small, medium and lock screen, and Android 4×2, 3×1 and 2×1;
   - the lime and the pink look;
   - two moments of the day (morning, with nothing eaten; evening, nearly at target);
   - the empty signed-out state.

   Keep Dilim's own design language (board 00: the slice mark, Inter, lime as a fill with dark text, the pink tokens), copy no app's look, and keep text at AA contrast. Ideas welcome:
   - a large hero number with a soft gradient field;
   - a macro ring set;
   - the apple-slice mark reacting to the day;
   - a meal timeline strip;
   - a gentle glass look.

   Run `python3 design/build.py` (0 problems) and look at the PNGs. Make one side-by-side image of the three directions: `build-state/f112-shots/directions.png`.

Then **hand back** with the research summary, the three directions in one line each, the platform limits for each direction, and your recommendation. The architect picks one.

### Phase 2 (only after the architect's choice)
Build the chosen direction on both platforms, keeping f109's accent wiring and lines. Then prove it with screenshots of both looks on "iPhone 17e" and `Dilim_AI_Pixel` (never `sahada_pixel7`), beside the board.

### Files you own
- New boards and `design/boards.json` (add entries only);
- in phase 2: `mobile/targets/widget/*`, `mobile/src/lib/widget*.ts`, `mobile/app/profile/widgets.tsx`, the `widget.*` keys in `profile.json`, and boards 66 and 181;
- your notes and `build-state/f112-shots/`.

**f110 is running** its database gate, screenshots and a full `design/build.py --png`. In phase 1:
- do not run `--png` yourself; render only your own boards;
- do not reset the database;
- do not run native builds or Metro.

In phase 2 the architect will tell you when the devices are free.

### Running things
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17").
- No paid model calls.
- Stop what you start, by PID.

### Checks
- `python3 design/build.py`: 0 problems.
- In phase 2: `npx tsc --noEmit`, `npx expo lint`, `deno test` on `mobile/src`, and the device screenshots.

**Do not commit.**
