# f24-text-scaling (T159)

## Status
- done. All 4 checks run; `mobile/src/` has 3 failures in another builder's
  `mobile/src/i18n/texts.test.ts` (not my files), everything else passes.

## Scope (owned)
- mobile/src/components/TextField.tsx
- mobile/src/components/TimePickerSheet.tsx
- mobile/src/accessibility.test.ts (known list only)

Did NOT touch anything else. Another builder owns mobile/src/i18n/ at the same time.

## The three findings and why each was pinned

1. TextField.tsx:160, large number of NumberStepper (72pt, boards 05/06/08).
   - Pinned so the 72pt display number never grew past the board's size.
   - Surrounding box: `styles.number` is a row with `flexShrink: 1` (no fixed
     width/height) between two 52x52 icon buttons. The Text already has
     `numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}`, so it
     shrinks to fit when it does not fit. RN 0.88 scales `lineHeight` by the
     font multiplier (RCTAttributedTextUtils.mm:248), so nothing clips it
     vertically. Room exists / it self-shrinks -> cap at 1.3.
2. TimePickerSheet.tsx:58, the colon (56pt, board 77).
   - Pinned because 56pt is already large. Box: `styles.picker` row (no fixed
     size, centred, gap 12); the colon Text has no fixed box.
3. TimePickerSheet.tsx:84, the hour/minute digits (56pt, board 77).
   - Same reason. Box: `styles.column` (alignItems center, gap 6) around two
     72x44 icon arrows; the column has no fixed width/height and the sheet body
     is a ScrollView with a max height, so it can grow.
   - Checked every fixed box in these components: StepButton 52x52 and Arrow
     72x44 are icon-only, none wraps text, so none had to become a minimum.

## Usages read
- NumberStepper: app/(onboarding)/height.tsx, weight.tsx, target-weight.tsx,
  app/weigh-in.tsx, app/profile/personal.tsx, app/dev/components.tsx.
- TimePickerSheet: app/setup/meal-times.tsx, app/dev/components.tsx.
- No caller puts the stepper or the picker in a fixed-width/height box.

## Change
- All three: `maxFontSizeMultiplier={1}` -> `maxFontSizeMultiplier={1.3}`.
  (The rule flags only values below 1.3, so they are no longer findings.)
- Nothing at scale 1 changes: same fontSize / lineHeight / letterSpacing /
  widths / gaps. Only the cap on growth changes.
- Comments above the pinned texts updated to say why 1.3.
- Removed the three entries from KNOWN_FINDINGS in accessibility.test.ts
  (the list is now empty).

## Visual check (simulator "iPhone 17e", text size restored to `large`)
- I can read pictures. Opened `/dev/components?show=inputs` (NumberStepper)
  and `/dev/components?show=time` (TimePickerSheet open). The onboarding route
  `/(onboarding)/height` did not land on the screen (the shot showed a group
  feed), so I used the dev board that renders the same components.
- At normal size: 178 cm / 92,0 kg, and 19 : 30, as the boards.
- At `content_size extra-extra-large`: both numbers and both time digits grew,
  stayed centred between the arrows, were not clipped, and did not overlap.
  The time sheet got taller but still fit.
- `xcrun simctl ui "iPhone 17e" content_size large` run afterwards; current
  value confirmed as `large`.

## Commands (real output, last lines)

### `deno test -A mobile/src/accessibility.test.ts` (project root)
```
a11y scan: 110 files, 2144 jsx tags checked; elements: pressables=105, textInputs=12, images=2 | known findings by rule: pressable-needs-role=0, pressable-needs-name=0, textinput-needs-name=0, image-needs-alt-or-hidden=0, text-must-scale=0 (total 0)
...
ok | 12 passed | 0 failed (63ms)
```

### `deno test -A --quiet mobile/src/` (project root)
```
FAILURES

translation texts: no finding outside the known list => ./mobile/src/i18n/texts.test.ts:339:6
rule 3 untranslated: failing when identical and long / has Turkish-only letter => ./mobile/src/i18n/texts.test.ts:423:6
rule 5 turkish words: failing when a Turkish-only letter leaks through => ./mobile/src/i18n/texts.test.ts:462:6

FAILED | 176 passed | 3 failed (942ms)
```
- All 3 failures are inside the other builder's in-progress
  `mobile/src/i18n/texts.test.ts`; nothing in my files fails.

### `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit`
```
TSC EXIT:0
```

### `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo lint`
```
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
LINT EXIT:0
```
