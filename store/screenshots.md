# Store screenshots: the shot list (package f69 follows this literally)

Both stores show the same eight screens in the same order, in Turkish, English and German. Words
for the store pages are in `app-store.md` and `google-play.md`; this file is only the pictures.
Written 22 December 2026 (package f68, task T165). Captured by package f69 on 22 December 2026 (see the last section).

## What the next builder needs to know first

- **Order sells.** The first three pictures are the only ones most visitors see without
  scrolling: plate advice, plan, menu. Do not reorder.
- **Each picture** is the app screen in a phone frame under a text band: the **headline** (at most
  30 characters, bold, Inter 700, lime `#A3E635` on the dark canvas `#0F1110`) and the **sub-line**
  (regular, white) from the table at the end. The band's layout is the builder's to design; keep
  the brand sheet (board 00, `design/screens/Marka.html`) as the reference. Same layout on every
  picture and language. The headline and sub-line are in the table, character counts checked.
- **Real app, real data.** Screens come from the running app (development build, because the
  story day `?now=` works only there), never from the design boards. The boards are the check:
  compare each result with its board using `scripts/compare.py` as `HANDOVER.md` describes.
- **No simulated claims.** Do not retouch numbers, do not show the "dev" banners or a keyboard,
  and do not show a notification, a debug menu or a placeholder in [BRACKETS].
- **Do not write a weight promise** into a picture: the guarantee picture shows what board 109
  shows, nothing more.

## Device sizes

| Store | Device | Size to capture (pixels, portrait) | Count |
|---|---|---|---|
| App Store | iPhone 6.3" with Dynamic Island: simulator **iPhone 17** (the repo's "iPhone 17e" has 1170 x 2532, a size Apple does not list: do not use it) | **1206 x 2622** (also accepted: 1179 x 2556) | 8 per language |
| App Store | iPhone 6.9": simulator iPhone 17 Pro Max | 1320 x 2868 (from memory; only needed if Apple's page asks for it: it scales the 6.3" set up) | optional |
| Google Play | Phone: emulator `Dilim_AI_Pixel` (Pixel class) | **1080 x 2400** (9:20 is within Play's limit of 2.3 : 1; each side between 320 and 3840; PNG or JPEG, 8 MB at most) | 8 per language |
| Google Play | Feature graphic | 1024 x 500, JPEG or 24-bit PNG, no transparency | 1 per language |
| Google Play | Icon | 512 x 512 PNG, 1 MB at most (from `mobile/assets/icon.png`, board 00 mark) | 1 |

- Apple takes PNG or JPEG without an alpha channel: flatten the PNG onto `#0F1110` before upload
  (`sips -s format jpeg` or ImageMagick `-background '#0F1110' -alpha remove`).
- The app does not run on iPad (`supportsTablet: false`), so no iPad screenshots. Play: the app
  declares phones only; tablet and Wear screenshots are not needed.
- Sources: Apple, <https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/>;
  Google, <https://support.google.com/googleplay/android-developer/answer/9866151> (both read on
  22 December 2026).

## The reference setup (do it once)

1. Local stack: `supabase start`, then the functions served with
   `AI_STUB=1 DEV_PURCHASES=1 WEATHER_STUB=1` (the same as the demo folder in `HANDOVER.md`).
   No model is called; every answer is a canned one. If the owner has put a real Anthropic key in
   by then and approved the cost, real answers are better, but the stub answers are what is
   verified.
2. The user (Deniz, 92.0 kg to 80.0 kg, 2,050 kcal, story day 28 December 2026):
   `deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-store@example.com --history --review --menu --groups`
   then sign in as `HANDOVER.md` step 3 describes (`scripts/shot.py --signin EMAIL CODE`, restart
   the app, wait 15 seconds). Create a second user with `--ramadan --weather` for the seasonal
   spare (picture 9).
3. Open the app at `/?now=2026-12-28T19:34` and keep that clock for every picture (a development
   build keeps it for the session).
4. Language: set it in Profil > Dil (`/profile/language`) before each run of eight; the phone's
   own language must match it (it decides the system texts and the widget).
5. A clean status bar: iPhone, `xcrun simctl status_bar booted override --time 9:41 --batteryState charged --batteryLevel 100 --cellularMode active --cellularBars 4 --wifiBars 3`.
   Android emulator: system UI demo mode (`adb shell settings put global sysui_demo_allowed 1`,
   then the `com.android.systemui.demo` broadcasts for clock 0941, full battery, full wifi, no
   notifications).
6. Capture: iPhone `xcrun simctl io booted screenshot FILE.png`; Android `adb exec-out screencap -p > FILE.png`.
   `scripts/shot.py ROUTE OUT.png --wait 4` does the route and the shot on the iPhone.

## The eight pictures

### 1. plate: "Tabağını çek" answered with eat all, half, leave (board 24, Oneri2)

- **Route**: `/scan` then the sample plate of the development build (`/scan?preset=board`), so
  the stub case `reference` answers; the result is `/scan/advice`. Wait for the answer (the
  analysing screen, board 23, is not the picture).
- **Data state**: Deniz at the story day, dinner slot, nothing logged yet for dinner. The plate of
  the stub: Adana kebap, bulgur pilavı and the other items of `REFERENCE_PLATE`
  (`supabase/functions/_shared/stub.ts`); the screen shows "Tamamı / Yarısı / Bırak" per item and
  the remaining budget line. Scroll so that the three choices and the "bu öğünden sonra ... kcal
  kalır" line are visible together.
- **Note for the owner**: the sample plate is a drawn or placeholder photo of the development
  build. A real photograph of a Turkish plate would sell better (open decision 10); if one exists,
  use it as the scan photo and the stub's answer still matches the dishes only if the dishes are
  the same ones.

### 2. plan: the personal plan (board 18, PlanHazir)

- **Route**: `/(onboarding)/plan-ready` (open it from a fresh sign-up of Deniz's answers, or with
  the dev route if one exists; if the screen needs a session without a plan, make a throw-away
  user with the same nine answers: male or female as the board shows, 92.0 kg to 80.0 kg).
- **Data state**: 2,050 kcal a day, the three paces visible as on the board.
- Spare if the plan screen cannot be reached with Deniz's numbers: board 10 (`/(onboarding)/pace`).

### 3. menu: the weekly Turkish menu (board 32, Menu)

- **Route**: `/(tabs)/menu`, fixture option `--menu`.
- **Data state**: the current week, Monday to Sunday, the day of the story day selected, the
  change counter showing three changes left. Not the "being prepared" (board 92) or "failed"
  (board 136) state.

### 4. chat: the dietitian that knows you (board 25, Diyetisyen)

- **Route**: `/(tabs)/dietitian`.
- **Data state**: send "Akşam dışarıdayım, kebapçıya gidiyoruz." (the stub case `plain` answers
  with portion advice, board 25's text); for English and German keep the same question translated
  in the language of the run, the answer stays the canned Turkish text only if the stub has no
  translation: **check this and, if the answer is Turkish in an English run, use the Turkish
  run's picture for Turkish and tell the owner that English and German need the real model** (the
  stub is not translated). The picture shows the question, the answer and the note that the
  answer used the user's own numbers if the board does.

### 5. progress: the weight line against the plan (board 34, Ilerleme)

- **Route**: `/(tabs)/progress`, fixture option `--history` (28 days of logs and weigh-ins) and
  `--review`.
- **Data state**: the weight line from 92.0 kg towards 80.0 kg, the weekly pace row, the streak.

### 6. widget: calories left on the home screen and the lock screen (boards 66, Widget)

- **iPhone**: a real home-screen picture of the simulator with the medium widget "kcal kaldı /
  Bütçe / Tabağı çek" added and the story day's data (the f63 and f67 shots in `build-state/` show
  how, `targets/widget/`). Add the lock-screen widgets (eaten, left, both) in a second picture
  only if one picture can hold both; otherwise the home screen only.
- **Android**: the emulator's home screen with the 4 x 2 widget (`DilimWidget.android.tsx`).
- **Data state**: some meals logged, "kcal kaldı" showing a believable number (not 0, not the full
  2,050).
- **Fallback**: `/profile/widgets` (board 66) if a widget cannot be placed.

### 7. guarantee: the result guarantee (board 109, Garanti)

- **Route**: `/guarantee` (the page the paywall links to), Deniz's user. The screen shows the
  30 days, the 24 logged days and the weekly weigh-in conditions.
- **Not**: the claim states (boards 112 to 115). Do not show a refund amount.
- The sub-line must stay as the lawyer approves the guarantee wording (open): if the lawyer
  changes the wording, change this picture's sub-line, not the screen.

### 8. groups: do it together (board 68, GrupDetay)

- **Route**: `/groups/<id>` of the fixture group "Haftada yarım kilo" (`--groups`), reached from
  `/groups`; the feed with Elif's post (12 likes, 3 comments).
- **Data state**: member weights are hidden by default (`hide_weight_in_groups` is true): leave it,
  do not show anyone's weight. Names are the fixture's sample names.

### 9. (spare, seasonal) Ramazan modu (board 61, RamazanModu)

- Use only if the owner has supplied prayer times by then: the app shows **no** iftar or sahur time
  without them (D79), and a store picture of Ramadan mode without times would show an empty
  promise. If times are loaded, put it in place of picture 8 from the month before Ramadan 2027
  (it begins about 8 February 2027, my estimate, not verified). Route `/profile/ramadan`, user with
  `--ramadan`.

## Headlines and sub-lines (headline at most 30 characters, counts checked by script)

| # | Screen | Turkish headline / sub-line | English | German |
|---|---|---|---|---|
| 1 | plate | **Hepsini ye, yarısını ye, bırak** / Tabağını çek; her yemek için net öneri. | **Eat all, half, or leave it** / Photograph your plate, get a clear call per item. | **Alles, halb oder liegen lassen** / Teller fotografieren, für jedes Gericht ein klarer Rat. |
| 2 | plan | **Sana özel plan** / Kilona ve hedefine göre; hızlı, dengeli ya da yavaş. | **A plan made for you** / From your weight and goal: fast, balanced or slow. | **Ein Plan nur für dich** / Aus Gewicht und Ziel: schnell, ausgewogen oder langsam. |
| 3 | menu | **Haftalık Türk mutfağı menüsü** / Kalori hedefine göre, haftada 3 kez değiştirilebilir. | **Your week of Turkish meals** / Fits your calorie target; change it 3 times a week. | **Dein Wochenmenü, türkisch** / Passt zu deinem Kalorienziel, 3 Änderungen pro Woche. |
| 4 | chat | **Seni tanıyan diyetisyen** / Senin verinle cevap verir, her şeyi hatırlar. | **A dietitian who knows you** / Answers from your own data and remembers it all. | **Ein Berater, der dich kennt** / Antwortet mit deinen Daten und merkt sich alles. |
| 5 | progress | **Her hafta planın güncellenir** / Tartıl; aynı hızda devam et, hızlan ya da yavaşla. | **Your plan adapts every week** / Weigh in; keep the pace, speed up or slow down. | **Dein Plan passt sich an** / Wiegen; Tempo halten, schneller oder langsamer. |
| 6 | widget | **Ana ekranda kalan kalorin** / Ana ve kilit ekranı araçları, tek bakışta. | **Calories left, on your screen** / Home and lock-screen widgets, at a glance. | **Restkalorien im Blick** / Widgets für Home- und Sperrbildschirm. |
| 7 | guarantee | **30 gün sonuç garantisi** / Planı uygula; yeterli sonuç yoksa ilk ödeme iade. | **30-day result guarantee** / Follow the plan; too little result, first payment back. | **30 Tage Ergebnisgarantie** / Plan befolgt, zu wenig Ergebnis: erste Zahlung zurück. |
| 8 | groups | **Arkadaşlarınla birlikte** / Özel grup kur, davet bağlantısıyla çağır. | **Do it together** / Start a private group, invite friends with a link. | **Gemeinsam statt allein** / Private Gruppe gründen, Freunde per Link einladen. |

## Checks before the pictures go to the owner

1. Count: 8 per language per store (the Apple set is 1206 x 2622, the Play set 1080 x 2400).
2. Every headline at most 30 characters; no text cut off by the frame.
3. No picture shows a name, e-mail or number of a real person; the only person is Deniz.
4. The language of the phone, the app and the text band is the same in each set.
5. Open each picture next to its board; they must agree on the labels and numbers.
6. No picture claims a result, a weight or a medical effect (see "What must not be claimed" in
   `listing.md`).

## Making the pictures again (package f69)

Raw captures: `python3 store/screenshots/capture.py ios|android tr|en|de` (Metro, the app signed in as the
reference user on the device; `capture.py PLATFORM plan tr en de` last, it signs out). Framed pictures, the
feature graphic and the Play icon, with a size check: `python3 store/screenshots/make.py` (Python, Pillow, Chrome).
Output: `store/screenshots/{ios,android}/<lang>/NN-name.png`, `store/screenshots/play/`. English and German
plate and chat pictures carry `_stub-turkish-text` in the name: the stub answers in Turkish; retake them with the real model.
