You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f109-pink-widgets.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the widgets in the pink look (D158)

Read the following:
- D148, D150, D158 and D147 in `specs/001-ai-dietitian-app/decisions.md`;
- the pink section of `build-state/light-palette.md`;
- `mobile/src/theme/accent.ts`;
- `mobile/src/lib/widget.ts`, `widgetData.ts` and its test;
- `mobile/targets/widget/*` (iOS and `.android.tsx`);
- `mobile/app/profile/widgets.tsx`;
- board 66 (`design/screens/Widget.html`);
- the pink twins 158 to 165 and how `design/tools/to_pink.py` makes them;
- the women's lines in `specs/001-ai-dietitian-app/copy/notifications.md`;
- the notes of the widget packages (`build-state/f57*`, `f67*`).

1. **Board first.** Draw a pink twin of board 66 showing every widget size in the pink look, and add it to `design/boards.json`. It shows:
   - a pink ring and bars;
   - a soft pink-tinted background;
   - a small sparkle or heart mark beside the title;
   - a short playful line where a size has room.

   Text keeps AA contrast: use `to_pink.py`'s checks or `design/tools/to_light.py --check`. Lock-screen widgets are monochrome on iOS, so only the mark or line may change there. Show what applies. Write the playful lines in Turkish, English and German: 3 to 5 short ones, in the tone of the women's notification texts, never about weight loss or promises. Run `python3 design/build.py` (0 problems) and look at the PNG.
2. **Build.**
   - `widgetProps` gets the accent and passes it to the widgets.
   - The widgets on both platforms draw the pink look when the accent is pink, and today's look otherwise.
   - A change of accent in the app redraws the widgets.
   - A test in `widgetData.test.ts` proves the accent reaches the props and the playful line is chosen deterministically, by the day.
   - The widget screen (`profile/widgets.tsx`) previews the pink look for a pink user.
3. **Prove it**, after f108 (Firebase) has finished its native builds:
   - Check with the architect, or wait until `build-state/f108-firebase.md` says it is done. You share `mobile/ios` and `mobile/android` with it.
   - Then build the dev app on "iPhone 17e" and on the emulator `Dilim_AI_Pixel` (never `sahada_pixel7`).
   - Add the widgets to the home screen for a female user with the pink look and for a lime user.
   - Take screenshots and set them beside your board. Steps 1 and 2 need no native build: do them first.

### Files you own
- `mobile/targets/widget/*`, `mobile/src/lib/widget.ts`, `widgetData.ts` and its test, `mobile/app/profile/widgets.tsx`;
- the widget keys in `mobile/src/i18n/{tr,en,de}/profile.json`, as new `widget.*` keys only, because others edit other keys of that file;
- the new board and `design/boards.json`;
- your notes and `build-state/f109-shots/`.

Three other builders run at the same time:
- f106 owns the legal texts;
- f107 owns the rules, the food data and the build's Supabase stack;
- f108 owns `app.config.ts`, the package files and Firebase.

Touch none of their files and do not reset the database. Do not run `scripts/check.sh --db`.

### Running things
- Run your own Metro on 8081 only after f108 has stopped its own.
- The Mac has been under heavy load. If an emulator build times out, retry once with a longer wait, then report.
- Stop what you start, by PID.
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17").
- No paid model calls.

### Checks
- `python3 design/build.py` reports 0 problems.
- In `mobile/`: `npx tsc --noEmit`, `npx expo lint`, and `deno test` on `mobile/src` pass.
- The screenshots of both looks on both platforms.

### Report
Finish your notes with:
- the files changed;
- the lines added;
- how each check was verified, with screenshot paths;
- what was not verified.

**Do not commit.**
