# f21-accessibility-test (T159 first step)

## Status
- done

## Scope
- Own only: mobile/src/accessibility.test.ts (new)
- No screen/component edits. Other builder touching GroupMenu.tsx and profile/index.tsx comments (untouched).

## What was built
- `mobile/src/accessibility.test.ts` — static heuristic accessibility scan over every `.tsx` under `mobile/app/` and `mobile/src/components/` (excluding `*.test.*`/`*.spec.*`). Modeled after `mobile/src/i18n/keys.test.ts` (same source-walk shape, small extraction parser, unit tests for extraction, visible KNOWN_FINDINGS list).

## How elements and their props are found
- Walks `mobile/app/` and `mobile/src/components/` recursively, collects `.tsx` non-test files (110 files).
- Scans source text for `<TagName ...>` openings. Parses props by walking forward from the tag name: handles quoted values (`"..."`/`'...'`), brace expressions (`{...}`) with nested braces/strings/templates/comments, boolean props, and skips `{...spread}`. Produces a `JsxElement` (tag, 1-based line, props, raw prop text, selfClosing, children text, normalized signature).
- For non-self-closing tags, finds the matching closing tag by counting same-tag depth (`findClosingTag`) and captures inner children text (used by rule 2). Maintains an ancestor stack (by end index) so rule 4 can see hiding ancestors.
- Checks only the target tags for rules 1-4 (`Pressable`, `TouchableOpacity`, `TouchableWithoutFeedback`, `TextInput`, `Image`). Scans ALL opening tags for rule 5 (`allowFontScaling` / `maxFontSizeMultiplier`).
- Rule 2 "has words" = children contain a `<Text ...>` element, OR a component with a `label="..."`/`label={...}` prop, OR an opaque bare expression child like `{content}` with no JSX tags (can't see through variable). Icon-only children (JSX tags, no Text, no label prop) count as "no words".
- Known findings matched by `rule + file + normalized opening-tag signature` (not line number), so line shifts don't stale the list. The test fails on unexpected findings and on stale known entries.

## What is not covered (heuristic limits)
- Props passed via spread (`{...props}`, `{...input}`) — can't see what they contain. (Rule 3 note: TextField.tsx's own TextInputs are checked at definition; `<TextField />` usages are not re-checked as TextInputs.)
- Dynamic values: `accessibilityLabel={someVar}` counts as present; meaning not verified.
- Image described by a non-hiding but accessible ancestor (e.g. a parent View with `accessible role="image" accessibilityLabel`) — rule 4 only treats `accessibilityElementsHidden` / `importantForAccessibility="no-hide-descendants"` ancestors as hiding, so such cases are flagged (see analysing.tsx known finding).
- Rule 3 has no "hidden from tree" escape hatch (matches the stated rule literally); hidden TextInputs with an accessible parent wrapper are flagged as known findings.
- Conditional/platform branches and elements rendered by native code outside these .tsx files.
- JSX inside comments/strings is unlikely but not specially filtered beyond normal scanning; no false positives observed.
- `role` prop accepted as alias for `accessibilityRole` (rule 1). `aria-label` accepted for name (rules 2/3/4).

## Summary line (real output)
```
a11y scan: 110 files, 2144 jsx tags checked; elements: pressables=105, textInputs=12, images=2 | known findings by rule: pressable-needs-role=3, pressable-needs-name=0, textinput-needs-name=2, image-needs-alt-or-hidden=1, text-must-scale=3 (total 9)
```

## Findings per rule (9 total, all known)
- pressable-needs-role: 3
- pressable-needs-name: 0
- textinput-needs-name: 2
- image-needs-alt-or-hidden: 1
- text-must-scale: 3

## Top 5 files by finding count
1. `src/components/TextField.tsx` — 4 (textinput-needs-name x2, pressable-needs-role x1, text-must-scale x1)
2. `src/components/TimePickerSheet.tsx` — 2 (text-must-scale x2)
3. `app/scan/analysing.tsx` — 1 (image-needs-alt-or-hidden)
4. `app/scan/barcode.tsx` — 1 (pressable-needs-role, dev-only)
5. `app/scan/index.tsx` — 1 (pressable-needs-role, dev-only)

(Only 5 files have findings.)

## Commands (real output, last lines)

### `deno test -A mobile/src/accessibility.test.ts` (project root)
```
a11y scan: 110 files, 2144 jsx tags checked; elements: pressables=105, textInputs=12, images=2 | known findings by rule: pressable-needs-role=3, pressable-needs-name=0, textinput-needs-name=2, image-needs-alt-or-hidden=1, text-must-scale=3 (total 9)
...
ok | 12 passed | 0 failed (62ms)
```

### `deno test -A --quiet mobile/src/` (project root)
```
a summary of another day has no next meal ... ok (22µs)
the evening snack has no time and stays open until logged ... ok (22µs)

ok | 167 passed | 0 failed (674ms)
```

### `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo lint`
```
Found '/Users/hafizullahqasemi/apps/dilim-ai/mobile/.nvmrc' with version <24>
Now using node v24.18.0 (npm v11.16.0)
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
EXIT:0
```

## Assumptions / notes
- No screen or component was edited.
- `TouchableOpacity` / `TouchableWithoutFeedback` are included in rule 1/2 per spec but none exist in the codebase today (0 found).
- The scan counts 12 TextInput elements total (all in components, notably TextField.tsx defines 3); TextField usages are not double-counted as TextInputs (by rule).
- Did not run `deno fmt` on this file (not in supabase/functions; repo has no root deno fmt config mandate for mobile/src tests, and I avoided broad formatting).
