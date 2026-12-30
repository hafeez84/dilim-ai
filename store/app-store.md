# App Store Connect: every field, ready to paste

Written 22 December 2026 (package f68, task T165) from the code as it is on `main`, not from the
18 December draft. Fields appear in the order of App Store Connect's pages. Character counts are
computed by script, `(used/limit)`. Apple's own rules were read on 22 December 2026 where a link
is given; where no link is given, the rule is from memory and marked "(memory)".

Companion files: `google-play.md` (Play Console), `screenshots.md` (the pictures and the
captions), `listing.md` (the index and what must not be claimed), `guarantee.md` (refunds).

## Waiting for the owner

Nothing in this file can be submitted until these exist. Each says where it is used.

| What | Where it is needed |
|---|---|
| Apple Developer Program membership as an individual (99 USD a year), with the Account Holder's legal name | whole account; the name is shown as the seller: "Seller" on the product page, copyright line |
| **Publisher's legal name** [YAYINCI ADI] | copyright, Terms, privacy policy, trader status |
| **Address and telephone** of the publisher | EU trader status (see below): shown publicly on the product page in EU storefronts if the app is sold there |
| **Support e-mail and support URL** [DESTEK E-POSTASI], [DESTEK URL] | Support URL, App Review contact, in-app support (`config.supportEmail` is still null) |
| **Privacy policy URL** [GİZLİLİK POLİTİKASI URL]: the text is written (`legal/{tr,en,de}/privacy-notice.md`, D156); it needs a public URL and the controller's name and address | App Information, App Privacy, description footer, Health permission link |
| **Terms of Use URL** [KULLANIM KOŞULLARI URL]: the text is written (`legal/*/terms.md` and `subscription-terms.md`); it needs a public URL. Apple's standard EULA is not enough alone: the Turkish pre-contract information and the withdrawal exception must be in our own terms (`legal/research.md` 3.1, 3.2) | description footer (Apple wants a functional link to the Terms), subscription metadata |
| **Marketing URL** [PAZARLAMA URL] (optional) | Version page |
| **Trial length** (the code and this file use 7 days, provisional, D4) and the final **invite reward** | subscription offer, description, paywall |
| ~~Lawyer's answers~~ answered by the harness (D156, `legal/research.md`): "diyetisyen" must not name the app or the AI (law 1219, Ek Madde 13: taking the title is a crime), so the name is `Dilim AI: Beslenme Koçu` (D159, applied); the guarantee wording is lawful with its conditions beside it (no number of kilos in ads); transfer abroad needs the KVKK standard contract with each provider, notified in 5 working days (**owner**); no VERBİS registration while under 10 employees (2025/1572, 2025/2393); tax: GVK mükerrer 20/B certificate and a dedicated Turkish bank account before the first payout (**owner**) | name, description, review notes, privacy answers |
| **Registered dietitian's sign-off** of the safety parameters | review notes ("the rules were checked by a dietitian" must not be written until true) |
| **Banking and tax forms** (Paid Applications Agreement, bank account, Turkish tax details; D-U-N-S is not needed for a person) | In-App Purchases cannot go on sale without the Paid Applications Agreement |
| **RevenueCat project** and its App Store Connect API key (in-app purchase key), plus the webhook URL set to the `store-webhook` function | purchases and the guarantee |
| **A way for the reviewer to sign in** (see "App Review information": decision needed) | App Review |
| **Real model key and approval of evaluation cost** (open decision 1), a real e-mail sender for the support and export mails | review: the reviewer must get real answers, not stub text |
| **Which storefronts** at launch (Turkey first, German and English markets: open decision 9) and prices outside Turkey | Pricing and Availability |
| **Switching Sign in with Apple on** in the code and **a code change for token revocation** (both below) | submission cannot pass without them |

Code findings the architect must take (not done here: this package writes only in `store/`):

1. `mobile/src/lib/config.ts` has `authProviders.apple: false` and `google: true`. The app signs in
   with Google only. **Guideline 4.8 (read, below) requires an equivalent option that limits data
   to name and e-mail, can hide the e-mail and does not track, when a third-party login is the
   primary login**: Sign in with Apple is that option. The flag must be on, and the capability
   enabled on the App ID, before submission. The e-mail code path is development-only
   (`email: __DEV__`).
2. Apple (memory, in force since June 2022): an app with Sign in with Apple must revoke the Apple
   token through Apple's REST API when the account is deleted. `supabase/functions/account`
   deletes the account and files but I found no token revocation. To be added with the Apple flag.
3. `mobile/app.config.ts` does not set `ITSAppUsesNonExemptEncryption` (an `ios.config.usesNonExemptEncryption: false`
   in Expo). Without it, App Store Connect asks the export-compliance question at every build.
4. The production backend must run with `DEV_PURCHASES` unset and `AI_STUB` unset: reviewers
   would otherwise see development purchases and canned answers.

## Page 1: App Information

| Field | Value |
|---|---|
| Platform | iOS |
| Name (30), Turkish, the main listing | `Dilim AI: Beslenme Koçu` (23/30) (D159: never "diyetisyen") |
| Name (30), English (U.S.) | `Dilim AI: AI Nutrition Coach` (28/30) |
| Name (30), German | `Dilim AI: KI-Ernährungscoach` (28/30) |
| Subtitle (30), Turkish | `Tabağını çek, porsiyonu öğren` (29/30) |
| Subtitle (30), English | `Snap your plate, get portions` (29/30) |
| Subtitle (30), German | `Teller fotografieren, fertig` (28/30) |
| Primary language | Turkish |
| Other localisations | English (U.S.), German |
| Bundle ID | `com.dilimai.app` (from `config.bundleId`; register it with the capabilities below) |
| SKU | `dilim-ai-ios` (any unique string; not shown) |
| User access | Full access |
| Privacy Policy URL | [GİZLİLİK POLİTİKASI URL] (the same for every language, or one URL per language) |
| Primary category | Health & Fitness |
| Secondary category | Food & Drink |
| Content rights | "Does your app contain, show, or access third-party content?" **Yes.** The app shows product data from Open Food Facts (ODbL licence, credited on board 46's line) and group posts written by users; the nutrition values of the 305 dishes are computed by us from USDA data (public domain). Confirm "I have the necessary rights" only after the owner has read the ODbL attribution terms (open). |
| Age rating | see the questionnaire below |
| Apple silicon Macs and Apple Vision Pro | untick "Make this app available" on Mac and Vision unless the owner tests them (memory: iPhone-only apps are available there by default) |

D159: no field calls the app or the AI "diyetisyen" (a protected title, law 1219); the AI is the
"yapay zekâ beslenme koçu" ("AI nutrition coach", "KI-Ernährungscoach"). "Diyetisyen" stays only for
a real person: the user's own dietitian (the list feature, D151's second line).
Name and subtitle words are indexed by Apple, so the keywords below do not repeat them.

### Capabilities to enable on the App ID

HealthKit (read only; no clinical health records, no background delivery), Push Notifications,
Sign in with Apple, App Groups (`group.com.dilimai.app`, for the widgets), In-App Purchase.

## Page 2: Pricing and Availability

| Field | Value |
|---|---|
| Price | Free (the subscriptions are in-app purchases) |
| Availability | Turkey for the first release [owner: open decision 9]; Turkish, English and German are app languages, so Germany, Austria and Switzerland can be added when the owner decides to sell there |
| Pre-orders | No |
| Tax category | Apple's default "App Store software" |

## Page 3: App Privacy ("nutrition labels")

Source for every row: `supabase/migrations/` (tables), `supabase/functions/account` (the export
and delete functions), `mobile/app.config.ts`, `mobile/src/lib/config.ts` and the functions that
call outside services. **Tracking: none.** No advertising SDK and no advertising id (D157: IDFA
not collected, so no tracking prompt; Firebase ad storage and personalisation denied). Third-party
SDKs that talk to a server: RevenueCat's `react-native-purchases`, Google Sign-In, Expo push, the
two health modules and, since D157 (package f108), **Firebase Crashlytics and Google Analytics for
Firebase** (`mobile/src/lib/telemetry.ts`). Data used for tracking: no data type. Privacy policy
URL: [GİZLİLİK POLİTİKASI URL].

"Data not collected" is **not** selected. For each type below: "Used to track you" = **No**,
"Linked to the user" = **Yes**.

| Apple data type | Collected | What it is | Purpose (Apple's list) | Who gets it |
|---|---|---|---|---|
| Contact Info > Email Address | Yes | from Google sign-in (and Apple's relay address once Sign in with Apple is on); stored in the auth user | App Functionality | Supabase (hosting) |
| Contact Info > Name | Yes (optional) | `profiles.display_name`, 1 to 40 characters, may be left empty; shown to group members | App Functionality | Supabase |
| Health & Fitness > Health | Yes | `profiles`: sex, birth date, height, weight (`weigh_ins`), health conditions (diabetes, hypertension, heart or kidney, thyroid, pregnancy or breastfeeding, eating-disorder history), goal; also HealthKit weight if the user allows it | App Functionality (the plan, the advice, the weekly review) | Supabase; the AI model provider receives the plan figures and the relevant part of the profile with each advice or chat request (see "Third parties") |
| Health & Fitness > Fitness | Yes | meals' effect on targets, water, exercise logs (`exercise_logs`), and daily steps and exercise minutes from HealthKit when allowed (`activity_days`) | App Functionality | Supabase |
| Sensitive Info | Yes | pregnancy or breastfeeding and the Ramadan-mode switch are health and belief-related answers (`profiles.health_conditions`, `ramadan_mode`). Apple's list names pregnancy and religious belief; declare it to be safe | App Functionality | Supabase |
| User Content > Photos or Videos | Yes | plate and label photos taken in the app; sent to the model for analysis; stored (bucket `plates`) only when the user leaves "Tabak fotoğraflarını sakla" on (`keep_photos`, default off) | App Functionality | the AI model provider; Supabase if kept |
| User Content > Other User Content | Yes | chat messages with the AI coach, the coach's notes about the user, group posts and comments, text typed or dictated for food entry | App Functionality | the AI model provider (chat and text entry); Supabase; other group members see posts and comments |
| User Content > Customer Support | Yes | `support_messages`, sent from Profil > Yardım ve destek | App Functionality | Supabase; support mailbox |
| Purchases > Purchase History | Yes | the subscription state, product, first payment amount (for the guarantee) (`subscriptions`), through RevenueCat | App Functionality | RevenueCat, Apple |
| Location > Coarse Location | Yes (conservative; see note) | the phone reads one low-accuracy fix while the app is in use, matches it on the phone to a province, and only the province is stored (`profiles.city`); the city can also be chosen from a list | App Functionality (weather theme, water suggestion) | Supabase; the weather provider gets the province's coordinates from the server, not the user's |
| Identifiers > User ID | Yes | the account id, also RevenueCat's app user id | App Functionality | Supabase, RevenueCat |
| Identifiers > Device ID | Yes | the Expo push token (`profiles.expo_push_token`) when notifications are allowed | App Functionality (reminders) | Expo's push service, Apple's push service |
| Usage Data > Product Interaction | Yes | `ai_calls`: which AI route was called, token counts, time, success, used for the daily limits and cost control, not for analytics | App Functionality | Supabase |
| Health & Fitness > Fitness (move reminder, D146) | Yes, no new type | the last two hours of steps are read on the phone when the app starts or comes to the front, compared with a threshold there, and used only to schedule a local notification. They are not sent, not stored and not logged (`mobile/src/lib/notifications.ts` `recentSteps`, `movePlan.ts`). Only with health data connected; the daily step totals stored in `activity_days` are the row above, unchanged | App Functionality (reminders) | nobody; stays on the phone |
| Health & Fitness > Health and User Content > Other User Content (the dietitian's list, D143, D152) | Yes | the read list as text: meal slots and times, options with frequencies, items, the foods matched to them and their calories (counted in code), the dietitian's rules written on the list (water, sleep, tea); `dietitian_lists` (migration 0024), and the swaps chosen for a day, `list_swaps`. **The photo is not kept**: it is sent once for reading and dropped (`supabase/functions/list-read/handler.ts`; the photo is held on the phone only until the account is made, D154). Every list ever read stays as a row (status read, confirmed or replaced) until the user deletes the account; no retention limit is coded. Both tables are in the export and the deletion (D154) | App Functionality | the AI model provider (the photo, and the list text when a line is re-read); Supabase |
| Other Data Types (onboarding answers, D142) | Yes | where the user heard of the app, whether another calorie app was used, whether a dietitian or trainer is used, and what the user wants to achieve: `profiles.onboarding_answers` (migration 0022). Kept for the owner's own statistics; no prompt reads them; written by the server only. Not used to track | Analytics | Supabase |
| Audio Data | **No** | voice logging uses the phone's own recogniser (`requiresOnDeviceRecognition: true`, `mobile/app/food/voice.tsx`); only the recognised text leaves the phone | | |
| Diagnostics > Crash Data (D157) | Yes | Crashlytics crash reports: stack trace, device model, OS, app version and Firebase's random installation id; no health data (D157 (1)). On by default; the user can switch it off (legal basis: legitimate interest, `legal/research.md` 2.6) | App Functionality | Google (Firebase) |
| Usage Data > Product Interaction (D157) | Yes, **only when the user switches "Kullanım istatistikleri" on** (off by default: KVKK needs explicit consent for analytics, `legal/research.md` 2.6) | screen names and an allow-list of actions (`telemetryEvents.ts`), never values; Firebase's random app-instance id, never the account id or e-mail. Answer "Linked to the user": **No** (no user id is set) | Analytics | Google (Firebase) |
| Identifiers > Device ID (D157) | Yes | Firebase's random app-instance and installation ids, used for crash grouping and, when on, analytics; not the advertising id. "Linked to the user": **No** | App Functionality, Analytics | Google (Firebase) |
| Diagnostics > Performance Data, Advertising Data, Browsing History, Search History, Financial Info (payment card), Contacts, Other Data Types | **No** | none of these is collected; payment is made inside Apple's sheet | | |

Notes on judgement calls: the Location row is declared because a province derived from a
location is still approximate location; the launch checklist's line "approximate location used
once on the phone and not collected" must be changed to match (that file is not mine to edit).
Health data rows follow Guideline 5.1.3 (read below): health data is not used for advertising or
sold, and HealthKit data is only used for the plan.

The five questions once left for the lawyer, answered by the harness (D156, 30 December 2026; sources in `legal/research.md`): (1) the list photo and its text are health data about the user (KVKK art. 6(1)) and are named in the health consent (`legal/tr/health-consent.md`), so no consent of their own is needed; (2) the onboarding answers are ordinary data, named in the privacy notice with their purpose (statistics) and legitimate interest; no consent of their own, and each question stays skippable; (3) retention: the notice states "until the account is deleted"; a 12-month limit for replaced lists is recommended to the architect (code); (4) transfer abroad of every photo, like all data, needs the KVKK standard contract with the model provider and the 5-working-day notification (owner; consent is not a valid basis for regular transfers, art. 9(6)); (5) the "Health" label stays (conservative). The step-count row needs no new answer.

Analytics and crash reports (D157): the Usage Data row is declared although collection is off by default, because Apple asks what the app *can* collect; the privacy notice names both (`legal/*/privacy-notice.md` sections 2 to 4).

### Third parties that receive data (for the privacy policy and the "who" column)

| Party | What it receives | Why | Source in the code |
|---|---|---|---|
| Supabase (hosted database, files, Edge Functions; no region in Turkey) | everything stored above | hosting | `supabase/` |
| AI model provider: Anthropic, or OpenRouter routing to a model; the test project uses a free model through OpenRouter (D119); the paid production tier is meant to use OpenRouter with zero-data-retention routing or Anthropic directly | plate, label and dietitian-list photos, chat and food text, the plan figures and the profile facts the prompt carries | the advice, the chat, the weekly menu, the review | `supabase/functions/_shared/claude.ts`, `models.ts` (not yet decided which: open decision 3) |
| RevenueCat | app user id, receipt data | subscriptions | `react-native-purchases`, `store-webhook` |
| Apple and Google | sign-in tokens (Google Sign-In is on; Apple when switched on), purchases, push | account, payment | `config.authProviders` |
| Expo push service, Apple Push (and Firebase Cloud Messaging on Android) | the push token and the reminder text | reminders | `supabase/functions/_shared/push.ts` (`exp.host`) |
| Open Food Facts | a barcode number only, from the server | product lookup | `supabase/functions/barcode/handler.ts` |
| MET Norway (api.met.no) | coordinates of a province, from the server | weather line | `supabase/functions/weather-refresh/handler.ts` |
| Google Firebase (Crashlytics, Analytics; D157) | crash reports; screen and action events when the user turns analytics on; random ids; no health data | keeping the app working; usage statistics with consent | `mobile/src/lib/telemetry.ts` |
| E-mail sender (not chosen) | the user's address and the export link | the data export mail, support | open |

Transfer abroad: every party above except Open Food Facts and MET Norway (which get no personal data) needs the KVKK standard contract (module 2, controller to processor), signed in Turkish and notified to the Authority within 5 working days (KVKK art. 9(4)(c), 9(5); `legal/research.md` 2.2). None is signed yet (owner).

## Page 4: In-App Purchases and Subscriptions

Create the subscription group first, then the two products. The app does not hard-code the ids:
`mobile/src/lib/purchases.ts` reads the **current offering** of RevenueCat and takes its `annual`
and `monthly` packages, so in RevenueCat create one current offering with the yearly product as
`annual` and the monthly as `monthly`. The ids below are the ones the tests use
(`subscriptions.product`).

**Subscription group**

| Field | Value |
|---|---|
| Reference name | `Dilim AI Abonelik` |
| Group display name, Turkish / English / German | `Dilim AI` / `Dilim AI` / `Dilim AI` |
| App name shown | the app's name |

**Product 1: yearly (put it first; service level 1)**

| Field | Value |
|---|---|
| Reference name | `Dilim AI Yıllık` |
| Product ID | `dilim_yearly` |
| Duration | 1 year |
| Price | 849.99 TRY for Turkey as base storefront. If Apple's price points do not offer exactly 849.99, take the nearest and tell the owner: the app's fallback price (`config.fallbackPrices`) and all texts say 849,99 (check in the console) |
| Introductory offer | Free trial, **7 days** [owner: trial length, D4], eligibility "New subscribers", all territories where sold; the paywall (board 20) states "{N} gün ücretsiz dene" from `config.trialDays` |
| Display name (30), Turkish | `Dilim AI Yıllık` (15/30) |
| Display name (30), English | `Dilim AI Yearly` (15/30) |
| Display name (30), German | `Dilim AI Jährlich` (17/30) |
| Description (45), Turkish | `Tüm özellikler, yılda bir ödeme` (31/45) |
| Description (45), English | `All features, billed once a year` (32/45) |
| Description (45), German | `Alle Funktionen, einmal pro Jahr` (32/45) |

**Product 2: monthly (service level 2)**

| Field | Value |
|---|---|
| Reference name | `Dilim AI Aylık` |
| Product ID | `dilim_monthly` |
| Duration | 1 month |
| Price | 149.99 TRY (Turkey) |
| Introductory offer | Free trial, 7 days, new subscribers (same as the yearly) |
| Display name (30), Turkish | `Dilim AI Aylık` (14/30) |
| Display name (30), English | `Dilim AI Monthly` (16/30) |
| Display name (30), German | `Dilim AI Monatlich` (18/30) |
| Description (45), Turkish | `Tüm özellikler, her ay ödeme` (28/45) |
| Description (45), English | `All features, billed every month` (32/45) |
| Description (45), German | `Alle Funktionen, jeden Monat` (28/45) |

Both: review screenshot = a picture of the paywall (board 20, route `/paywall`) at 1206 x 2622;
review notes = "Shown on the paywall after the user's first free plate advice; restore is on the
same screen." A promotional offer or offer codes: none now.
Free-trial note: Apple's rule 3.1.2(a) (read below) says a subscription must last at least seven
days; the monthly and yearly satisfy it.
The in-app disclosure Apple requires (title, length, price, first charge date, renewal, restore,
terms and privacy links) is on the paywall and the subscription screen (boards 20, 62): the
paywall shows "Bugün ödeme yok", the first charge date and its amount, and "Satın alımı geri
yükle". **The paywall does not yet link to the Terms of Use and the privacy policy** (memory:
Apple wants both functional links in the app and in the metadata): add them to the architect's
list once the URLs exist.

## Page 5: the version page ("Prepare for Submission", version 1.0.0)

**Screenshots**: see `screenshots.md`: 8 per language at 1320 x 2868 (the 6.9-inch set in
`screenshots/ios-6.9/`, which Apple scales down and which makes a 6.5-inch set unnecessary) and 8
at 1206 x 2622 (`screenshots/ios/`), PNG or JPEG without alpha; Apple takes 1 to 10 per size
(source: Apple's screenshot specifications page,
https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/,
read 23 December 2026 through a summarising reader: check the numbers on the page before upload). Captions (baked into the pictures; the headline at most 30 characters):

| # | Screen | Turkish headline / sub-line | English | German |
|---|---|---|---|---|
| 1 | plate | **Hepsini ye, yarısını ye, bırak** / Tabağını çek; her yemek için net öneri. | **Eat all, half, or leave it** / Photograph your plate, get a clear call per item. | **Alles, halb oder liegen lassen** / Teller fotografieren, für jedes Gericht ein klarer Rat. |
| 2 | plan | **Sana özel plan** / Kilona ve hedefine göre; hızlı, dengeli ya da yavaş. | **A plan made for you** / From your weight and goal: fast, balanced or slow. | **Ein Plan nur für dich** / Aus Gewicht und Ziel: schnell, ausgewogen oder langsam. |
| 3 | list | **Listen sıkıcı olmasın** / Aynı gruptan, ±%10 enerjide alternatifler; planı diyetisyenin belirler. | **Your dietitian's list, varied** / Swaps of the same group and energy; your dietitian's plan stays. | **Dein Plan, mit Abwechslung** / Gleichwertige Alternativen; der Plan deiner Beratung bleibt. |
| 4 | menu | **Haftalık Türk mutfağı menüsü** / Kalori hedefine göre, haftada 3 kez değiştirilebilir. | **Your week of Turkish meals** / Fits your calorie target; change it 3 times a week. | **Dein Wochenmenü, türkisch** / Passt zu deinem Kalorienziel, 3 Änderungen pro Woche. |
| 5 | chat | **Seni tanıyan beslenme koçu** / Senin verinle cevap verir, her şeyi hatırlar. | **A coach who knows you** / Answers from your own data and remembers it all. | **Ein Coach, der dich kennt** / Antwortet mit deinen Daten und merkt sich alles. |
| 6 | progress | **Her hafta planın güncellenir** / Tartıl; aynı hızda devam et, hızlan ya da yavaşla. | **Your plan adapts every week** / Weigh in; keep the pace, speed up or slow down. | **Dein Plan passt sich an** / Wiegen; Tempo halten, schneller oder langsamer. |
| 7 | guarantee | **30 gün sonuç garantisi** / Planı uygula; yeterli sonuç yoksa ilk ödeme iade. | **30-day result guarantee** / Follow the plan; too little result, first payment back. | **30 Tage Ergebnisgarantie** / Plan befolgt, zu wenig Ergebnis: erste Zahlung zurück. |
| 8 | groups | **Arkadaşlarınla birlikte** / Özel grup kur, davet bağlantısıyla çağır. | **Do it together** / Start a private group, invite friends with a link. | **Gemeinsam statt allein** / Private Gruppe gründen, Freunde per Link einladen. |

**Promotional text** (170; can be changed without a new version)

- Turkish: `Cebindeki beslenme koçu: bir diyetisyen randevusundan daha az fiyata, sana özel plan. Diyetisyenin varsa listeni takip eder; onun yerine geçmez, onunla çalışır.` (160/170)
- English: `A nutrition coach in your pocket: a plan made for you for less than one dietitian visit. Got a dietitian? It follows their list and works with them, never instead.` (163/170)
- German: `Dein Ernährungscoach in der Tasche: ein Plan für dich, günstiger als ein Beratungstermin. Schon in Beratung? Dilim AI folgt deinem Plan und arbeitet mit ihr.` (157/170)

**Description** (4000)

Turkish:

```
Dilim AI, cebindeki yapay zekâ beslenme koçu: bir diyetisyen randevusundan daha az fiyata, sana özel plan. Tabağına bakıp "hepsini ye, yarısını ye, bırak" der.

Yemeden önce tabağının fotoğrafını çek. Dilim AI tabakta ne olduğunu tanır, bugün ne yediğini ve hedefini bilir, o öğüne ne kadar yer kaldığını hesaplar ve her yemek için net bir öneri verir. Kalori saymak sana kalmaz.

Zaten bir diyetisyenin mi var? Dilim AI onun yerine geçmez, onunla birlikte çalışır: diyetisyeninin listesine göre öğünlerini ve kalorini takip eder, liste sıkıcı gelince aynı gruptan, yaklaşık aynı enerjide başka yiyecekler önerir ve iki görüşme arasında seni yolda tutar.

NELER YAPAR
• Sana özel plan: yaşına, boyuna, kilona, hedefine ve temposuna göre günlük kalori ve makro hedefi. Üç tempo: en hızlı güvenli, dengeli, yavaş. Hedefin sabit kurallarla ve güvenlik sınırlarıyla hesaplanır.
• Tabak önerisi: her öğünde, o öğünün bütçesine göre porsiyon önerisi.
• Diyetisyeninin listesi: listenin fotoğrafını çek, uygulama okusun, sen kontrol et. Her öğünde listendeki seçenekleri görürsün; canın başka bir şey istediğinde aynı gruptan, enerjisi ±%10 içinde alternatifler gelir (ızgara tavuk yerine ızgara hindi gibi). Listenin saatleri, günleri ve kuralları değişmez.
• Haftalık menü: Türk mutfağından, kalori hedefine göre. Beğenmediğin menüyü haftada üç kez değiştirebilirsin; istemediğin yemeği bir daha önermez.
• Haftalık tartı: tartıldıkça planın güncellenir; aynı hızda devam, hızlan ya da yavaşla.
• Seni tanıyan beslenme koçu: ne yediğini, neyi sevdiğini, nerede zorlandığını hatırlar; sorduğunda senin verinle cevap verir.
• Sesle kayıt: "Sen söyle, ben hesaplayayım." Ne yediğini söyle, hesabı Dilim AI yapsın.
• Başka kayıt yolları: barkod, etiket fotoğrafı, yemek arama, elle ekleme.
• Su, egzersiz ve günün sağlık puanı.
• Ana ekran ve kilit ekranı araçları: kalan kalorin ve sıradaki öğünün tek bakışta.
• Sağlık verisi (isteğe bağlı): izin verirsen adımların, egzersizlerin ve kilon yalnızca okunur, hiçbir şey yazılmaz. Hareket hatırlatması (isteğe bağlı): iki saat neredeyse hiç kıpırdamadıysan, günde en fazla iki kez nazikçe hatırlatır.
• Gruplar: arkadaşlarınla özel bir grup kur, davet bağlantısıyla çağır, birbirinizi destekleyin.
• Ramazan modu: gün iftar ve sahura göre planlanır.
• Mevsime ve havaya göre değişen ana ekran ve istersen yılbaşı, Ramazan ve mevsimlere özel uygulama simgeleri.

SONUÇ GARANTİSİ
Planı 30 gün uygula: 30 günün en az 24'ünde öğünlerini kaydet, her hafta tartıl. Planın öngördüğü değişimin yarısına ulaşamazsan ilk ödemenin tamamını geri veririz. Ayrıntılar uygulamada.

ÜCRETSİZ NE VAR
İlk tabak önerin ücretsiz. Yediklerini elle, aramayla ve barkodla kaydetmek her zaman ücretsiz. Tabak önerisi, haftalık menü ve beslenme koçu 7 gün ücretsiz denenir; sonra tek bir abonelikle açılır. İstediğin an iptal edersin.

ABONELİK
• Dilim AI Yıllık: 849,99 TL / yıl
• Dilim AI Aylık: 149,99 TL / ay
(Türkiye fiyatları. İlk 7 gün ücretsizdir; deneme bitmeden iptal edersen ücret alınmaz.) Abonelik, mevcut dönem bitmeden en az 24 saat önce iptal edilmedikçe otomatik yenilenir. Ödeme Apple Kimliği hesabından alınır. Aboneliği Ayarlar > Apple Kimliği > Abonelikler bölümünden yönetebilir ve iptal edebilirsin.
Kullanım Koşulları: [KULLANIM KOŞULLARI URL]
Gizlilik Politikası: [GİZLİLİK POLİTİKASI URL]

GİZLİLİK
Verilerin senindir: hepsini indirebilir, hesabını ve verilerini silebilirsin. Tabak fotoğrafların sen istemezsen saklanmaz. Konumun yalnızca şehrini seçmek için bir kez okunur.

Dilim AI tıbbi cihaz değildir; hastalık teşhis etmez, tedavi etmez, önlemez ve tıbbi tavsiye yerine geçmez. Bir sağlık sorunun varsa, hamileysen ya da ilaç kullanıyorsan önce hekimine danış.
```
(3708/4000 characters)

English:

```
Dilim AI is the AI nutrition coach in your pocket: a plan made for you, for less than one dietitian visit. It looks at your plate and says "eat all of it, eat half, leave it".

Photograph your plate before you eat. Dilim AI recognises what is on it, knows what you have eaten today and what your target is, works out how much room this meal has, and gives clear advice for each item. You do not count calories yourself.

Already have a dietitian? Dilim AI does not replace them, it works alongside: it tracks your meals and calories against your dietitian's list, suggests other foods of the same group and about the same energy when the list gets boring, and keeps you going between visits.

WHAT IT DOES
• A plan made for you: a daily calorie and macro target from your age, height, weight, goal and pace. Three paces: fastest safe, balanced, slow. Your target comes from fixed rules with safety limits.
• Plate advice at every meal, against that meal's budget.
• Your dietitian's list: photograph it, the app reads it, you check it. At every meal you see the options on your list; when you fancy something else you get alternatives from the same group within ±10 % of the energy (grilled turkey instead of grilled chicken, say). The list's times, days and rules do not change.
• A weekly menu from Turkish cuisine at your calorie target. Change it up to three times a week; a dish you do not want is not suggested again.
• A weekly weigh-in that updates the plan: keep the pace, speed up or slow down.
• A coach that knows you: it remembers what you eat, what you like and where you struggle, and answers from your own data.
• Voice logging: "You say it, I count it." Say what you ate and Dilim AI does the sums.
• Other ways to log: barcode, a photo of the nutrition label, food search, manual entry.
• Water, exercise and a health score for the day.
• Home-screen and lock-screen widgets: your calories left and your next meal at a glance.
• Health data (optional): if you allow it, your steps, workouts and weight are only read; nothing is written. Move reminder (optional): if you have hardly moved for two hours, a gentle nudge, at most twice a day.
• Groups: start a private group with friends, invite them with a link and support each other.
• Ramadan mode: the day is planned around iftar and sahur.
• A home screen that follows the season and the weather, and, if you like, app icons for New Year, Ramadan and the seasons.

RESULT GUARANTEE
Follow the plan for 30 days: log your meals on at least 24 of them and weigh in every week. If you reach less than half of the change the plan predicted, we refund your first payment in full. Details are in the app.

WHAT IS FREE
Your first plate advice is free. Logging by hand, by search and by barcode is always free. Plate advice, the weekly menu and the coach are free to try for 7 days and then need one subscription. Cancel whenever you like.

SUBSCRIPTION
• Dilim AI Yearly: 849.99 TRY / year
• Dilim AI Monthly: 149.99 TRY / month
(Prices in Türkiye; other storefronts show their own price. The first 7 days are free; if you cancel before the trial ends you are not charged.) The subscription renews automatically unless it is cancelled at least 24 hours before the end of the current period. Payment is charged to your Apple ID account. You can manage and cancel your subscription in Settings > Apple ID > Subscriptions.
Terms of Use: [TERMS OF USE URL]
Privacy Policy: [PRIVACY POLICY URL]

PRIVACY
Your data is yours: download all of it, or delete your account and data, from the app. Plate photos are not kept unless you choose so. Your location is read once to pick your city.

Dilim AI is not a medical device. It does not diagnose, treat, cure or prevent any condition and does not replace medical advice. If you have a health condition, are pregnant or take medication, talk to your doctor first.
```
(3866/4000 characters)

German:

```
Dilim AI ist dein KI-Ernährungscoach in der Tasche, günstiger als ein Beratungstermin. Er schaut auf deinen Teller und sagt: „alles essen, die Hälfte essen, liegen lassen“.

Fotografiere deinen Teller vor dem Essen. Dilim AI erkennt, was darauf liegt, weiß, was du heute gegessen hast und was dein Ziel ist, berechnet, wie viel Platz diese Mahlzeit hat, und gibt dir für jedes Gericht einen klaren Rat. Kalorien zählen musst du nicht.

Schon in Beratung? Dilim AI ersetzt sie nicht, sondern arbeitet mit: Die App verfolgt Mahlzeiten und Kalorien nach dem Plan deiner Beratung, schlägt bei Langeweile Gleichwertiges vor und begleitet dich zwischen den Terminen.

WAS ES KANN
• Ein Plan für dich: Tagesziel für Kalorien und Makros aus Alter, Größe, Gewicht, Ziel und Tempo. Drei Tempi: schnellstes sicheres, ausgewogen, langsam. Dein Ziel entsteht aus festen Regeln mit Sicherheitsgrenzen.
• Tellerempfehlung bei jeder Mahlzeit, passend zu deren Budget.
• Der Plan deiner Beratung: Foto machen, die App liest ihn, du prüfst ihn. Willst du etwas anderes, gibt es Alternativen derselben Gruppe mit ±10 % Energie (Pute statt Hähnchen). Zeiten, Tage und Regeln bleiben unverändert.
• Ein Wochenmenü aus der türkischen Küche für dein Kalorienziel. Dreimal pro Woche änderbar; ein Gericht, das du nicht magst, kommt nicht wieder.
• Wöchentliches Wiegen passt den Plan an: Tempo halten, schneller oder langsamer.
• Ein Coach, der dich kennt: Er merkt sich, was du isst, was du magst und wo es schwerfällt, und antwortet mit deinen eigenen Daten.
• Eintragen per Sprache: „Sen söyle, ben hesaplayayım“: Du sagst, Dilim AI rechnet.
• Weitere Wege zum Eintragen: Barcode, Foto des Etiketts, Suche, von Hand.
• Wasser, Bewegung und ein Gesundheitswert für den Tag.
• Widgets für Home- und Sperrbildschirm: verbleibende Kalorien und nächste Mahlzeit auf einen Blick.
• Gesundheitsdaten (optional): Wenn du es erlaubst, werden Schritte, Workouts und Gewicht nur gelesen; es wird nichts geschrieben. Bewegungserinnerung (optional): nach zwei Stunden Stillsitzen, höchstens zweimal täglich.
• Gruppen: Gründe mit Freunden eine private Gruppe, lade sie per Link ein und unterstützt euch gegenseitig.
• Ramadan-Modus: Der Tag richtet sich nach Iftar und Sahur.
• Ein Startbildschirm, der Jahreszeit und Wetter folgt, auf Wunsch mit saisonalen App-Symbolen.

ERGEBNISGARANTIE
Halte dich 30 Tage an den Plan: Trage an mindestens 24 Tagen deine Mahlzeiten ein und wiege dich jede Woche. Erreichst du weniger als die Hälfte der vom Plan vorhergesagten Veränderung, erstatten wir deine erste Zahlung vollständig. Einzelheiten in der App.

WAS KOSTENLOS IST
Deine erste Tellerempfehlung ist kostenlos. Eintragen von Hand, per Suche und per Barcode bleibt immer kostenlos. Tellerempfehlung, Wochenmenü und Coach kannst du 7 Tage kostenlos testen; danach brauchst du ein Abo. Jederzeit kündbar.

ABO
• Dilim AI Jährlich: 849,99 TRY / Jahr
• Dilim AI Monatlich: 149,99 TRY / Monat
(Preise in der Türkei; andere Länder zeigen ihren eigenen Preis. Die ersten 7 Tage sind kostenlos; kündigst du vor Ende der Testphase, wird nichts berechnet.) Das Abo verlängert sich automatisch, wenn du nicht mindestens 24 Stunden vor Ende des laufenden Zeitraums kündigst. Die Zahlung wird deinem Apple-ID-Konto belastet. Du kannst dein Abo unter Einstellungen > Apple-ID > Abonnements verwalten und kündigen.
Nutzungsbedingungen: [NUTZUNGSBEDINGUNGEN URL]
Datenschutzerklärung: [DATENSCHUTZERKLÄRUNG URL]

DATENSCHUTZ
Deine Daten gehören dir: Du kannst alles herunterladen oder Konto und Daten in der App löschen. Tellerfotos werden nur gespeichert, wenn du das möchtest. Dein Standort wird einmal gelesen, um deine Stadt zu wählen.

Dilim AI ist kein Medizinprodukt. Die App stellt keine Diagnose, behandelt, heilt oder verhindert keine Krankheit und ersetzt keine ärztliche Beratung. Bei einer Erkrankung, in der Schwangerschaft oder wenn du Medikamente nimmst, sprich zuerst mit deiner Ärztin oder deinem Arzt.
```
(3969/4000 characters)

The "ABONELİK / SUBSCRIPTION / ABO" block is Apple's required disclosure in the metadata. The
prices in it are Turkey's; if more storefronts are added, the owner decides whether to name
their prices or to keep the sentence "prices in Türkiye".

**Keywords** (100, comma-separated, no spaces after commas; words already in the name or
subtitle are not repeated)

- Turkish: `kalori,diyet,kilo verme,yemek,sağlıklı,beslenme,menü,ramazan,öğün,kalori sayar,barkod,su takibi` (95/100)
- English: `calorie,diet,weight loss,meal,nutrition,menu,turkish food,ramadan,food log,macro,barcode,water` (94/100)
- German: `kalorien,diät,abnehmen,portion,mahlzeit,ernährung,menü,türkische küche,ramadan,barcode,makros,wasser` (100/100)

**Support URL** (required): [DESTEK URL] (a page with the support e-mail [DESTEK E-POSTASI] and
how to ask for a refund and for the guarantee; the app's own support screen is board 107)

**Marketing URL** (optional): [PAZARLAMA URL]

**Version**: `1.0.0` (from `mobile/app.config.ts`; the build number is set by EAS)

**Copyright**: `2026 [YAYINCI ADI]`

**What's New** (4000), the first version

- Turkish: `İlk sürüm: tabağını çek, porsiyon önerisini al; sana özel plan, haftalık menü, seni tanıyan beslenme koçu ve diyetisyeninin listesini takip etme: sesle kayıt, aynı değerde alternatifler.` (183/4000)
- English: `First version: photograph your plate and get portion advice; a plan made for you, a weekly menu, a coach that knows you, and your own dietitian's list with voice logging and same-value swaps.` (195/4000)
- German: `Erste Version: Teller fotografieren und eine Portionsempfehlung bekommen; ein Plan für dich, ein Wochenmenü, ein Coach, der dich kennt, und der Plan deiner Beratung mit Spracheingabe und gleichwertigen Alternativen.` (217/4000)

**Version release**: "Manually release this version" (so the owner chooses the day once the review is
through). **Phased release for automatic updates**: on (from the first update on).

**Build**: the EAS production build (not available yet; the iOS build exists only as a development
and simulator build).

**Routing app coverage file, App Clip, Game Center, Messages, Apple Watch**: none.

## Page 6: App Review information

| Field | Value |
|---|---|
| Sign-in required | Yes |
| User name / password | **Decision needed.** The app signs in with Google (and Apple when switched on); there is no password and the e-mail code is development-only. A reviewer cannot sign in with Google unless the owner makes a Google test account without 2-step verification. Options: (a) Sign in with Apple is on and the reviewer uses their own Apple ID (Apple reviewers normally can) *plus* a Google test account [REVIEW GOOGLE ACCOUNT / PASSWORD]; (b) a review-only e-mail code sign-in enabled on the production backend for one fixed address (a code change). Whichever is chosen, create the account on the production backend with a running subscription (RevenueCat promotional entitlement) and a completed profile, and write it here. |
| Contact | first name, last name, phone, e-mail of the owner [YAYINCI ADI], [TELEFON], [DESTEK E-POSTASI] |
| Notes | the text below, in English |

Notes to paste (written for reviewers; replace the three bracketed items):

```
Dilim AI is a nutrition-coaching app for adults in Turkey. The user photographs a plate before a meal and the app suggests, per item, whether to eat all, half or leave it, against the calories left in the user's daily target.

How to sign in: [SIGN-IN INSTRUCTIONS: Sign in with Apple, or the Google test account below]. Account: [REVIEW ACCOUNT]. The account has a completed profile and an active subscription. Fresh accounts go through a 9-question set-up (about 2 minutes); the first plate advice is free, then the paid features need the subscription.

Purchases: two auto-renewing subscriptions (monthly dilim_monthly, yearly dilim_yearly) in one group, each with a 7-day free trial for new subscribers. They are handled with RevenueCat on top of StoreKit; the paywall (Profile > Subscription, or after the first plate advice) shows each price, period, the date of the first charge, a restore button and links to the Terms and the Privacy Policy. Logging food by hand, by search and by barcode stays free. A sandbox Apple ID is enough to test.

How the advice works: the calorie and macro targets are computed by fixed rules with safety limits (never by the model). The model reads the photo or text and the user's data to suggest portions and to write the chat answers; every number shown comes from the rules and from our own food list (305 Turkish dishes computed from recipes and USDA data). The app does not diagnose, treat or prevent any condition and says so on screen. It refuses to build a weight-loss plan for users who say they are pregnant or breastfeeding or have an eating-disorder history, and refers medical questions to a doctor. The user must be 18 or older (the birth-date question blocks younger users).

Medical disclaimer: the app is not a medical device and does not replace medical advice; it tells users to consult a doctor if they have a health condition, take medication or are pregnant. It appears in the app (Profile and the plan screens) and in the description.

Health data: with the user's permission the app reads steps, workouts and body weight from Apple Health (read only; it writes nothing and uses no background delivery) to adjust the daily target to real activity. The permission is asked in context (set-up, "Sağlık verisi") and the app works fully without it. Health data is never used for advertising or marketing and is not shared with third parties other than the processors named in the privacy policy.

Permissions, each asked at the moment of use: camera (plate and label photos), microphone and speech recognition (voice food logging; the phone's own on-device recogniser is used), notifications (meal reminders), location while in use (once, approximate, only to choose the province for the weather theme), Apple Health (read only).

Account deletion: Profile > KVKK ve verilerim > "Hesabımı ve verilerimi sil". It deletes the profile, meals, photos, chat and files. Data export is in the same screen ("Verilerimi indir").

User-generated content: private groups (invite link only). Every post and comment can be reported and the author blocked inside the app; the reports go to the publisher, who removes content within 24 hours [OWNER: confirm].

Result guarantee: the publisher's own promise (refund of the first payment if the plan predicted change is not half reached after 30 days of use); Apple is asked first through "Report a problem".

Languages: Turkish, English, German (the app follows the phone's language).
```

(The line on removing reported content within 24 hours is Apple's guideline 1.2 expectation
(memory) and a promise only the owner can make: confirm before pasting.)

Attachment: none needed (the camera works on every device; no special hardware).

## Page 7: Submission questions

**Export compliance** (memory): "Does your app use encryption?": Yes (HTTPS and the OS's
standard cryptography only). "Does your app qualify for any of the exemptions?": **Yes**: it only
uses encryption in the OS and standard protocols, so it is exempt under Category 5 Part 2
Note 4; no export documents are needed; no French encryption declaration is needed for exempt
apps. Make it permanent with `ITSAppUsesNonExemptEncryption = false` (finding 3 above).

**Advertising Identifier (IDFA)**: No. The app has no ads and links no advertising SDK.

**Content rights**: as on page 1.

**Age rating questionnaire** (Apple's current questions, the content areas read on
<https://developer.apple.com/help/app-store-connect/reference/age-ratings/>, 22 December 2026;
the exact answer wording is from memory because the page does not reproduce it)

| Question | Answer |
|---|---|
| Parental controls | No |
| Age assurance (a verified age check) | No (the birth date is self-declared; under-18s are turned away at sign-up, but it is not verification) |
| Unrestricted web access | No |
| User-generated content | **Yes** (group posts and comments), with report, block and removal in the app (guideline 1.2, memory) |
| Social media | No (it is a coaching app; groups are a small feature, not a social network). If Apple's reviewer disagrees the rating becomes 13+ |
| Messaging and chat | No messages between users. The coach chat is with the app's AI, not with other users; if Apple counts it, answer Yes for the AI chat |
| Shared location | No |
| Advertising | No |
| Profanity or crude humor | None |
| Horror or fear themes | None |
| Alcohol, tobacco or drug use or references | None (the food list holds no alcohol entries in the app's questions; confirm if a drink with alcohol is searchable) |
| Dating and relationships | None |
| Medical or treatment information | None (the app gives nutrition portions, not treatment information; it refers medical questions to a doctor) |
| Health or wellness topics | **Yes** (weight management, nutrition) |
| Mature or suggestive themes, sexual content or nudity, graphic sexual content | None |
| Cartoon or fantasy violence, realistic violence, graphic violence, guns or weapons | None |
| Gambling, simulated gambling, contests, loot boxes | None |

Expected result: **9+** (health and wellness topics). The app is for adults; Apple lets a
developer set a higher rating by "age rating override": to keep the rule "18 and over" visible,
the owner may choose 18+ [OWNER: open; the law does not require it, the terms already exclude under-18s, `legal/tr/terms.md` 3]. Other region ratings (Brazil, Korea) follow
from the same answers.

## Page 8: other forms

**Sign in with Apple**: required by guideline 4.8 as soon as Google sign-in is offered (rule read
on <https://developer.apple.com/app-store/review/guidelines/>, 22 December 2026). Capability, entitlement
(`com.apple.developer.applesignin`, now removed by `withAppleSignInFlag` while the provider is
off), the Service ID is not needed for a native app, and the token revocation on deletion
(finding 2).

**Account deletion in the app**: guideline 5.1.1(v) ("If your app supports account creation, you
must also offer account deletion within the app", read the same day). The path: Profil > KVKK ve
verilerim > "Hesabımı ve verilerimi sil" (board 79), which calls the `account` function
(`action: delete`): the user's photos and exports, then the auth user; every row cascades. The
dialog says deletion does not stop the subscription and links to the subscription screen first.
The data export ("Verilerimi indir", board 80) sends a link by e-mail (the mail sender is not
chosen yet).

**HealthKit usage justification** (the Info.plist texts already exist, `mobile/locales/`):

- `NSHealthShareUsageDescription`, Turkish (default): "Planınızı gerçek hareketinize göre ayarlamak için adımlarınızı, egzersizlerinizi ve kilonuzu okuyoruz."
- English: "We read your steps, workouts and weight to fit your plan to how much you really move."
- German: "Wir lesen deine Schritte, Trainings und dein Gewicht, um deinen Plan an deine tatsächliche Bewegung anzupassen."
- `NSHealthUpdateUsageDescription`: not present; the app writes nothing to HealthKit.
- Data types read: step count, workouts, body mass. Used only to set the day's burned-calorie
  allowance and the weigh-in suggestion; stored as daily steps and exercise minutes (`activity_days`)
  and weight readings; never sold, never used for ads, never written to iCloud; the user can
  turn it off in the app and in iOS Settings > Health (guideline 5.1.3(i) and (ii), read).
- Guideline 1.4.1 (read): the app does not claim to measure anything with device sensors, and
  reminds users to check with a doctor; the review notes and the description carry the disclaimer.
- A "Health data" privacy link inside the Health permission sheet points to the privacy policy
  (`mobile/plugins/withHealthPrivacyLink`), so the policy URL is needed before that works.

**EU trader status (Digital Services Act)**: if the app is available in EU storefronts, the
owner must declare trader or non-trader. A person who sells a subscription for profit is a
trader: address, phone and e-mail will be shown on the product page (memory). If the app is
released in Turkey only, the question is not triggered. [OWNER: address, telephone, decision]

**Other**: Accessibility labels exist in the app (builders f21 to f24), but the "Accessibility
Nutrition Label" section (memory, new in 2025, optional) is left for the owner to declare after
a test with VoiceOver on a real device.

## Rules read for this file

| Rule | Where |
|---|---|
| Screenshot specifications (sizes, count, formats) | <https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/> (read 22 Dec 2026) |
| Age ratings content areas and outcomes | <https://developer.apple.com/help/app-store-connect/reference/age-ratings/> (read 22 Dec 2026; first 100,000 characters) |
| Guidelines 1.4.1, 3.1.2, 4.8, 5.1.1(v), 5.1.3, 2.1(a) | <https://developer.apple.com/app-store/review/guidelines/> (read 22 Dec 2026; the last 14,000 characters were not read) |
| Field character limits (name 30, subtitle 30, promotional 170, keywords 100, description 4000, what's new 4000, subscription display name 30, description 45), export compliance wording, EU trader status, IDFA question, guideline 1.2, token revocation on deletion, HealthKit capability details | memory: not re-read |
