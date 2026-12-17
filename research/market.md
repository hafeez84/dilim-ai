# Market research: AI calorie and diet apps in Turkey

Date: 17 December 2026. Source: Apple's public App Store endpoints for the Turkish storefront
(top charts, search, app details, customer reviews) and the store pages themselves. Raw data is in
`research/data/`; `research/fetch_market.py` and `research/analyse_reviews.py` reproduce it.

**What this covers and what it does not.** 4,108 App Store reviews of 14 apps were downloaded and
summarised by script; I read about 220 of them (the newest low-star and high-star reviews of each
app). Percentages below are keyword counts in 1 and 2 star reviews, so they show what people
complain about, not how many users are unhappy. This file covers the App Store only. A deeper
study of the top five apps on both stores, with every low-star review read and labelled, is in
[top5-complaints.md](./top5-complaints.md); where the two differ, that one is the better source.
Revenue and download numbers are not public and are not estimated here.

## 1. The market in one page

- **Photo calorie counting is no longer a feature that sets an app apart.** About twenty calorie
  or diet apps sit in the top 100 grossing Health & Fitness apps in Turkey, and the old leaders
  have added it: the store names are now "AI Calorie Counter by Yazio" and "Foodvisor - AI Calorie
  Counter", and fatsecret has an AI assistant.
- **Cal AI is small in Turkey.** It is not in the top 100 free or top 100 grossing apps of the
  category, has 4.8k ratings, and has no Turkish language (15 languages, Turkish not among them).
  Its happiest Turkish reviewers ask for Turkish.
- **The local leader is EatBetter** (Better Labs, a Turkish company): number 5 grossing, 20k
  ratings, in Turkish, with an AI coach called Betty, meal ideas and plans.
- **A meal planner is number 1.** Mealbird (launched August 2026) is number 1 free and number 3
  grossing: a weekly plan with per-day calorie proof and a shopping list by supermarket.
- **Nobody sells portion advice.** None of the 14 store descriptions mentions telling the user
  how much of the plate to eat (keyword check of all 14, four read in full). They count after
  the fact; EatBetter comes closest with ideas for the next meal. This is the gap Dilim AI is
  built on.
- **The whole category is disliked for one thing:** a long questionnaire that ends in a paywall,
  followed by charges people did not expect. Complaints about paying (the paywall, the price,
  unexpected charges) are the largest theme for 9 of the 14 apps.

## 2. Who is in the market

Top charts, Health & Fitness, Turkey, 17 December 2026.

| App | Maker | Free rank | Grossing rank | Rating | Ratings | Turkish | What it is |
|---|---|---|---|---|---|---|---|
| Mealbird | Lusson LLC | 1 | 3 | 4.8 | 2.6k | yes | Weekly meal plan checked per day, shopping list |
| Foodvisor | Foodvisor (France) | 4 | 6 | 4.6 | 9.3k | yes | Photo calorie counter, coaching content |
| fatsecret | fatsecret | 5 | 16 | 4.7 | 10.9k | yes | Free calorie counter with barcode, big food base |
| EatBetter | Better Labs (Turkey) | 17 | 5 | 4.5 | 19.8k | yes | Photo counter, AI coach, meal ideas and plans |
| Yazio | YAZIO (Germany) | 19 | 2 | 4.7 | 62.2k | yes | Calorie counter, fasting, recipes; AI added |
| FoodPilot | Hong Kong Radiant | 25 | 11 | 4.3 | 0.3k | not checked | Photo counter |
| Welmi | T-Shaped Apps | 28 | 12 | 4.6 | 7.3k | yes | Photo and voice counter, plan |
| Kilo | Tarik Aydin (Turkey) | 42 | 54 | 4.4 | 0.5k | yes | Photo counter |
| Fitbam | Eregar LTD | 43 | 45 | 4.3 | 0.2k | yes | Photo counter with chat |
| Tabak AI | Salim Nesefi Meric (Turkey) | 64 | 49 | 4.7 | 2.8k | listed as English only | Photo counter, meal plans, recipes |
| MyFitnessPal | MyFitnessPal | 86 | 29 | 4.6 | 10.2k | yes | Calorie counter |
| Diyetkolik | PCI Yazılım (Turkey) | not in 100 | 69 | 3.5 | 0.9k | yes | Diet lists, dietitian marketplace, counter |
| Cal AI | Viral Development | not in 100 | not in 100 | 4.7 | 4.8k | **no** | Photo counter |
| Heltia | Heltia (Turkey) | 47 | not in 100 | 4.8 | 7.3k | yes | Online sessions with human dietitians and therapists |
| Afiyet | Erdinç Bakır (Turkey) | not in 100 | not in 100 | 4.4 | 8.2k | yes | Free water and diet tracker with ads |

Others in the top 100 grossing: FoodAmigo (18), Numify (33), Yamigen (61), Calyra (67), Calo (70),
Calz (75), BitePal (83), Kompanion (85), Simple (90), Lifie fasting (91).

**Names.** "Tabak AI" and "Porsi" are taken: my first name check only matched names that start
with the candidate and missed "AI Calorie Tracker: Tabak AI" (2.8k ratings) and "AI Food Calorie
Counter: Porsi". The script now matches anywhere in the name. Taken: the first working name “Fit AI”, Diyet AI, Tabak AI,
Porsi, Porsiyon, Öğün AI, Lokma, Sofra AI, Sofram, Doyum. Nothing found in App Store search (Turkey
and US) or in the first 12 Google Play results: **Dengeli AI**, **Kaşık AI**, **Öğünüm**. Output of
the checks is in `research/data/namecheck-*.txt`.

## 3. Prices in Turkey

In-app purchase lists from the Turkish store pages. Apps list several prices for the same period
(full price, discount offers, win-back offers), and several do not label the period; where the
period is my reading of the amount, the cell says so.

| App | Monthly | Yearly | Other |
|---|---|---|---|
| Cal AI | not labelled | ₺999.99 (seen on its own trial screen) | the store lists "Unlimited" at ₺62.99, ₺125, ₺179.99, ₺399.99, ₺799.99, ₺899.99, ₺999.99 and ₺1,499.99 without periods; "Streak Restore" ₺59.99 |
| EatBetter | ₺299.99; ₺799.99 | ₺999.99; ₺1,199; ₺1,699.99 | weekly ₺98.99; 3 months ₺499.99 and ₺899.99; "Clubs" ₺499.99 |
| Yazio | not labelled | ₺959.99; offers at ₺299.99 and ₺419.99 | 3 months ₺299.99 to ₺479.99; "YAZIO PRO" at ₺44.99 to ₺359.99 without periods |
| Tabak AI | ₺89.99 to ₺179.99 (my reading) | ₺899.99 labelled yearly; ₺999.99 and ₺1,189.99 (my reading) | most items are named "Welcome To Plately AI!" |
| Mealbird | ₺499.99 | ₺1,499.99; offer ₺999.99 | no trial, per reviews |
| Welmi | ₺189.99 to ₺389.99 | ₺899.99 to ₺2,299.99 | family yearly ₺2,999.99; "AI Bundle" ₺1,199.99 |
| Foodvisor | not labelled | not labelled | "Premium" ₺149.99 to ₺599.90, "Max" ₺449.99 and ₺749.99, bundle ₺1,999.99, family ₺2,499.99; 3 months ₺79.99 and ₺300 |
| Kilo | ₺199.99; ₺249.99 | ₺999.99; ₺1,249.99 | 3 months ₺499.99 |

**Reading:** where periods are labelled, the going rate is ₺200 to ₺500 a month or ₺1,000 to
₺1,700 a year, with yearly offers down to ₺300 to ₺900. A yearly price near ₺1,000 is what Turkish users already see everywhere, and
reviewers call even that expensive ("Şunu ayda 50₺ yap herkes alır"). At ₺1,000 a year, less the
store's 15 to 30%, the AI budget per user is small: this is why the model choice in
`specs/001-ai-dietitian-app/research.md` section 3 matters.

## 4. What users complain about

Share of each app's 1 and 2 star reviews that mention the theme.

| App | Reviews read by script | Paywall or price | Charged, cancel, refund | Wrong calories | Bugs, login | Ads |
|---|---|---|---|---|---|---|
| Fitbam | 27 | 93% | 13% | 6% | 6% | 0% |
| Tabak AI | 114 | 86% | 24% | 20% | 13% | 10% |
| Welmi | 100 | 83% | 20% | 3% | 10% | 3% |
| Mealbird | 57 | 83% | 0% | 8% | 2% | 0% |
| Kilo | 55 | 65% | 40% | 5% | 25% | 0% |
| Foodvisor | 288 | 61% | 57% | 15% | 9% | 4% |
| EatBetter | 594 | 51% | 19% | 24% | 16% | 7% |
| Cal AI | 73 | 46% | 25% | 17% | 0% | 0% |
| Yazio | 593 | 45% | 17% | 14% | 23% | 9% |
| Heltia | 195 | 21% | 15% | 7% | 17% | 1% |
| Diyetkolik | 524 | 20% | 5% | 4% | 41% | 4% |
| fatsecret | 536 | 18% | 1% | 12% | 15% | 0% |
| MyFitnessPal | 500 | 18% | 4% | 8% | 23% | 0% |
| Afiyet | 452 | 5% | 2% | 7% | 7% | 24% |

### 4.1 A long questionnaire, then a paywall

The most repeated complaint in the category. Users feel tricked when they give their data and
time and only then learn the app costs money.

- Welmi: "Sanki ücretsiz gibi bi dünya soru sorup en son ücret istemesi çok dandik bi durum."
- Mealbird: "Sayfalarca bilgi girip son aşamada ücret isteniyor." and "Önce ücretli olduğunu
  söyle ona göre devam edelim."
- Yazio: "bi kayıt olalım dedik sanki ahiret sınavına çekiliyoruz 15 dakika boyunca soru
  cevaplıyorsun."
- Fitbam: "Uygulamayı bir görelim ne var ne yok. Ödeme ekranını geçemedik ki."
- Cal AI: "Asking lots of questions before forcing you to subscribe."
- Welmi: "Neden vaktimi ve bilgilerimi alıyor, sahtekarlık yapıyorsunuz?"

### 4.2 Trials that charge, prices that differ, cancelling that fails

- Cal AI: "3 gün deneme yazıyordu ... Ücretsiz deneme olmadan direkt 1 yıllık sattılar ve iade
  almıyorlar."
- Yazio: "Aylık 80 tl olarak ödeme planı çıkartıp 12 aylık 900 küsür ücret alıyosunuz."
- Tabak AI: "3 gün ücretsiz deneme süresi yazmasına rağmen direkt parayı çekiyor. Tüketici hakem
  heyetine başvurucam."
- Kilo: "iptal etmek istememe rağmen iptal edemiyorum herhangi bir iptal et yazısı bile yok."
- Foodvisor: "Cayma hakkının 14 gün olduğunu neden belirtmiyorsunuz satın alırken?"
- Kilo, Diyetkolik: paying subscribers shown "subscribe" again or locked out after an update.

Several reviewers name the consumer arbitration board and the consumer protection law.

### 4.3 Calories that are wrong or change from photo to photo

- Cal AI: "Aynı yemeğin farklı fotoğraflarını gönderdim hepsine çok farklı besin değeri söyledi."
- Yazio: "her ölçtüğünde farklı kalori hesaplıyor."
- Yazio: "yurt yemeklerini ve ev yemeklerini fotoğraftan asla ama asla anlayamıyor."
- EatBetter: "gerçek kalorilerini tek tek tartarak ölçtüğümde öyle bir fark çıkıyor ki ...
  gramajı bol keseden attığı için."
- EatBetter: "Çok fazla yanlış kalori hesabı yapıyor bunu düzeltmek için düzelt seçeneği gelmeli."
- Diyetkolik: a plate of two desserts returned as "mısır ve zeytinyağlı yaprak sarma".

### 4.4 Turkish food, Turkish products, Turkish units

- Kilo: "biraz daha türk geleneksel mutfağına uygun yemekleri de ekleyebilir misiniz çok az
  seçenek var."
- Tabak AI: "Normalde evde yapılan her tarif bu uygulamada yok."
- Fitbam: "Yerli market ürünlerinin veritabanı oldukça yetersiz."
- MyFitnessPal: "Birim olarak kaşık, kase, tabak gibi birimler olmaması çok zorlaştırıyor."
- Kilo: sugar in tea and honey cannot be logged.
- Cal AI (5 stars): "Türkçe dil desteği ve Türk yemekleri olmamasına rağmen ... keşke Türkçe dil
  desteği de olsaydı."

### 4.5 Menus that cannot be changed

- Mealbird: "Haftalık menüyü beğenmediğinizde değiştirmesi çok zor ... haftanın 4 günü tavuk."
- Tabak AI: "sevmediğimiz yemekleri karşımıza çıkmasını engelleyebilsek çok güzel olurdu."
- Yazio: "beslenme tarzı değişmiyor çok da klasik."

### 4.6 Smaller but repeated

- **Redesigns that slow logging down** (fatsecret, MyFitnessPal): a fatsecret reviewer writes, in
  Russian, that adding a recent food went from two taps to seven.
- **Ads** in free apps (Afiyet, Diyetkolik, MyFitnessPal), some described as indecent.
- **Photo limits**: Tabak AI premium users hit a daily limit after 10 to 15 photos.
- **Reminders** that do not arrive, or keep arriving after the app is deleted (Afiyet).
- **Health data** not syncing (Yazio, Cal AI, Heltia).
- **Trust**: Yazio reviewers in December 2026 write that they were told their data was exposed
  ("Bütün bilgilerimizi çaldırmışlar"). I did not verify the incident.
- **Not everyone wants a coach**: "Neden kalori sayımı uygulamaları kendilerini online diyetisyen
  sanıyo? Ben senden tavsiye mi istiyorum?" (EatBetter). Others ask for exactly that: "Keşke
  uygulama içinde asistan ... olsa" (Yazio), "öğün sonrası diğer için öneri de yapması hoşuma
  gidiyor" (EatBetter).
- **Trust in a human over an app**: "bir kere para versem diyetisyene veririm uygulamaya değil"
  (Fitbam).
- **Vulnerable users are here**: a reviewer uses EatBetter to manage an eating disorder; another
  has type 1 diabetes and relies on Diyetkolik.

## 5. What users praise

- Speed and ease of photo logging (Cal AI, Kilo, EatBetter).
- Being able to add a note to a photo or correct the result (Cal AI, Fitbam: "Hesapladığı
  içerikleri açıkça gösterip değiştirme opsiyonu vermesi de hoşuma gitti").
- Typing or saying a meal instead of photographing it (Cal AI, EatBetter).
- A large barcode base and a generous free tier (fatsecret: "Ücretsiz tarafları bile yeter").
- Ready menus with recipes (Tabak AI), suggestions for the next meal (EatBetter).
- A friendly tone ("iyi bir arkadaş gibisin welmi").
- Word of mouth and influencers bring installs (Cal AI: "Türk bir influencerdan görüp
  indirmiştim").

## 6. What this means for Dilim AI

| Finding | Where Dilim AI stands today | What I recommend |
|---|---|---|
| Portion advice before eating is not offered by anyone | It is our core loop | Lead every store text and screenshot with it, not with "AI calorie counter" |
| Long questionnaire then paywall is the most hated pattern | Our sign-up is 19 screens and ends in a trial screen that needs a payment method | **Change before building.** Say on the welcome screen that it is a paid app with a free trial; show the plan before asking for an account (we do); let the user photograph one plate before the trial screen |
| Trials that charge and unclear totals | Board 20 shows placeholders; boards 62 and 81 handle cancelling | Show the exact amount and date of the first charge in large type; remind two days before; one tap to the store's cancel page |
| Different calories for the same dish | Nutrition comes from our food table once a dish is matched; the fix screen exists | Add a consistency test to the evaluation set: the same plate photographed twice must land within 10% |
| Turkish dishes, products and units are thin everywhere | Food table of about 300 Turkish dishes with household units is planned | Treat the food table as the product, not a detail; add tea with sugar, honey, bread by slice; seed the 200 best-selling packaged products |
| Menus that repeat and cannot be changed | Three changes a week, exclusions | Add "bunu bir daha önerme" on a menu meal (one tap, becomes a preference note) |
| Some users do not want advice | Advice is one or two sentences; chat is optional | Keep it that short; never block logging behind advice |
| People trust a dietitian more than an app | A dietitian's sign-off is already a launch gate | Name the dietitian who reviewed the rules and menus in the app and the store text, if they agree |
| Paying users locked out by subscription bugs | Subscription state is checked on the server | Fail open for a day when the store cannot be reached; test restore on every release |
| Ads are resented | No ads | Keep it that way and say so |
| Cal AI has no Turkish and is not in the top 100 | We are Turkish first | Cal AI is the design reference, not the competitor to beat. The ones to beat are EatBetter, Yazio and Mealbird |
| Yearly price near ₺1,000 is the norm and called expensive | Prices are still placeholders | Plan the AI cost for ₺1,000 a year or less |

The second row was the important one: the approved design repeated the pattern users punish
most. It has since been redrawn and approved; see `top5-complaints.md`, section 6.

## 7. To do

- [x] **Google Play reviews.** Done for the top five without Apify:
      `uv run --with google-play-scraper python research/fetch_play_reviews.py <package>` writes
      `research/data/play_reviews_<package>.json`. Results are in `top5-complaints.md`.
- [ ] Google Play reviews for the other nine apps of this report (the script takes any package id).
- [ ] **More App Store reviews for the small apps.** Apple's feed returns at most 500 per sort
      order; for Cal AI, Mealbird, Kilo and Fitbam it returned fewer than 100 in Turkey. An Apify
      App Store reviews scraper across more storefronts (US, DE, AZ) would add volume for Cal AI.
- [ ] **Install and walk through EatBetter, Mealbird and Yazio** the way Cal AI was walked
      through, and record their sign-up length, paywall and trial terms.
- [ ] **Downloads and revenue estimates** from a market-intelligence service (Sensor Tower,
      AppMagic or similar) for the top six, if a budget exists.
- [ ] **Trademark search** at TÜRKPATENT for the final name.
- [ ] **Verify the Yazio data incident** reported by reviewers before using it in any argument.
- [ ] Re-run `python3 research/fetch_market.py charts` monthly; the chart moves quickly (Mealbird
      went from launch to number 1 in four months).
