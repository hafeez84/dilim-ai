# Store screenshots: the shot list (package f69 follows this literally)

Both stores show the same eight screens in the same order, in Turkish, English and German. Words
for the store pages are in `app-store.md` and `google-play.md`; this file is only the pictures.
Written 22 December 2026 (package f68, task T165). Captured by package f69 on 22 December 2026 and again, with a
6.9-inch iPhone set, by package f83 on 23 December 2026 (see the last section).

## What the next builder needs to know first

- **Order sells.** The first three pictures are the only ones most visitors see without
  scrolling: plate advice, plan, the dietitian's list (since 29 December 2026; the menu is fourth). Do not reorder.
- **Each picture** is the app screen in a phone frame under a text band: the **headline** (at most
  30 characters, bold, Inter 700; the app is light since D144, so the band follows board 00's light palette) and the **sub-line**
  (regular) from the table at the end. The band's layout is the builder's to design; keep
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
| App Store | iPhone 6.3" with Dynamic Island: simulator "Dilim store 6.3" (an iPhone 17). Apple's page lists 1206 x 2622 and 1179 x 2556 as the **required** iPhone size (it groups them as the "Dynamic Island, medium" display) | **1206 x 2622** | 8 per language |
| App Store | iPhone 6.9" with Dynamic Island: simulator "Dilim store 6.9" (an iPhone 17 Pro Max). Apple lists 1260 x 2736, 1290 x 2796 and 1320 x 2868 for this display; it is not required, but without it the 6.5" set (1284 x 2778 or 1242 x 2688) becomes required | **1320 x 2868** | 8 per language |
| Google Play | Phone: emulator `Dilim_AI_Pixel` (Pixel class) | **1080 x 2400** (9:20 is within Play's limit of 2.3 : 1; each side between 320 and 3840; PNG or JPEG, 8 MB at most) | 8 per language |
| Google Play | Feature graphic | 1024 x 500, JPEG or 24-bit PNG, no transparency | 1 (Turkish text only) |
| Google Play | Icon | 512 x 512 PNG, 1 MB at most (from `mobile/assets/icon.svg`, board 00 mark) | 1 |

- Apple takes PNG or JPEG without an alpha channel: flatten the PNG onto `#0F1110` before upload
  (`sips -s format jpeg` or ImageMagick `-background '#0F1110' -alpha remove`).
- The app does not run on iPad (`supportsTablet: false`), so no iPad screenshots. Play: the app
  declares phones only; tablet and Wear screenshots are not needed.
- Sources: Apple, <https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/>
  (read again on 23 December 2026: "at least one screenshot for the iPhone with Dynamic Island, medium", 6.9" optional
  and the highest resolution Apple scales down from; 6.5" required when no 6.9" set exists; up to 10 per size, PNG or
  JPEG, no alpha); Google, <https://support.google.com/googleplay/android-developer/answer/9866151> (read on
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

## After D141 to D154 (29 December 2026, package f103)

- **Light look.** The app is light now (D144), so every picture is captured from the light app. Board 00 is the
  reference for the band. Re-capture all eight; the old dark pictures are out of date.
- **Two marketing lines (D151).** Line 1, the person without a dietitian, is pictures 1, 2 and 4 to 6 (plate, plan, menu,
  chat, progress): they sell "the affordable dietitian in your pocket". Line 2, the person who already has a dietitian,
  is the new **picture 3**. The set keeps eight pictures: the widget picture is dropped from the eight (its text stays
  below as a spare) because it shows the least that competitors do not.
- **Pink look (D148).** Only picture 3 uses it: its user is Selin (a woman, the list's synthetic client, boards 172 to
  177), whose app is pink, and it shows a second audience at a glance. Every other picture is Deniz (lime). The owner may
  prefer all lime or all pink: it is a capture setting (the user's sex), not a redraw. One set serves all
  languages and storefronts; stores do not take pictures per audience.
- **Not shown**: the seasonal icons (an icon is not a screen; if wanted, one picture of the theme screen, board Tema, can
  replace the spare) and the move reminder (a notification is never shown in a store picture, see above).

### 3. list: the dietitian's list with a swap (boards 174 and 175, BugunListe and ListeAlternatif)

- **Route**: Today for a list user (`/(tabs)/index`, board 174), then the sheet "Başka bir şey öner" (board 175,
  `src/components/Sheet.tsx`) opened from the Akşam slot's "ızgara tavuk göğsü" line. Capture the sheet open.
- **Data state**: Selin's synthetic list (`SELIN_READING` in `supabase/functions/_shared/listRoute.ts`), Monday 28
  December at 19:05, the sheet showing exactly what `swaps()` returns for her grilled chicken breast: **Izgara hindi
  göğsü** 215 kcal, "Listende var", 9 kcal az; **Izgara palamut** 238 kcal, 14 kcal fazla (board 175 and
  `dietitianList.test.ts`). Fixture and stub only: the real list the owner supplied is a person's health data and never
  goes on a store picture.
- **Not**: a real dietitian's name, a total the app does not compute, or a refund or result claim. The sheet's last line
  ("Diyetisyeninin planı aynı kalır...") stays in view: it is the point of the picture.
- **Blocker**: reading a real list needs a vision model and paid calls are not allowed yet (D123); the picture comes from
  the stub, like picture 1.

### 1. plate: "Tabağını çek" answered with eat all, half, leave (board 24, Oneri2)

- **Route** (f83): the real flow, not the board preset (`?preset=board` shows hard-coded Turkish text whatever the
  language): `scanFlow.startScan(<small JPEG of mobile/assets/dev/reference.jpg>, "reference")`, then `/scan/analysing`;
  the served functions answer with the stub case `reference`, in the user's language (see "The stub speaks the
  user's language"), and the app lands on `/scan/advice`. Delete the user's `scan_cache` row first: the same photo
  would be answered from the cache in the earlier language. Wait for the answer (the
  analysing screen, board 23, is not the picture).
- **Data state**: Deniz at the story day, dinner slot, nothing logged yet for dinner. The plate of
  the stub: Adana kebap, bulgur pilavı and the other items of `REFERENCE_PLATE`
  (`supabase/functions/_shared/stub.ts`); the screen shows "Tamamı / Yarısı / Bırak" per item ("All / Half / Leave") and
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
- **Data state**: 2,050 kcal a day. Since D134 the screen shows the user's one plan ("Yavaş plan · 168 gün · haftada
  yaklaşık 0,5 kg"), not the three paces; the sub-line of this picture ("hızlı, dengeli ya da yavaş") is therefore
  about the next screen, not this one (see "Not store-ready"). It exists only signed out: the capture signs the device
  out and uses the development preset (`?preset=reference&today=2026-12-28`); it is taken last.
- Spare if the plan screen cannot be reached with Deniz's numbers: board 10 (`/(onboarding)/pace`).

### 4. menu: the weekly Turkish menu (board 32, Menu)

- **Route**: `/(tabs)/menu`, fixture option `--menu`.
- **Data state**: the current week, Monday to Sunday, the day of the story day selected, the
  change counter showing three changes left. Not the "being prepared" (board 92) or "failed"
  (board 136) state.

### 5. chat: the dietitian that knows you (boards 25 and 137, Diyetisyen and DiyetisyenKayit)

- **Route**: `/(tabs)/dietitian`.
- **Chosen in f83: board 137's proposal card** instead of the plain answer of board 25. The user writes "Az önce bir
  elma yedim." ("I just ate an apple.", "Ich habe gerade einen Apfel gegessen."), the stub case `plain` calls
  `search_foods` and `propose_meal`, and the chat shows the day's line ("3 öğün kaydedildi · 1.280 kcal"), the sentence,
  the card "Ara öğününe ekleyeyim mi? / Elma 94 kcal / Düzelt / Kaydet" and, after it, the dietitian's own pre-meal
  message with the budget and "Tabağı çek". That shows what the plain answer cannot: the dietitian acts on your data,
  and speaks first. The board's water sentence is left out on purpose: with it the day's line scrolls under the header.
- **Data state**: the chat is emptied (and the open proposal deleted) before the sentence is sent, so each run starts
  clean. The card is not saved: the picture is taken before "Kaydet".

### 6. progress: the weight line against the plan (board 34, Ilerleme)

- **Route**: `/(tabs)/progress`, fixture option `--history` (28 days of logs and weigh-ins) and
  `--review`.
- **Data state**: the weight line from 92.0 kg towards 80.0 kg, the weekly pace row, the streak.

### (spare, dropped from the eight on 29 December 2026) widget: calories left on the home screen and the lock screen (boards 66, Widget)

- **iPhone**: a real home-screen picture of the simulator with the medium widget "kcal kaldı /
  Bütçe / Tabağı çek" added and the story day's data (the f63 and f67 shots in `build-state/` show
  how, `targets/widget/`). Add the lock-screen widgets (eaten, left, both) in a second picture
  only if one picture can hold both; otherwise the home screen only.
- **Android**: the emulator's home screen with the 4 x 2 widget (`DilimWidget.android.tsx`).
- **Data state**: some meals logged, "kcal kaldı" showing a believable number (not 0, not the full
  2,050).
- **Fallback**: `/profile/widgets` (board 66) if a widget cannot be placed. **The iPhone pictures use this
  fallback** (f69 and f83: a widget cannot be placed from the command line on a simulator); only the Android pictures
  show the real home screen.

### 7. guarantee: the result guarantee (board 109, Garanti)

- **Route**: `/guarantee` (the page the paywall links to), Deniz's user. The screen shows the
  30 days, the 24 logged days and the weekly weigh-in conditions.
- **Not**: the claim states (boards 112 to 115). Do not show a refund amount.
- The sub-line must stay as the lawyer approves the guarantee wording (open): if the lawyer
  changes the wording, change this picture's sub-line, not the screen.

### 8. groups: do it together (board 68, GrupDetay)

- **Route**: `/groups/<id>` of the fixture group "Haftada yarım kilo" (`--groups`), reached from
  `/groups`; the feed with Elif's post (12 likes, 3 comments).
- **Data state** (f83): the group's name and the two posts are what its members wrote, so the capture puts them in the
  language of the run (`localise_group` in `capture.py`: "Half a kilo a week", "Ein halbes Kilo pro Woche" and the
  posts translated), and it restores the Turkish ones for `tr`. Member weights are hidden by default (`hide_weight_in_groups` is true): leave it,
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
| 3 | list | **Listen sıkıcı olmasın** / Aynı gruptan, ±%10 enerjide alternatifler; planı diyetisyenin belirler. | **Your dietitian's list, varied** / Swaps of the same group and energy; your dietitian's plan stays. | **Dein Plan, mit Abwechslung** / Gleichwertige Alternativen; der Plan deiner Beratung bleibt. |
| 4 | menu | **Haftalık Türk mutfağı menüsü** / Kalori hedefine göre, haftada 3 kez değiştirilebilir. | **Your week of Turkish meals** / Fits your calorie target; change it 3 times a week. | **Dein Wochenmenü, türkisch** / Passt zu deinem Kalorienziel, 3 Änderungen pro Woche. |
| 5 | chat | **Seni tanıyan diyetisyen** / Senin verinle cevap verir, her şeyi hatırlar. | **A dietitian who knows you** / Answers from your own data and remembers it all. | **Ein Berater, der dich kennt** / Antwortet mit deinen Daten und merkt sich alles. |
| 6 | progress | **Her hafta planın güncellenir** / Tartıl; aynı hızda devam et, hızlan ya da yavaşla. | **Your plan adapts every week** / Weigh in; keep the pace, speed up or slow down. | **Dein Plan passt sich an** / Wiegen; Tempo halten, schneller oder langsamer. |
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

## Making the pictures again (packages f69 and f83)

Raw captures: `python3 store/screenshots/capture.py ios|android tr|en|de [shot ...]` (Metro on 8081, the app open on the
device, signed in as the reference user; `capture.py PLATFORM plan tr en de` last, it signs the device out). Environment
for the iPhone: `DILIM_SIM` (the Metro device name), `IOS_UDID`, `IOS_NAME`, `SHOTSET` (`ios` or `ios-6.9`, the folder under
`raw/`). Framed pictures, the feature graphic and the Play icon, with a size check: `python3 store/screenshots/make.py`
(Python, Pillow, Chrome). Output: `store/screenshots/{ios,ios-6.9,android}/<lang>/NN-name.png`, `store/screenshots/play/`;
raw captures in `store/screenshots/raw/` (about 19 MB).

Set of 23 December 2026 (f83): 8 pictures x 3 languages x 3 sets = **72**, plus the Play icon and the Turkish feature
graphic (74 files, all sizes checked). iPhone 6.3": 1206 x 2622; iPhone 6.9": 1320 x 2868; Android: 1080 x 2400.

### Setup that worked

1. Local stack and the served functions with `AI_STUB=1` (the architect's, running). Fixture user (the same address on
   both platforms; every run of the fixture invalidates the user's sessions):
   `deno run -A --quiet --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=f83-i@example.com --history --review --menu --groups`.
   Restore the group's Turkish name with `capture.localise_group('tr')` before the fixture runs again (it looks the group
   up by its Turkish name).
2. Sign in without a mail: an OTP from `POST /auth/v1/admin/generate_link` (service-role key from `supabase status -o env`,
   body `{"type":"magiclink","email":...}`, field `email_otp`), then `DILIM_SIM=... python3 scripts/shot.py --signin EMAIL OTP`.
3. The development clock: open `/(tabs)?now=2026-12-28T19:34`. **`/?now=...` does not set it** (Today then shows the real
   date and the plate advice picks the slot by the real clock); the capture uses `/(tabs)?now=`.
4. iPhone status bar: `xcrun simctl status_bar UDID override --time 9:41 --batteryState charged --batteryLevel 100 --cellularMode active --cellularBars 4 --wifiBars 3`.
   Android: demo mode, **one broadcast at a time** with a second between them (`enter`, `clock -e hhmm 0941`,
   `battery -e level 100 -e plugged false`, `network -e wifi show -e level 4 -e fully true`, `network -e mobile hide`,
   `notifications -e visible false`); the emulator's own "3G" label cannot be removed otherwise.
5. Machine load: with two simulators, a native build and the emulator running at once the emulator's System UI stopped
   responding and every picture had the "System UI isn't responding" dialog. Stop what is not needed, cold-boot the
   emulator (`-no-snapshot`) and look at every picture. `snap()` in `capture.py` retakes a picture while Metro's blue
   "Refreshing..." bar is on its top left corner.
6. 6.9": `xcrun simctl create "Dilim store 6.9" com.apple.CoreSimulator.SimDeviceType.iPhone-17-Pro-Max com.apple.CoreSimulator.SimRuntime.iOS-26-5`,
   boot it, `cd mobile && npx expo run:ios --device "Dilim store 6.9" --no-bundler` (about 10 minutes the first time),
   then launch the app and sign in as above.

### The stub speaks the user's language (f83)

`supabase/functions/_shared/stub.ts` reads `now.language` from the request's `<user_context>` (`languageOf`) and answers in
it: the reference plate's names, portions, explanation and question (`PLATE_TEXTS`, English and German), and the chat's
answers (`SAY`: plain, tool, and board 137's sentences in English and German: "I drank 2 glasses of water", "I just ate an
apple", "How is my plan", and the German ones). Turkish is unchanged. Written by hand, no model; one English step in
`supabase/tests/functions/chat.test.ts` checks it. Because of it the English and German plate and chat pictures show
no Turkish text, and the `_stub-turkish-text` suffix is gone from the file names.

### What the capture changes in the local data, per language (the pictures show the app, not Turkish fixtures)

- The group's name and its two posts (`localise_group`).
- The five titles of the story day's menu (`localise_menu`; the model writes them in the user's language, the fixture's are
  Turkish). Lunch and dinner titles are kept short so that no row is cut with "...".

### Not store-ready (23 December 2026)

- **The iPhone widget picture is the in-app widget screen (board 66), not a real home screen.** Only Android shows a widget on
  a home screen. The Android home screen shows the emulator's real date ("Wed, Dec 23") and a light wallpaper that makes the
  white clock and date hard to read; a dark wallpaper and the story day's date would be better.
- **Picture 2's sub-line** ("hızlı, dengeli ya da yavaş" and its English and German) promises three paces; the plan screen
  now shows one named plan. Change the sub-line or the picture (owner's copy).
- The chat header says "Diyetisyen" in every language (the persona's title is a configuration value, D5) and the menu card's
  title is "Remaining days" / "Restliche Tage" (app copy) while the change button is "Change": read both once as a reader would.
- The plate is the drawn development photo and the plate, chat and menu texts are the stub's canned ones: a real
  photograph and a real model's answers would sell better (open decisions 1 and 10).
- The feature graphic exists in Turkish only; the listing texts and the Play pictures for other languages are the owner's to
  approve. No tablet, Wear or iPad pictures (not supported).
- Nothing here is approved by the owner; no picture has been uploaded anywhere.
