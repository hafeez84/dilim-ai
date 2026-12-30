# f112 research: what makes a widget beautiful (D162)

Package f112, phase 1. Reference images were kept outside the repository (the session's scratchpad,
`f112-refs/`), because they are other companies' work.

## 1. What the good ones have in common

| Quality | What it means for a calorie widget | Seen in / source |
|---|---|---|
| **One hero number** | A small widget shows one piece of information. The number is the design: big, bold, tight tracking, and everything else is secondary. | HIG "Small widgets use their limited space to typically show a single piece of information"; Calories Left (built around the calories left); Android "get bolder with headlines, labels, and data" |
| **One surface, not boxes in a box** | The widget is a single field with its content placed on it, inset 16 pt (11 pt for tight groups) and following the widget's own corner radius (ContainerRelativeShape). Board 66 has two cards with borders inside the medium widget over a canvas colour: the "too simple" look partly comes from this card-in-card. | HIG "Choosing margins and padding", "Coordinate the corner radius" |
| **Colour field, quietly** | A soft colour field or gradient gives identity without competing with the number. Brand colour, typeface and glyphs make it recognisable; a logo is seldom needed (a small mark top-right at most). | HIG "Use brand elements thoughtfully", "Use color to enhance … without competing"; Lifesum's widget was designed to be recognised without a logo |
| **A gauge that reads at a glance** | One ring or bar for "how much of today is used". Rings read best with a round cap and a light track. Apple keeps the three concentric Activity rings for Move, Exercise and Stand only, so a triple concentric ring must not be used. | HIG Activity rings ("use Activity rings only to show Move, Exercise, and Stand"); Last Calorie Tracker / CalVue AI (net-calorie ring); Apple's Smart Stack "circular graphic layout" |
| **Information density balanced** | Larger sizes add layers (the next meal, macros, the day's meals), they do not stretch the small one. "Sparse layouts can make the widget seem unnecessary, while overly dense layouts are less glanceable." | HIG "Balance information density", "Offer widgets in multiple sizes when doing so adds value" |
| **States over the day** | The widget should change with the moment: a morning that has not started, a meal that is open now, an evening close to the target. A widget that looks the same at 07:30 and 21:00 feels dead. | Gentler Streak's widgets (praised as "beautifully designed and easy to interpret", refreshed every morning); Oura's score widgets |
| **A little character** | Carrot Weather won an Apple Design Award partly on personality in its widgets. Dilim has a character (the slice's seeds as eyes, board 00), today kept to sign-up. | ADA 2021 (Carrot Weather, Interaction) |
| **Works without its colours** | Home-screen tinted and clear modes (iOS 18 and 26) remove the background, turn everything white and desaturate images; the lock screen is monochrome (vibrant). Meaning must come from text and shape, not colour alone. | HIG "Convey meaning without relying on specific colors"; WWDC25 "What's new in widgets" (session 278); WidgetKit "Optimizing your widget for accented rendering mode and Liquid Glass" |
| **Empty state that invites** | Before sign-in the widget shows a clear call to action, not a bare name. | Android Widget Quality Tier 2, WT-1 |
| **Typography** | 11 pt minimum, real text (not rasterised), numbers with monospaced digits so they do not jump. | HIG "Avoid very small font sizes", "Avoid rasterizing text" |
| **Android specifics** | Fill the grid on all four edges, resizable to 2×1 and two of 1×1, 2×2, 4×2, 4×4 for Tier 1; system corner radius; light and dark palettes; 48 dp touch targets; accurate picker preview. | Android Widget Quality Tiers (Tier 1: WL-1.1, WL-2, WC-2, WS-2; Tier 2: WL-4.2, WT-1) |

What we could not see: Cal AI's own widgets (its App Store page and version notes do not mention
widgets, `research/calai-screens/` has none), and screenshots of MyFitnessPal, Lose It!, Yazio and
Fastic widgets (their listings mention widgets only in words: Yazio "calories, nutrients and water at
a glance"). Dribbble and Mobbin could not be read without a browser session. The findings above rest
on Apple's and Google's guidance, Lifesum's and Oura's support pages, the listings of newer AI
calorie trackers and Apple Design Award write-ups.

## 2. Where board 66 and 181 fall short

- The medium widget is two bordered cards on a canvas: boxes in a box, with 1 pt lines, which reads as
  a form, not a widget. Apple's own widgets are one surface.
- The small widget is a number on white, centred, with nothing that says Dilim or what time of day it is.
- Nothing changes over the day except the number; the morning and the evening look the same.
- The gauge (pink only) is the lock-screen Gauge scaled 1.8×, so its stroke is thick and soft; on
  Android it became a bar (f109).
- No design for tinted or clear home screens; the empty state is the app's name alone.

## 3. Platform limits (checked in the installed code: @expo/ui 58.2.0, expo-widgets 58.0.34)

### iOS (WidgetKit through expo-widgets' SwiftUI components)
- **Available**: `VStack/HStack/ZStack`, `Text`, `Image` (`systemName` SF Symbols, `assetName`, and
  `uiImage` = a file URL, read from the shared `widgetsDirectory` the app writes to), `Gauge` with
  styles `circular`, `circularCapacity`, `linear`, `linearCapacity`, `ProgressView`, **`Chart`
  (Swift Charts) with `type: 'pie'` and `innerRadius`, `cornerRadius`, `angularInset`: a donut ring
  at any size**, shapes (`Circle`, `Capsule`, `RoundedRectangle`, `UnevenRoundedRectangle`,
  `ConcentricRectangle`), `strokeBorder`.
- **Styles**: `background()` and `containerBackground(…, 'widget')` take a colour, a
  **linear, radial or angular gradient**, or a **material**; `shadow`, `blur`, `opacity`,
  `glassEffect`, `clipShape('containerRelativeShape')`, `monospacedDigit`, `contentTransition`.
- **Rendering modes**: `widgetAccentedRenderingMode` for images exists. There is **no
  `widgetAccentable` modifier and no way to read `widgetRenderingMode`** in the props (the
  environment exposes `widgetFamily`): in tinted and clear modes every view is drawn white on the
  system's glass, the container background disappears, and gradients keep their opacity but turn
  white. Design so the widget still reads when everything is white: shapes and text carry the
  meaning; tracks must be clearly lighter (opacity) than fills.
- **No `trim`**: an arc cannot be drawn with a stroked circle. Rings: the Swift Charts donut (any
  size, proper thickness) or the Gauge (fixed lock-screen size, scaling thickens it, f109).
  Not proven: that `Chart` renders inside the widget runtime of expo-widgets (it is SwiftUI Charts,
  which WidgetKit supports; expo's widget renderer may not include it). Phase 2 proves it first, the
  Gauge is the fallback.
- **Fonts**: the system font (SF Pro) in the widget; Inter would need the font in the widget
  extension (not done today). The boards draw Inter; on iOS the widget shows SF Pro, which the HIG
  prefers anyway.
- **Lock screen**: `accessoryCircular`, `accessoryRectangular` (and `accessoryInline`) render
  vibrant, monochrome; colours are ignored. `AccessoryWidgetBackground` exists.

### Android (Glance through expo-widgets' Jetpack Compose components)
- **Available nodes** (ExpoWidgetEmittableTree.kt): `Box`, `Row`, `Column`, `Text`, `Image`,
  `Spacer`, `LinearProgressIndicator`, `CircularProgressIndicator`, `LazyColumn`, `Button`s,
  `Checkbox`, `Switch`, `RadioButton`.
- **Modifiers**: `background` (a **colour only**), `cornerRadius`, padding, size, `openURL`.
  No gradient, no shadow, no blur.
- **Images**: `Image` with a drawable resource name or a `file://` URI in `widgetsDirectory`,
  PNG/JPEG/WebP, `contentScale`. So gradients, glass-like fields, the slice mark and **a ring at any
  size are possible as bitmaps**: a full-size `Image` placed first in a `Box`, the content on top.
- **Ring**: `CircularProgressIndicator` is drawn at a fixed small size whatever its modifier says
  (f109). The way round: pre-rendered ring PNGs (for example 41 steps of 2.5 % per look, generated
  from the same SVG as the board by a script, shipped as drawables or written to `widgetsDirectory`
  by the app) chosen by `share`, with the number as real text on top. Drawables need a few lines
  of config plugin to land in `res/drawable` at prebuild (the existing `plugins/` pattern).
- **Fonts**: Roboto / the launcher's font; sizes in sp; Glance has no weight beyond normal, medium
  and bold.
- **Sizes**: one layout per widget, and Android tells the layout nothing of its size (f57), so each
  of 4×2, 3×1 and 2×1 stays its own widget as today.
- **Corner radius**: `cornerRadius` works from Android 12; Tier 1 asks for the system radius, which
  expo-widgets does not expose; 24 dp is close to Pixel's.
- **No lock-screen widgets** on phones: Android's 3×1 and 2×1 are home-screen widgets.

### Both
- Every number stays as it is today: written by `src/lib/widget.ts` from Today (day.ts, rules.ts).
  The macros, the day's meals and the streak are in `Today` already (`macros`, `meals`, `streak`),
  so a direction that shows them needs `widgetData` and `WidgetProps` to carry them; nothing is
  computed in the widget.

## Links
- Apple HIG, Widgets: https://developer.apple.com/design/human-interface-guidelines/widgets
- Apple, Optimizing your widget for accented rendering mode and Liquid Glass: https://developer.apple.com/documentation/widgetkit/optimizing-your-widget-for-accented-rendering-mode-and-liquid-glass
- WWDC25 session 278, What's new in widgets: https://developer.apple.com/videos/play/wwdc2025/278/
- WWDC23 session 10309, Design widgets for the Smart Stack: https://developer.apple.com/videos/play/wwdc2023/10309
- Apple HIG, Activity rings: https://developer.apple.com/design/human-interface-guidelines/activity-rings
- Android, Widget quality tiers: https://developer.android.com/design/ui/mobile/guides/widgets/widget_quality_guide
- Android, Widget style (colour, shape, expressive type): https://developer.android.com/design/ui/mobile/guides/widgets/style
- Lifesum widgets help page: https://help.lifesum.com/en/article/lifesum-widgets-your-daily-progress-at-a-glance-ios-1jtju8c/
- Oura widgets: https://support.ouraring.com/hc/lv/articles/11785597429907-Oura-Widgets
- Gentler Streak new widgets (9to5Mac): https://9to5mac.com/2025/02/14/gentler-streak-new-widgets/
- Apple Design Awards 2021 (Carrot Weather): https://www.macrumors.com/2021/06/10/2021-apple-design-awards/
- Calories Left: https://apps.apple.com/app/id6774017240 ; The Last Calorie Tracker: https://apps.apple.com/bf/app/id6784533063 ; CalVue AI: https://apps.apple.com/us/app/id6760278143
- Yazio listing (widget in words): https://apps.apple.com/us/app/id946099227
