# What users of the top five apps complain about

Date: 17 December 2026. Sections 1 to 5 describe what users say and the decisions that raises.
Section 6 lists what was drawn in response and approved by the owner the same day.

## How this was done

- **The five apps** are the calorie and diet apps highest in Turkey's Health & Fitness charts:
  Mealbird (1 free, 3 grossing), Foodvisor (4, 6), fatsecret (5, 16), EatBetter (17, 5) and
  Yazio (19, 2). FoodPilot and Welmi rank between them on revenue but have far fewer reviews.
- **Both stores.** Reviews from the Turkish App Store and from Google Play in Turkish. Google
  Play could be read after all, with an open-source reader, so Apify was not needed for these
  five (`research/fetch_play_reviews.py`).
- **What was read.** Every review of the last 12 months with 1 to 3 stars and at least 40
  characters, newest first, up to 200 per store per app: **1,186 reviews**, of which 1,158
  contain a complaint.
- **How they were labelled.** Each review was read in full and given one main complaint and up
  to three labels from a fixed list of 28. Four readers did the labelling; I then read 88 of the
  labelled reviews against their originals and found the labels sound, with a handful of
  borderline calls (for example "calories are wrong" without saying whether the photo or the
  food list is at fault). Counts are made by script (`research/summarise_codes.py`); every quote
  below is copied from the data and carries its review id.
- **Limits.** Percentages are shares of complaint reviews, not of users: they show what unhappy
  people are unhappy about. Mealbird (73) and fatsecret (80) have small samples. "All five" is
  weighted by sample size, so Yazio, EatBetter and Foodvisor dominate it.

| App | Rating, App Store / Play | Installs on Play | Written reviews with 1 to 3 stars, last 12 months (App Store / Play) | Read |
|---|---|---|---|---|
| Yazio | 4.7 / 4.6 | 50M+ | 73% of 502 / 50% of 824 | 400 |
| Mealbird | 4.8 / 4.8 | 100k+ | 70% of 57 / 54% of 128 | 73 |
| EatBetter | 4.5 / 4.5 | 100k+ | 38% of 515 / 24% of 872 | 320 |
| Foodvisor | 4.6 / 4.6 | 10M+ | 49% of 232 / 35% of 697 | 312 |
| fatsecret | 4.7 / 4.6 | 50M+ | 21% of 214 / 17% of 303 | 81 |

The App Store share mixes the newest and the "most helpful" reviews, so treat it as rough. Either
way, star ratings of 4.5 to 4.8 sit on top of written reviews that are far more negative. Part
of the reason is visible in the reviews themselves: Mealbird asks for a rating before the user
has seen the price, and EatBetter asks for one at almost every meal entry.

## The short version

Ranked by how often the complaint appears across all five apps.

| # | Complaint | Share of complaint reviews | Worst at |
|---|---|---|---|
| 1 | **Charged in a way they did not expect, or refused a refund** | 19% | Foodvisor 37%, EatBetter 19%, Yazio 14% |
| 2 | **The AI gets the food or the calories wrong, or fails** | 19% | EatBetter 37% |
| 3 | **Must pay before trying; the price appears at the end of sign-up** | 13% | Mealbird 88%, EatBetter 12% |
| 4 | **Bugs and crashes** | 12% | fatsecret 34%, EatBetter 14%, Yazio 13% |
| 5 | **Cannot sign in, or paid and the paid features stay locked** | 12% | Yazio 15%, EatBetter 13%, Foodvisor 10% |
| 6 | **Harder to use: redesigns, mascots, pop-ups, pledges after every entry** | 10% | fatsecret 38%, Yazio 10% |
| 7 | **Too many questions at sign-up** | 10% | Mealbird 29%, Yazio 15%, Foodvisor 10% |
| 8 | **Too expensive, or not worth the money** | 9% | Mealbird 32%, EatBetter 13% |
| 9 | **Food list: dishes missing, values wrong, no household units** | 8% | fatsecret 14%, Foodvisor 11%, Yazio 10% |
| 10 | **A missing feature** | 7% | all, see section 4 |
| 11 | **The plan, the advice or the coach is wrong, harsh or unwanted** | 5% | Foodvisor 8%, EatBetter 7% |

Money is the largest family by far: 46% of all complaint reviews mention paying in some form
(100% at Mealbird, 58% at Foodvisor, 48% at EatBetter, 32% at Yazio, 10% at fatsecret).

## 1. Full table

Share of each app's complaint reviews that carry the label. A review can carry up to three.

| | Yazio | Mealbird | EatBetter | Foodvisor | fatsecret | All five |
|---|---|---|---|---|---|---|
| Complaint reviews | 395 | 73 | 304 | 306 | 80 | 1,158 |
| **Paying, any** | 32% | 100% | 48% | 58% | 10% | 46% |
| Must pay before trying | 7% | 88% | 12% | 8% | 0% | 13% |
| Too expensive | 2% | 32% | 13% | 9% | 5% | 9% |
| Unexpected charge | 7% | 0% | 9% | 17% | 0% | 9% |
| Refund or cancelling | 11% | 1% | 14% | 30% | 0% | 16% |
| Paid but still locked | 6% | 0% | 9% | 7% | 0% | 6% |
| Free version cut back | 4% | 0% | 1% | 3% | 5% | 3% |
| **AI and photo, any** | 15% | 0% | 38% | 13% | 12% | 19% |
| Wrong food or calories | 13% | 0% | 29% | 13% | 12% | 16% |
| Different result each time | 3% | 0% | 2% | 1% | 0% | 2% |
| Scan does not work | 1% | 0% | 8% | 0% | 0% | 3% |
| **Food data, any** | 10% | 0% | 2% | 11% | 14% | 8% |
| Foods missing | 2% | 0% | 1% | 7% | 2% | 3% |
| Values wrong | 7% | 0% | 0% | 4% | 4% | 4% |
| Units and portions | 2% | 0% | 1% | 1% | 10% | 2% |
| **Experience, any** | 33% | 34% | 20% | 33% | 48% | 30% |
| Sign-up too long | 15% | 29% | 3% | 10% | 1% | 10% |
| Hard to use | 10% | 1% | 6% | 8% | 38% | 10% |
| Missing feature | 8% | 3% | 7% | 7% | 10% | 7% |
| Plan, advice, coach | 2% | 0% | 7% | 8% | 0% | 5% |
| Menus and recipes | 1% | 4% | 1% | 4% | 1% | 2% |
| **Technical, any** | 24% | 0% | 21% | 10% | 35% | 19% |
| Bugs and crashes | 13% | 0% | 14% | 5% | 34% | 12% |
| Sign-in and lost data | 10% | 0% | 5% | 3% | 2% | 6% |
| Health or watch sync | 2% | 0% | 1% | 2% | 1% | 2% |
| **Service, any** | 14% | 3% | 10% | 6% | 1% | 9% |
| Support does not answer | 3% | 0% | 7% | 3% | 1% | 4% |
| Ads and upgrade pop-ups | 10% | 0% | 2% | 1% | 0% | 4% |
| Privacy and security | 1% | 3% | 1% | 1% | 0% | 1% |

App Store and Google Play tell the same story. The largest differences: at EatBetter, paying
complaints are 58% on Play against 40% on the App Store; at Foodvisor, experience complaints are
39% on Play against 20%.

## 2. App by app

### Yazio (number 2 in revenue, 400 reviews read)

Main complaint per review: bugs 11%, sign-in 9%, hard to use 9%, upgrade pop-ups 9%, sign-up
length 8%, wrong AI results 7%. No single problem dominates; many medium-sized ones do.

1. **The sign-up questionnaire.** The most distinctive Yazio complaint; reviewers count 45 to
   100 questions and 5 to 45 minutes.
   - "ne saçma saçma soeuyor soruyorsunuz ya bu kadsr sorumu. olur? alt tarafı yedigimizi ölçücek
     uygulama sınav gibi 45 soru sordu" (play-010, 30 Nov 2026)
   - "Beni tanımak istiyorsan uygulamayı kullandıkça zamanla bunu yapmanı tavsiye ederim."
     (play-052, 28 Sep 2026)
   - "Baştaki anket doğrudan geçilebilir olmalı." (play-139, 16 Jun 2026)
2. **Cannot sign in, or paid and Pro is not unlocked.** 15% of complaints; most of these
   reviewers say they had just paid.
   - "programi yukledim satin aldim ama google hesabi ile giris yapmiyo internetin olmadigini
     soyluyo" (play-054, 24 Sep 2026)
   - "pro satın aldım ama hala proya yükselt dio. fotograf çekemiyorum. ucreti kartımdan kesildi"
     (play-177, 18 May 2026)
3. **A monthly price on the screen, a whole year on the card.**
   - "Aylık 80 tl olarak ödeme planı çıkartıp 12 aylık 900 küsür ücret alıyosunuz." (ios-016,
     26 Nov 2026)
   - "aylık 30 tl yazıyordu ama benden 959 tl para çekilmiş ... öğrenciyim ve nerdeyse tüm param
     çekildi" (ios-160, 2 Jun 2026)
4. **Cancelling goes wrong.** Turning off renewal removes the year already paid for; charge
   attempts continue after deleting the account.
   - "1 yıl sonra yenilenmesini istemediğim için iptal ettim fakat 1 yıllık kullanım hakkım da
     silindi!" (ios-018, 19 Nov 2026)
5. **Pop-ups after every entry**: motivation screens, pledges, a mascot, streaks and upgrade
   offers, even for paying users. About one Yazio complaint in ten.
   - "Her logladığımda aptal aptal ekranlar çıkıyor ... pro aldım hala var" (ios-022, 7 Nov 2026)
   - "Sürekli reklam gibi pro özelliğin reklamı popup'ı vs çıkmasından çok sıkıldım. Uygulamayı
     sırf bunun için sildim." (ios-035, 5 Oct 2026)
6. **Features taken away.** In July 2026 manual quick entry was replaced by AI entry; in June
   2026 the view of friends' calories was removed.
   - "Ücretini verip alıyoruz kullandığımız bir özelliği pat diye kaldırılıyor, rezalet!"
     (ios-091, 27 Jul 2026)
7. **Outage** on 4 May 2026: ten App Store reviews in one day from paying users who could not
   open the app.
8. **Data exposure**, December 2026: three reviewers write that their data was leaked, one of
   them that the app sent a message saying so (ios-009, ios-010, play-005). I have not verified
   the incident.
9. **Turkish food.** "enginar çanağı resmini çektim poğaça olarak tanımladı , mercimek çorbasını
   sarımsaklı yayla çorbası olarak tanımladı" (play-056, 23 Sep 2026); etli pide is not found and
   recipe ingredients are hard to find in Turkey (ios-112).

### Mealbird (number 1 free, number 3 in revenue, 73 reviews read)

Main complaint: must pay before trying 79%, too expensive 15%. Almost nobody who wrote a
low-star review got past the payment screen, so these reviews say little about the product.

1. **The price appears on the last screen.**
   - "ücretli olduğunu adım adım yarım saat boyunca bilgileri girdikten sonra en son
     öğreniyorsunuz ve fiyatı fazla" (play-001, 16 Dec 2026)
   - "Bir sürü seçeneği işaretliyoruz ilerliyoruz şaaak tam sonuca ulaşacağız para istiyor.
     Başında söylesene para isteyeceğini." (ios-023, 4 Dec 2026)
2. **No trial and nothing to look at before paying.**
   - "cıkardıgı menüyü görmeden nasıl ücret verebiliriz ki hemde 500 tl en azından 1 gün ücretsiz
     olabilir di" (ios-003, 15 Dec 2026)
3. **The price itself**: ₺500 a month, ₺1,500 a year.
   - "Marketi bim seçen adam 1500 lirayı son ekranda görünce nasıl kaldıracağını bilememiştir.
     Şunu ayda 50₺ yap herkes alır" (ios-005, 14 Dec 2026)
4. **Asked for a rating before seeing anything.** "Kullanmadan puan vermemizi istemesi iyi değil,
   puan verdikten sonra ücret istemekte iyi değil" (ios-021, 5 Dec 2026)
5. **"A free AI does the same."** "Bu uygulamaya vereceğim yapay zekaya liste oluşturup malzeme
   alırım." (ios-002, 15 Dec 2026)
6. **From the few who got in:** chicken on four days of the week, swapping a dish offers more
   chicken, and the shopping list cannot be turned into an online order (ios-016).

**This has to be read next to the charts:** Mealbird is number 1 free and number 3 in revenue
with exactly this model. The reviews measure resentment among people who did not pay; they do
not show that the model fails commercially.

### EatBetter (Turkish, number 5 in revenue, 320 reviews read)

Main complaint: wrong AI results 23%, bugs 10%, must pay before trying 9%, refund 8%, scan not
working 7%, paid but locked 7%. It is the most AI-centred of the five and gets the most AI
complaints.

1. **The photo AI.** It adds things that are not on the plate, misreads label photos, and
   corrections do not stick.
   - "çektiğin fotoğraflarda olmayan şeyleri ekliyor ve yanlış analiz ediyor. ... açıklamaya ne
     yediğini ve kalorisini yazsan bile yanlış ekliyor." (ios-089, 6 Sep 2026)
   - "lahmacun gibi basit bir yemeği pizza olarak algıladı" (play-004, 28 Oct 2026)
   - "Avakadoyu ıspanak zannediyor. Sulu köfteyi sebzeli yemek diyor" (ios-024, 22 Oct 2026)
2. **Free on day one, locked on day two.**
   - "ilk yüklediğimde çok iyi bi giriş oldu ... ama ikinci günden itibaren her şey için premium
     istiyor (1k)" (play-042, 5 Aug 2026)
3. **A monthly price on the screen, a whole year on the card.**
   - "12 aylık aylık 89 TL gbi bir rakamla abone oldum ve ilk ay 1 yıllık toplam ücret 999,99 TL
     alındı !" (play-017, 23 Sep 2026)
   - "yuzde 75 indirim yaziyodu 79 tl ye düştüğü yaziyi seçip ödeme yaptım ama benden 899 tl
     cekti" (play-150, 4 Feb 2026)
4. **Paid, but asked to pay again**, especially after a pricing change in June and July 2026.
   - "Zaten yıllık 1300 tl ye abone olduğum halde artık bu fiyata yemeğin kalorisini makrolarını
     hesaplamıyor, aboneliğimi arttırmamı istiyor." (ios-153, 23 Jul 2026)
5. **Extras that cost more**: clubs and challenges are charged on top of the subscription.
   "üyelik alıp içeride bir cluba üye olmakta artı ücretli" (play-126, 1 Apr 2026)
6. **Two outages** on update days (29 March and 26 to 27 September 2026); users were signed out
   and some lost their records. "beni baştan başlattı bugün 1. Gün diye tüm kayıtlarım da yok
   oldu" (ios-046, 27 Sep 2026)
7. **Constant requests to rate the app**, also for paying users. "Israrla yorum yap seçeneğini
   önüme reklam olarak çıkarttığı için bir yıldız veriyorum." (ios-016, 26 Oct 2026)
8. **The AI coach (Betty)**: repeats itself, is too harsh for some and praises everything for
   others.
   - "yapay zeka desteği sürekli aynı şeyleri söylüyor" (ios-060, 26 Sep 2026)
   - "yaptığı yorumlar pek hoş değil, gereksiz sert yapıyor" (ios-159, 21 Jul 2026)
9. **"Free ChatGPT does this."** 11 reviews name ChatGPT or Gemini, and others make the same
   point without naming one. "Ücretsiz chatgpt bu
   programdan daha yararlı" (ios-032, 14 Oct 2026)
10. **Missing**: a weight log and progress charts, a breastfeeding option for the calorie
    target, exercise logging, recipes, a real monthly plan.

### Foodvisor (number 6 in revenue, 312 reviews read)

Main complaint: refund 20%, unexpected charge 13%, wrong AI results 9%, must pay before trying
7%, paid but locked 6%. More than a third of its complaints are about a charge or a refund, the
highest of the five.

1. **A money-back promise that is not kept.**
   - "Abonelik alın 30 gün içinde iade yapabilirsiniz diyip asla geri kabul etmiyorlar" (ios-086,
     31 Mar 2026)
2. **A monthly price on the screen, a whole year on the card.**
   - "12 ay abonelik aylık olarak 50 TL'ye abone olmuştum 600 tl fatura geldi" (ios-020,
     20 Oct 2026)
3. **Discount wheels that do not add up.**
   - "%75 indirim kazandınız diye bildirim geliyor 500 TL'nin %75'i 125 TL'dir ama benden 300 TL
     kesildi" (ios-085, 5 Apr 2026)
4. **A second paid level behind the first.**
   - "Yıllık abonelik aldım ancak kişiselleştirilmiş menü ve özel spor seansları için ömür boyu
     kilit aç seçeneği ile ek ücret istiyor" (play-012, 30 Nov 2026)
5. **Surprise charges of about 89 to 90 dollars or euros**, some on top of a paid year (ios-013,
   play-016), and a yearly commitment users discover only when they cancel (play-015, play-117).
6. **Games in the way of logging**: a mascot to feed, chests, quests.
   - "Hızlıca bir yemek ekleyip çıkmayı düşünyorsun ve uygulama asla müsade etmiyor. Kasa aç
     görev geldi ev büyüdü ... Benim canım oyun oynamak istese açar oyun oynarım" (play-019,
     19 Nov 2026)
7. **Turkish food missing or misread.**
   - "İstisnasız her çorbaya mercimek çorbası diyor ... İki kişilik sofra fotoğraflıyorum, hepsini
     tek öğünmüş gibi algılıyor." (ios-031, 29 Aug 2026)
   - "Türk mutfağı eksik. sulu köfte, türlü vs gibi yemekler yok" (play-039, 8 Oct 2026)
   - "Kumru yedim eklicem yok ... Pilav fotoğrafı çekiyorum sallıyorum 200kcal diyor. 5 dakika
     sonra tekrsr aynı fotorğafı yüklüyorum 300 kcal diyor." (play-194, 27 Jan 2026)
   - "sürekli şekerli meyveli yulaflı veya domuz etli tarifler" (play-062, 31 Aug 2026)
8. **Meals graded in a way that hurts.**
   - "“Bugün yediğiniz en kötü öğün bu” gibi yorumlar yapıyor. Gıdalarla ilişkisi zaten bozuk olan
     insanları tetikleyecek cümleler var." (ios-077, 24 Apr 2026)
9. **Expected a dietitian, got a counter.** "ben diyet programı falan verir sandım sadece
   yediklerimi hesaplıyormus" (play-086, 1 Aug 2026). Several ask for an AI coach to talk to.
10. **Only weight loss.** "Kilo vermek kadar almak da bir sorundur" (play-018, 20 Nov 2026)

### fatsecret (free, number 16 in revenue, 81 reviews read)

Main complaint: bugs 30%, hard to use 29%, wrong AI results 10%, missing feature 10%, units 6%.
It has the fewest unhappy reviews of the five (about one written review in five) and almost no
money complaints. What went wrong is recent and specific.

1. **The redesign of August and September 2026.** Logging takes more taps and returns to the
   home screen after each food; the row of macros at the top is gone.
   - A reviewer writing in Russian: beautiful but impractical; adding a recently eaten food went
     from two taps to seven (ios-013, 22 Sep 2026)
   - "her ekleme de ana ekrana atıyor ve ciddi zaman kaybı" (play-011, 7 Sep 2026)
2. **Bugs after updates**: foods saved twice (play-008), search that finds nothing (ios-004),
   a barcode scanner that fails (four reports, all in Russian).
3. **The paid AI photo feature is inaccurate.** "Bu uygulama kavurma pilavıma yulaf ezmesi diyor"
   (ios-027, 3 Aug 2026)
4. **Grams only.**
   - "yediğimiz şeyleri adet olarak girmeye imkan yok. Ben ne biliyim kaç gram yaban mersini
     yedim? 15 adet demek isterim" (ios-024, 20 Aug 2026)
   - "PORSİYONLARI KAŞIK TANE OLARAK SEÇEMİYORUM SÜREKLİ GRAMAJ VAR. BEN MUTFAK TARTISIYLA HER
     ŞEYİ TARTMAK ZORUNDA MIYIM." (play-007, 7 Oct 2026)
5. **No way to type plain calories** without searching or scanning (ios-010, play-003).
6. **The community feed** attracts hostile and flirtatious users (play-025).

## 3. Patterns across the five

- **The same billing pattern at three apps.** Yazio, EatBetter and Foodvisor all show the yearly
  plan as a small monthly figure and then take the year at once. It produces the angriest
  reviews: 42 reviews across the five mention the consumer board, a court or fraud.
- **Paying does not end the selling.** Upgrade pop-ups for paying users (Yazio), a second level
  (Foodvisor), paid clubs (EatBetter), a new price that locks an existing plan (EatBetter).
- **Interruptions after logging.** Mascots, pledges, streak screens, rating prompts. Users want
  to log and leave.
- **AI accuracy is judged on Turkish dishes.** The concrete failures are lahmacun, sulu köfte,
  mercimek çorbası, kavurma pilavı, enginar, kumru, etli pide. Users also notice when the same
  photo gives different numbers and when they cannot correct portions.
- **Sign-up length is a complaint of its own**, apart from price: Yazio 15%, Mealbird 29%,
  Foodvisor 10%.
- **"A free chatbot does this"** is the value test users apply to any AI calorie app.
- **Updates that remove or change a daily habit** (quick add, friends' view, the logging flow)
  bring long-time users to one star.
- **Reliability counts as honesty.** When a paying user cannot sign in, the review says "you
  took my money", not "there is a bug".

## 4. What users ask for

From the 86 reviews labelled as a missing feature and from the notes on others.

| Request | Where |
|---|---|
| Someone to talk to: an AI coach or dietitian chat, a diet programme or list | Foodvisor, Yazio |
| Edit each item's portion after a photo; the app asking follow-up questions | Foodvisor, EatBetter, Yazio |
| Quick manual entry of calories and macros | Yazio, fatsecret |
| Household units: piece, spoon, glass | fatsecret |
| A goal to gain weight; an option for breastfeeding; support for insulin resistance | Foodvisor, EatBetter, fatsecret |
| Weight log, progress charts, weekly and monthly deficit | EatBetter, Foodvisor, Yazio |
| Recipes and menus from ordinary Turkish ingredients, without pork | Foodvisor, Yazio, EatBetter |
| Seeing friends' progress | Yazio |
| A true monthly plan; a one-time purchase | EatBetter, Mealbird |
| Vitamins and minerals; export of the diary as a PDF for a doctor | Yazio, Foodvisor |
| Working without a connection | Yazio, fatsecret |

## 5. Decisions this raises for Dilim AI

Each line gives the evidence and where the design stood before the changes of section 6.

| # | Decision | Evidence | Dilim AI today |
|---|---|---|---|
| 1 | When the user learns the app is paid, and whether they can try it first | Mealbird 88%, yet number 1 and number 3 in the charts; EatBetter's "free day one, locked day two" also draws complaints | 19 sign-up screens, then the trial screen (board 20) |
| 2 | How many questions before the first useful screen | Yazio 15%, Mealbird 29%, Foodvisor 10% | 13 question screens; the plan is shown before the account |
| 3 | How the price is written | Monthly figure shown, year charged, at Yazio, EatBetter and Foodvisor | Board 20 has placeholders: "[DENEME SÜRESİ] gün ücretsiz, sonra ayda [AYLIK FİYAT] TL" |
| 4 | Trial, cancelling and refund terms; a confirmation step against accidental purchases | Refund or cancelling 16% overall, 30% at Foodvisor | Boards 62 and 81 lead to the store's page; terms not written |
| 5 | One paid level or several; any paid extras | Second level at Foodvisor, paid clubs at EatBetter | One subscription; groups are free in the spec |
| 6 | What happens when a paying user cannot be verified | Paid but locked or cannot sign in: 12% overall, 15% at Yazio | Not specified |
| 7 | What accuracy to promise, and how far corrections go | AI complaints 37% at EatBetter; the same photo giving different numbers; corrections not sticking | Fix screen (board 42); nutrition from our own food list; no stated accuracy promise |
| 8 | How large the Turkish food list is at launch, and which dishes first | Every app is judged on Turkish dishes it fails | About 300 dishes planned |
| 9 | Units | Grams only: one fatsecret complaint in ten | Household units throughout |
| 10 | The dietitian's tone, and whether meals or days are graded | "Bugün yediğiniz en kötü öğün" at Foodvisor; Betty "gereksiz sert" at EatBetter; repetition | Short advice per plate; a health score out of 10 on the day detail (board 54) and "porsiyon uyumu" in the weekly review |
| 11 | Streaks, badges and prompts: shown passively or as pop-ups; when to ask for a rating | Yazio and Foodvisor pop-ups; EatBetter and Mealbird rating prompts | Streak and six badges on their own screen (board 37); no pop-ups drawn; rating prompt not designed |
| 12 | How fast repeat logging must be | fatsecret's redesign: two taps became seven | Saved meals, frequent foods and manual entry exist (boards 47 to 50) |
| 13 | Goals beyond losing weight: gaining, breastfeeding, medical conditions | Requests at Foodvisor, EatBetter, fatsecret | Lose, keep and gain exist; pregnancy and breastfeeding get no deficit plan and no extra allowance |
| 14 | Social features: friends' progress, open groups, moderation | Friends' view missed at Yazio; a hostile feed at fatsecret | Groups with report and block, lowest priority |
| 15 | What Dilim AI does that a free chatbot does not, and how that is said | "ChatGPT does it" at EatBetter and Mealbird | Portion advice before eating, memory of the user, reminders, weekly menu |
| 16 | What is said about data safety | Reports of a Yazio data exposure, December 2026 | Privacy screens exist; no public statement drafted |

## 6. What was designed in response

Drawn on 17 December 2026 at the owner's request and approved by the owner the same day: the boards
are in `design/`, the requirements in `specs/001-ai-dietitian-app/spec.md`, and nothing is built.

| # | Complaint | What Dilim AI now does | Boards | Requirement |
|---|---|---|---|---|
| 1 | Price appears at the end; no way to try | The welcome screen says what it costs and how long sign-up takes. The first plate advice is free. The trial screen comes only after that advice. Without a subscription, logging by hand, history and progress stay free | 01, 27, 20, 102 | FR-160, FR-162, FR-081 |
| 2 | Too many questions | Sign-up is 9 questions instead of 13. Exclusions, meal times, reminders, obstacles and health data are asked later, when first needed. The summary and the waiting screen are retired | 02 to 10; 11 to 15; 16 and 17 retired | FR-001, FR-161 |
| 3 | Monthly figure shown, year charged | Each plan shows its full amount and period. Three dated lines: today nothing, reminder two days before, first charge | 20 | FR-163 |
| 4 | Trials, cancelling, refunds | Reminder two days before the charge. A cancelled subscription stays open to the end of the paid period and says so. A refund sheet that explains the store's steps and promises nothing. Deleting an account warns that the subscription is separate | 62, 81, 104, 105, 79 | FR-083, FR-165, FR-167, FR-168 |
| 5 | Second paid level, paid extras | One subscription with everything, no ads; stated on the trial screen | 20 | FR-164 |
| 6 | Paid but locked out | 72 hours of full access while the store cannot confirm, with a calm notice. Help is reachable from sign-in | 106, 107, 70 | FR-166, FR-180 |
| 7 | Wrong or changing AI results | Up to two one-tap questions when a detail cannot be seen (cooking fat, shared table). Corrections are remembered. The same photo always gives the same result | 100, 42 | FR-169, FR-170, FR-171 |
| 8 | Dishes missing | A search that finds nothing offers an estimate from the name, marked as an estimate | 101 | FR-172 |
| 9 | Grams only; no quick entry | Household units were already there. Manual entry now needs only a name and calories | 50 | FR-173 |
| 10 | Harsh, repetitive or grading coach | The user chooses the tone (Yumuşak or Net). No grading words, no repeated sentences, a check-in when eating too little, no health score for users with an eating-disorder history | 59 | FR-174, FR-175, FR-182 |
| 11 | Pop-ups, mascots, rating prompts | Nothing appears after logging. The store's rating request at most once in 90 days, only after a weekly review with progress | 108 | FR-176, FR-177 |
| 12 | Slow repeat logging | The add sheet lists what the user usually eats at this hour; one tap logs it | 39 | FR-173 |
| 13 | Menus that repeat or cannot change | "Bu yemeği sevmedim, bir daha önerme" replaces one meal and removes the dish from later menus. Ordinary Turkish ingredients, no pork | 33 | FR-178, FR-179 |
| 14 | "A free chatbot does this" | A screen that sets the two side by side: plan, weekly menu, tracking, reminders and portion advice against a chatbot that only answers. The trial screen lists the same things | 103, 20 | FR-163 |
| 15 | Support does not answer | A help screen with a stated answer time, also reachable when sign-in fails | 107 | FR-180 |
| 16 | Updates that remove habits | A release may not remove a daily action without keeping the old path for one release | none | FR-181 |
| 17 | "Too expensive", "not worth the money", refunds refused | Decided 17 December 2026: 849.99 TL a year and 149.99 TL a month, under the 999.99 TL the market leader charges, and a result guarantee: follow the plan for 30 days, and if less than half of the predicted change is reached the first payment comes back | 109 to 115, 20, 62 | FR-183 to FR-185 |

The constitution has a new principle, "Honest Money, Quiet App", that makes rows 1 to 6 and 11
binding for future work.

**Not designed, still open**

- A calorie allowance for breastfeeding (asked for by EatBetter users): needs the dietitian.
- How large the Turkish food list is at launch and which dishes come first.
- Friends' progress and the scope of groups.
- A public statement on data safety: needs the legal texts.
- Prices, trial length and the support answer time: placeholders on the boards.

## 7. Still to do

- [ ] The same reading for Cal AI on Google Play and for the next five apps (FoodPilot, Welmi,
      MyFitnessPal, Tabak AI, Kilo), if wanted. The scripts take any app id.
- [ ] High-star reviews of the five were not read: what people praise is in `market.md`
      section 5 only as a sample.
- [ ] Verify the Yazio data incident before relying on it.
