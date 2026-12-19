You are a checker in the Dilim AI build harness. Project root: this folder. **You change no file** except your notes, `build-state/h2-a11y-audit.md`.

## Your work package: can a screen reader use every control?

Write a small script in `/tmp` (Python, not in the repository) that reads every `.tsx` file under `mobile/app/` and `mobile/src/components/` and lists:
1. `Pressable`, `TouchableOpacity` and `Button`-like elements whose only child is an icon (an `<Svg>`, an icon component, an `Image`) and that have no `accessibilityLabel` (or `aria-label`), with file:line.
2. `TextInput`s without `accessibilityLabel` and without a visible label component next to them (judge by reading the few hits).
3. `Image`s that are not decorative and have no `accessibilityLabel`, and decorative ones not hidden (`accessible={false}` or `importantForAccessibility="no"`).
4. Touch targets smaller than 44×44 (look for `width`/`height`/`size` under 44 on pressables without `hitSlop`).
Skip `mobile/app/dev/`. Then read each hit in the file and drop the false ones (e.g. a label passed through a component's props). Report only what you checked by reading, quoting the line.

### Report
End your notes with four lists (or "none"), the script's path and how to run it.
