# h2: can a screen reader use every control? (audit, 19 December 2026)

Scope: every `.tsx` under `mobile/app/` (except `mobile/app/dev/`) and `mobile/src/components/`, 109 files.
Script: `/tmp/h2-a11y-audit.py` (Python 3, no packages). Run: `python3 /tmp/h2-a11y-audit.py` (optional argument: the `mobile` folder).
It prints candidates for the four checks; every candidate was then read by hand.

## 1. Icon-only pressables with no accessibilityLabel

None.

The script found 0 candidates. It treats a `Pressable`, `TouchableOpacity`, `TouchableHighlight`, `TouchableWithoutFeedback`, any `*Button` or any component given `onPress` as a pressable. Icon-only means the body holds `<Svg>`, `<Image>` or an `*Icon` and no `<Text`. Every pressable with an icon was labelled. Checked by reading the code it passes on: `mobile/src/components/RoundButton.tsx:31` (`accessibilityLabel={label}`, with the Icon as its only child) and `mobile/app/add.tsx:75` (the camera tile, which has visible `<Text>`).

## 2. TextInputs with no accessibilityLabel and no visible label

None.

All 12 `<TextInput` elements carry `accessibilityLabel`. Checked by reading each opening tag:
`app/(tabs)/dietitian.tsx:166`, `app/food/search.tsx:253`, `app/food/voice.tsx:138`, `app/groups/[id].tsx:194`, `app/groups/comments.tsx:166`, `app/profile/personal.tsx:125`, `app/profile/support.tsx:51`, `app/scan/fix.tsx:108`, `app/scan/fix.tsx:151`, `src/components/TextField.tsx:36`, `src/components/TextField.tsx:166`, `src/components/TextField.tsx:241`.
In `src/components/TextField.tsx:36` the visible label is `importantForAccessibility="no"` and the input is labelled by `accessibilityLabel={label}`, so the label is read once, by the input.

## 3. Images that are not hidden, or not decorative and not labelled

None.

There are two `<Image>` elements in the app. Both are decorative and hidden:
- `mobile/app/scan/analysing.tsx:79`: `<Image source={source} style={styles.image} resizeMode="cover" accessible={false} />`. Its parent View (line 77) is the labelled photo (`accessibilityLabel={t('analysing.photo')}`).
- `mobile/src/components/MealRow.tsx:27`: `<Image source={image} style={styles.thumb} accessible={false} />`. The row is a labelled Pressable whose text is its name.

## 4. Touch targets under 44 x 44 without hitSlop

None.

The script found 0 candidates. It resolves `width` and `height` from inline styles and from the `StyleSheet.create` blocks the pressable's `styles.x` references, and resolves `size.*` tokens from `src/theme/tokens.ts`. The smallest sizes on the pressables are 44 (`RoundButton.tsx`, `size.touch`), and the sheet arrow is 72 x 44 (`src/components/TimePickerSheet.tsx:10`). The small sizes that exist (`size.radio`, `size.iconSmall`, 10 to 18 points) belong to non-pressable Views, such as `app/paywall.tsx:243` and `app/(tabs)/menu.tsx:469`. Pressables that take their size from a variable or a percentage are not resolved by the script and were not read one by one.

## Not checked

- The script works by pattern, not by parsing JSX. The zero counts in 1 and 4 are its results, confirmed on samples, not a read of all 96 files that use a pressable.
- Icon sizes, colours and contrast were not in the brief and were not checked.
- Nothing was run on a device; VoiceOver and TalkBack were not used.

## Four lists

1. Icon-only pressables with no label: none.
2. TextInputs with no label and no visible label: none.
3. Images not hidden and not labelled, or decorative and not hidden: none. (The two decorative images are hidden, quoted above.)
4. Touch targets under 44 x 44 without hitSlop: none.

## Architect's check (19 December 2026)

Spot-checked the group feed (6 pressables: the two without a label, "Beğen" and "Yorum", carry visible text), the camera (2 of 2 labelled) and `Sheet` (the backdrop is hidden on purpose; the close button is labelled). Nothing to fix. A screen reader on a real phone is still the owner's (launch checklist).
