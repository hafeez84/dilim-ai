# f23-accessibility-fixes (T159)

## Status
- done

## Scope (owned)
- mobile/app/scan/analysing.tsx
- mobile/app/scan/barcode.tsx
- mobile/app/scan/index.tsx
- mobile/src/components/TextField.tsx
- mobile/src/accessibility.test.ts (known list only)

Did NOT touch (other builder): mobile/app/groups/comments.tsx, mobile/app/groups/[id].tsx, mobile/src/lib/profile.ts, mobile/app/_layout.tsx.

## What changed (per finding)

1. `image-needs-alt-or-hidden` app/scan/analysing.tsx:79
   - Element: `<Image>` showing the scan photo inside a View that already has `accessible accessibilityRole="image" accessibilityLabel={t('analysing.photo')}`.
   - Fix: added `accessible={false}` to the Image (decorative; parent already names the region). No new name/translation.
   - Pattern copied from: decorative/hidden elements using `accessible={false}` (e.g. `mobile/app/scan/index.tsx:149` Svg corners `accessible={false}`, and `mobile/app/groups/comments.tsx` backdrop `accessible={false}`).

2. `pressable-needs-role` app/scan/barcode.tsx:117
   - Element: dev-only sample-code Pressable (text child "known"/"unknown").
   - Fix: added `accessibilityRole="button"`. Name already provided by visible text child; no new translation.
   - Pattern copied from: button Pressables with `accessibilityRole="button"` (e.g. `mobile/src/components/Button.tsx:38`, `mobile/src/components/RoundButton.tsx:23`, `mobile/app/scan/index.tsx:187` shutter).

3. `pressable-needs-role` app/scan/index.tsx:159
   - Element: dev-only sample-photo Pressable (text child names the stub case).
   - Fix: added `accessibilityRole="button"`. Name already provided by visible text child; no new translation.
   - Pattern copied from: same button role pattern as (2).

4. `textinput-needs-name` src/components/TextField.tsx:166 (NumberStepper hidden input)
   - Element: hidden `TextInput` (`accessible={false}`) inside `NumberStepper`; parent Pressable carries the accessible name/value/actions.
   - Fix: added `accessibilityLabel={label}` (reuses existing `label` prop, already user-language from callers). No visual change.
   - Pattern copied from: parent Pressable in same component uses `accessibilityLabel={label}` (`TextField.tsx:148`); TextField's own visible input uses `accessibilityLabel={label}` (`TextField.tsx:38`).

5. `pressable-needs-role` src/components/TextField.tsx:223 (CodeField wrapper Pressable)
   - Element: accessible Pressable that focuses the hidden code input; had label/value/actions but no role.
   - Fix: added `accessibilityRole="button"` (activator). No visual change.
   - Pattern copied from: activator Pressables like `SelectField` in same file (`TextField.tsx:73`, `accessibilityRole="button"`) and `StepButton` (`TextField.tsx:202`).

6. `textinput-needs-name` src/components/TextField.tsx:239 (CodeField hidden input)
   - Element: hidden `TextInput` (`accessible={false}`) inside `CodeField`; parent Pressable carries the name.
   - Fix: added `accessibilityLabel={accessibilityLabel}` (reuses existing prop passed by callers, e.g. `email-code.tsx` passes `t('code.field', { length })`). No visual change.
   - Pattern copied from: parent Pressable in same component uses `accessibilityLabel={accessibilityLabel}` (`TextField.tsx:226`).

## Left open (intentional)
- 3x `text-must-scale` in src/components/TextField.tsx:160 and src/components/TimePickerSheet.tsx:58,84 (`maxFontSizeMultiplier={1}` on large number / time-picker digits). Left on known list; changing affects layout and needs simulator visual decision. Added one-line comment above KNOWN_FINDINGS.

## Decisions / assumptions
- No new translation keys needed: hidden inputs reuse existing props (`label` / `accessibilityLabel`) already supplied in the user's language by callers; dev sample buttons already expose visible text children; analysing photo image hidden as decorative because parent already labels the region.
- Did not touch TimePickerSheet.tsx or any text-must-scale finding.
- Did not touch the 4 forbidden files.

## Commands (real output, last lines)

### `deno test -A mobile/src/accessibility.test.ts` (project root)
```
a11y scan: 110 files, 2144 jsx tags checked; elements: pressables=105, textInputs=12, images=2 | known findings by rule: pressable-needs-role=0, pressable-needs-name=0, textinput-needs-name=0, image-needs-alt-or-hidden=0, text-must-scale=3 (total 3)
known  text-must-scale  src/components/TextField.tsx:160  <Text style={styles.bigNumber} maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
known  text-must-scale  src/components/TimePickerSheet.tsx:58  <Text style={[styles.digits, styles.colon]} maxFontSizeMultiplier={1}>
known  text-must-scale  src/components/TimePickerSheet.tsx:84  <Text style={styles.digits} maxFontSizeMultiplier={1}>
----- output end -----
accessibility basics: scan screens and components ... ok (55ms)
...
ok | 12 passed | 0 failed (61ms)
```

### `deno test -A --quiet mobile/src/` (project root)
```
a summary of another day has no next meal ... ok (18µs)
the evening snack has no time and stays open until logged ... ok (17µs)

ok | 167 passed | 0 failed (585ms)
```

### `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx tsc --noEmit`
```
Found '/Users/hafizullahqasemi/apps/dilim-ai/mobile/.nvmrc' with version <24>
Now using node v24.18.0 (npm v11.16.0)
EXIT:0
```

### `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo lint`
```
Found '/Users/hafizullahqasemi/apps/dilim-ai/mobile/.nvmrc' with version <24>
Now using node v24.18.0 (npm v11.16.0)
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
EXIT:0
```
