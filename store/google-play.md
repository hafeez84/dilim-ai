# Google Play Console: every field, ready to paste

Written 22 December 2026 (package f68, task T165) from the code as it is on `main`. Fields follow
the order of Play Console: Store listing, then App content (policy declarations), then
Monetise (subscriptions). Counts are computed by script, `(used/limit)`. Google's pages read on
22 December 2026 are linked; a rule with no link is from memory and marked "(memory)".

Companion files: `app-store.md` (the same product on iOS; the third-party table and the
privacy reasoning are there), `screenshots.md`, `listing.md` (index and what must not be claimed).

## Waiting for the owner

| What | Where it is needed |
|---|---|
| Google Play developer account (25 USD once). As a **personal** account created after November 2023, Google requires a **closed test with at least 12 testers for 14 days before the first production release** (memory: check the current number in the console) | the whole release path: plan two weeks before launch |
| Identity verification of the account holder (legal name, address, phone; a payments profile) | account creation |
| **Publisher's legal name** [YAYINCI ADI] and **address** | the Play page shows the developer's name, and for traders in the EU the address and phone |
| **Support e-mail** [DESTEK E-POSTASI] (required), website [PAZARLAMA URL] (optional), phone (optional) | Store listing > Contact details |
| **Privacy policy URL** [GİZLİLİK POLİTİKASI URL]: a public page, not a PDF, that is also what Health Connect shows; the text is written (`legal/{tr,en,de}/privacy-notice.md`, D156) and needs the controller's name and address and a URL | Store listing, App content, Data safety |
| **Account deletion web URL** [HESABI SİLME URL]: a page that lets a person who uninstalled the app ask for deletion (Google requires it, see below) | Data safety > data deletion |
| **Trial length** (7 days in the code, provisional, D4), invite reward, final prices outside Turkey | subscription offer, description |
| ~~Lawyer's answers~~ answered by the harness (D156, `legal/research.md`): no "diyetisyen" in the title or for the AI (law 1219 Ek Madde 13; `Dilim AI: Beslenme Koçu`, D159, applied); the guarantee is lawful with its conditions beside it; transfer abroad needs the KVKK standard contract with each provider (**owner**); as a person: GVK mükerrer 20/B certificate and bank account (**owner**), no VERBİS under 10 employees | title, short description, description, Data safety |
| **Registered dietitian's sign-off** | nothing may say it before it is true |
| Merchant profile, bank and tax information in the payments profile (a Turkish person: tax details) | selling subscriptions |
| RevenueCat project with the Play service-account credentials and Pub/Sub or webhook set to `store-webhook` | purchases, the guarantee |
| **A reviewer login** (see "App access") | App content |
| Firebase project and `google-services.json` for Android push (`GOOGLE_SERVICES_JSON`; not in the repository) | reminders on Android |
| Upload key and Play App Signing (EAS can create it) | first upload of the `.aab` |
| Real model key and approval of the cost; real e-mail sender | the app answering for real |
| Whether the app is also sold outside Turkey | countries |

Code findings for the architect (not changed here):

1. The generated Android project requests `ACCESS_FINE_LOCATION`, `READ_EXTERNAL_STORAGE`,
   `WRITE_EXTERNAL_STORAGE` and (debug only) `SYSTEM_ALERT_WINDOW`
   (`mobile/android/app/src/main/AndroidManifest.xml`). The app needs only approximate location,
   and takes pictures through the camera API without gallery access. Play asks for a reason for
   each permission, and unneeded ones invite a rejection: block them in `app.config.ts`
   (`android.blockedPermissions`) before the release build, and check the final merged manifest of
   the `.aab` (`POST_NOTIFICATIONS` appears only after the build merges `expo-notifications`).
2. The Sign-In: only Google sign-in is on (`config.authProviders.google`); see "App access".
3. Play's subscription ids reach RevenueCat as `product:base_plan`. The webhook stores whatever
   id it is given (`subscriptions.product`); nothing in the app compares it with a fixed id, so
   no change is needed, but the dashboards will show the pair.
4. The paywall has no links yet to the Terms and the privacy policy (add once the URLs exist).

## Store listing > Main store listing

| Field | Value |
|---|---|
| App name (30), Turkish (default language) | `Dilim AI: Beslenme Koçu` (23/30) (D159: never "diyetisyen") |
| App name (30), English (United States) | `Dilim AI: AI Nutrition Coach` (28/30) |
| App name (30), German | `Dilim AI: KI-Ernährungscoach` (28/30) |
| Short description (80), Turkish | `Cebindeki beslenme koçu; diyetisyeninin listesini de takip eder.` (64/80) |
| Short description (80), English | `Your pocket nutrition coach; it also follows your own dietitian's list.` (71/80) |
| Short description (80), German | `Dein Ernährungscoach in der Tasche; folgt auch dem Plan deiner Beratung.` (72/80) |
| Default language | Turkish (tr-TR); add English (en-US) and German (de-DE) as translations |
| App or game | App |
| Free or paid | Free (with in-app purchases). A free app cannot be made paid later |
| Category | Health & Fitness |
| Tags (up to 5, chosen from Play's list; names are from memory, take the closest) | Diet & nutrition or Calorie counter, Weight loss, Meal planner, Health & fitness, Healthy eating |
| Store listing contact: e-mail | [DESTEK E-POSTASI] (required) |
| Contact: phone | optional; leave empty unless the owner wants it public |
| Contact: website | [PAZARLAMA URL] (optional) |
| External marketing opt-out | leave unticked |

"Not a medical device": Google's Health Content policy (read, below) requires non-medical health
apps to say in the description that the app is not a medical device and does not diagnose, treat,
cure or prevent any condition. The last paragraph of every description below does.

**Full description** (4000). Each language: the same text as the App Store's, with only the
payment sentence changed to Google Play's.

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
(Türkiye fiyatları. İlk 7 gün ücretsizdir; deneme bitmeden iptal edersen ücret alınmaz.) Abonelik, mevcut dönem bitmeden en az 24 saat önce iptal edilmedikçe otomatik yenilenir. Ödeme Google Play hesabından alınır. Aboneliği Play Store > Profil > Ödemeler ve abonelikler > Abonelikler bölümünden yönetebilir ve iptal edebilirsin.
Kullanım Koşulları: [KULLANIM KOŞULLARI URL]
Gizlilik Politikası: [GİZLİLİK POLİTİKASI URL]

GİZLİLİK
Verilerin senindir: hepsini indirebilir, hesabını ve verilerini silebilirsin. Tabak fotoğrafların sen istemezsen saklanmaz. Konumun yalnızca şehrini seçmek için bir kez okunur.

Dilim AI tıbbi cihaz değildir; hastalık teşhis etmez, tedavi etmez, önlemez ve tıbbi tavsiye yerine geçmez. Bir sağlık sorunun varsa, hamileysen ya da ilaç kullanıyorsan önce hekimine danış.
```
(3728/4000 characters)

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
(Prices in Türkiye; other countries show their own price. The first 7 days are free; if you cancel before the trial ends you are not charged.) The subscription renews automatically unless it is cancelled at least 24 hours before the end of the current period. Payment is charged to your Google Play account. You can manage and cancel your subscription in Play Store > Profile > Payments & subscriptions > Subscriptions.
Terms of Use: [TERMS OF USE URL]
Privacy Policy: [PRIVACY POLICY URL]

PRIVACY
Your data is yours: download all of it, or delete your account and data, from the app. Plate photos are not kept unless you choose so. Your location is read once to pick your city.

Dilim AI is not a medical device. It does not diagnose, treat, cure or prevent any condition and does not replace medical advice. If you have a health condition, are pregnant or take medication, talk to your doctor first.
```
(3895/4000 characters)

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
(Preise in der Türkei; andere Länder zeigen ihren eigenen Preis. Die ersten 7 Tage sind kostenlos; kündigst du vor Ende der Testphase, wird nichts berechnet.) Das Abo verlängert sich automatisch, wenn du nicht mindestens 24 Stunden vor Ende des laufenden Zeitraums kündigst. Die Zahlung wird deinem Google-Play-Konto belastet. Du kannst dein Abo im Play Store unter Profil > Zahlungen & Abos > Abos verwalten und kündigen.
Nutzungsbedingungen: [NUTZUNGSBEDINGUNGEN URL]
Datenschutzerklärung: [DATENSCHUTZERKLÄRUNG URL]

DATENSCHUTZ
Deine Daten gehören dir: Du kannst alles herunterladen oder Konto und Daten in der App löschen. Tellerfotos werden nur gespeichert, wenn du das möchtest. Dein Standort wird einmal gelesen, um deine Stadt zu wählen.

Dilim AI ist kein Medizinprodukt. Die App stellt keine Diagnose, behandelt, heilt oder verhindert keine Krankheit und ersetzt keine ärztliche Beratung. Bei einer Erkrankung, in der Schwangerschaft oder wenn du Medikamente nimmst, sprich zuerst mit deiner Ärztin oder deinem Arzt.
```
(3980/4000 characters)

D159: the AI is the "yapay zekâ beslenme koçu", never a "diyetisyen" (see `app-store.md`).

### Graphics

| Asset | Requirement (page read 22 Dec 2026) | Source file |
|---|---|---|
| App icon | PNG 32-bit, 512 x 512, at most 1024 KB | the mark of board 00: export `mobile/assets/icon.png` at 512 (flat lime apple slice on the brand background; no text, no price badge) |
| Feature graphic | JPEG or 24-bit PNG, 1024 x 500, no alpha | per language; the slogan of picture 1 over the lime and dark brand colours (f69) |
| Phone screenshots | 2 to 8, PNG or JPEG, 8 MB each, each side 320 to 3840 px, ratio at most 2.3 : 1; 4 or more at 1080 px minimum make the app eligible for recommendations | the 8 of `screenshots.md`, 1080 x 2400, per language |
| Tablet screenshots | not needed (phones only) | |
| Promo video | none | |

Page: <https://support.google.com/googleplay/android-developer/answer/9866151>.

Captions (the same eight as on the App Store; baked into the pictures):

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

## App content (Policy and programs)

**Privacy policy**: [GİZLİLİK POLİTİKASI URL].

**Ads**: "Does your app contain ads?": **No.**

**Advertising ID** (App content > Advertising ID): **No**, the app does not use the advertising
id (D157). Firebase Analytics' library adds the permission `com.google.android.gms.permission.AD_ID`
to the merged manifest by default (memory, check the `.aab`'s manifest): with the answer "No" it
must be removed (`android.blockedPermissions` in `app.config.ts`, package f108 or the architect),
or Play rejects the release.

**App access**: "All or some functionality is restricted" (an account is needed). Instructions for
the reviewer, paste:

```
Dilim AI needs an account. Sign in with Google. Test account: [REVIEW GOOGLE ACCOUNT] / [PASSWORD] (2-step verification is off for this account). The account has a completed profile and an active subscription, so every screen is reachable: Today, the plate camera (the camera needs a real or virtual camera), the weekly menu, the coach chat, progress, groups and the profile.
A new account goes through 9 set-up questions (about 2 minutes), then a free first plate advice, then the paywall (7-day free trial; test purchases work with a licence tester account).
Account deletion: Profile > KVKK ve verilerim > "Hesabımı ve verilerimi sil".
```

**Decision for the owner**: Google's reviewers need a login that works without a second device.
A Google test account without 2-step verification works if Google does not challenge the login
from a new location; if it does, Google asks for a review-only way in. The e-mail code sign-in is
development-only in the app today (a code change would allow one fixed review address).

**Content rating (IARC questionnaire)**. Email [DESTEK E-POSTASI]; category "All other app
types" (memory: the choices are Games, Social or communication, Reference/news/education,
Utility/productivity/other; use the last because the groups are a small feature; if Google's
reviewer finds the groups a social feature the answers below do not change, only "users interact"
is already Yes). Answers:

| Question | Answer |
|---|---|
| Violence (any kind) | No |
| Sexual content, nudity | No |
| Profanity or crude humour | No |
| Controlled substances (drugs, alcohol, tobacco): depiction or promotion | No (the app does not promote alcohol; confirm no alcohol entries in the food list questions) |
| Gambling or simulated gambling | No |
| Fear or horror | No |
| Users can interact with each other or share content | **Yes**: private group posts and comments, with in-app reporting, blocking and removal |
| Shares the user's location with other users | No |
| Allows purchases of digital goods | **Yes** (subscriptions) |
| Unrestricted internet access or a web browser | No |
| News or current events | No |
| Does the app promote or sell regulated goods, or contain user-generated medical advice? | No |

Expected result (memory): PEGI 3 / ESRB Everyone / USK 0, shown with "Users interact" and
"In-app purchases" notes; Turkey has no separate rating body in IARC's list (generic).

**Target audience and content**: target age group **18 and over only** (the app is for adults: the
sign-up blocks under-18s with board 88). "Appeals to children": No. Not in the Families
programme. Ad SDKs for children: not applicable.

**News apps**: not a news app. **COVID-19 contact tracing and status apps**: No.
**Government apps**: No. **Financial features**: "My app doesn't provide any financial
features" (a subscription to a coaching app is not a financial service; the guarantee's refund
is a promotion, not a loan or a payment feature). **Gambling**: No.

**Data deletion** (App content > Data safety > "Delete data"): the app provides an in-app path
(Profil > KVKK ve verilerim > Hesabımı ve verilerimi sil, board 79) and a web link
[HESABI SİLME URL] (required by Google: <https://support.google.com/googleplay/android-developer/answer/13327111>).
Text for the page: the app's name "Dilim AI" and the developer name as in the Play listing, steps
to delete (a form that asks for the account e-mail, a confirmation reply, deletion within
[SÜRE] days), what is deleted (profile, plan, meals, weigh-ins, chat, notes, photos, exports,
group posts) and what is kept and why (store payment records held by Apple, Google and
RevenueCat; accounting entries of a guarantee refund, kept as tax law requires, `legal/tr/privacy-notice.md` section 5). The
subscription is not cancelled by deletion: the page says to cancel in Google Play first. The page
must not send the person back to the app.

## Data safety

Definitions used (page read, <https://support.google.com/googleplay/android-developer/answer/10787469>):
*collected* = sent off the device, including by SDKs; *shared* = handed to a third party, which
does **not** include a service provider that processes it on our behalf, a legal disclosure, a
user-started transfer, or fully anonymous data. All recipients below are service providers under
contract, so the form answers **"shared: No"** for every type. Under KVKK they are processors
acting for the publisher (`legal/research.md` 2.2), which matches Google's service-provider
exception; the conservative alternative is to mark Health info, Photos and User content "shared" with an "AI
model provider" for App functionality. Answers per `supabase/migrations/` and the functions, as
in `app-store.md` (the data table and the third parties).

**Does your app collect or share any of the required types of user data?** Yes.
**Is all of the user data collected by your app encrypted in transit?** Yes (HTTPS to Supabase,
RevenueCat, Expo; the functions run on HTTPS only).
**Do you provide a way for users to request that their data is deleted?** Yes (above).
**Committed to the Play Families Policy**: not applicable (not for children).
**Independent security review**: No.

| Google data type | Collected | Shared | Optional or required | Purposes (Play's list) |
|---|---|---|---|---|
| Personal info > Email address | Yes | No | Required (sign-in) | App functionality, Account management |
| Personal info > Name | Yes | No | Optional | App functionality, Account management |
| Personal info > User IDs | Yes | No | Required | App functionality, Account management |
| Health and fitness > Health info | Yes (sex, birth date, height, weight, conditions, goal; weight from Health Connect when allowed) | No | Required (the plan cannot be built without it; the explicit consent is asked at sign-up) | App functionality, Personalization |
| Health and fitness > Fitness info | Yes (water, exercise, steps and exercise minutes from Health Connect when allowed) | No | Optional | App functionality, Personalization |
| Photos and videos > Photos | Yes (plate and label photos; kept only if the user turns on "Tabak fotoğraflarını sakla") | No | Optional (food can be logged by hand) | App functionality |
| Messages > Other in-app messages | Yes (chat with the AI coach, group posts and comments, support messages) | No | Optional | App functionality |
| App activity > Other user-generated content / App interactions | Yes (notes of the AI coach; AI call counts for daily limits) | No | Required (the limits) | App functionality, Fraud prevention, security, and compliance |
| Financial info > Purchase history | Yes (subscription state, product, first amount, via RevenueCat) | No | Optional | App functionality |
| Location > Approximate location | Yes (one low-accuracy fix, matched on the phone to a province; only the province is stored; conservative answer, see the privacy note in `app-store.md`) | No | Optional | App functionality |
| Device or other IDs | Yes (the push token) | No | Optional | App functionality |
| Health and fitness > Health info (the dietitian's list, D143, D152) | Yes (the read list: slots, times, options, matched foods and calories, the dietitian's written rules; the swaps chosen per day. The photo is sent once for reading and is not kept) | No | Optional (only users who bring a list) | App functionality, Personalization |
| App activity > Other user-generated content / App interactions (onboarding answers, D142) | Yes (where the user heard of the app, another calorie app used, a dietitian or trainer used, the goal; kept for the owner's statistics) | No | Optional (each question can be skipped) | Analytics |
| Audio (voice or sound recordings) | **No** (on-device recognition; only the text is sent) | | | |
| App info and performance > Crash logs, Diagnostics (D157) | Yes (Crashlytics: stack trace, device, OS, app version, a random installation id; no health data) | No (Google is a service provider) | Optional (on by default, the user can switch it off) | App functionality |
| App activity > App interactions (D157) | Yes, only when the user switches "Kullanım istatistikleri" on (off by default: KVKK needs explicit consent for analytics, `legal/research.md` 2.6): screen names and allow-listed actions, no values | No | Optional | Analytics |
| Device or other IDs (D157) | Yes (Firebase's random app-instance and installation ids; the advertising id is not collected) | No | Optional | App functionality, Analytics |
| Web browsing, Contacts, Calendar, Files | **No** | | | |

No data is used for advertising or marketing, none is sold.

Step counts for the move reminder (D146) add no row: the last two hours of steps are read on the phone to schedule a local notification and are not sent or stored (`notifications.ts`, `movePlan.ts`); the daily totals are the Fitness row above. The five points once left for the lawyer are answered in `app-store.md` under App Privacy (D156): the list is health data covered by the health consent; the onboarding answers are in the privacy notice; a retention limit for replaced lists is recommended to the architect; transfer abroad needs standard contracts (owner); the Health answer stays conservative. Crash reports and analytics (D157) are the three rows above. "Optional" for the onboarding answers: the four fields are optional in `onboardingFlow.ts` (FR-161) and never hold a resume back; I did not check that every screen shows a visible skip button.

## Health apps declaration (App content > Health apps)

Read: <https://developer.android.com/health-and-fitness/guides/health-connect/publish/request-access>
(the form lists the features and asks to justify each Health Connect data type), and Google's
Health content policy summary <https://support.google.com/googleplay/android-developer/answer/16679511>
(non-medical health apps need the "not a medical device" disclaimer in the description, a
reminder to consult a professional, and no claim that contradicts medical consensus).

- "Does your app have health features?": **Yes.**
- Features to tick: **Activity and fitness**; **Nutrition and weight management**. Do **not** tick
  any Medical feature (the app is not clinical decision support, disease management, or mental
  health) and not Human subjects research.
- Not a regulated medical device: say so in the form.
- Government-affiliated: No. Disease prevention and public health: No.

**Health Connect permissions** (the three in `mobile/app.config.ts`; each needs a justification;
paste the English text):

| Permission | Data type group | Justification to paste |
|---|---|---|
| `android.permission.health.READ_STEPS` | Activity and fitness: Steps | "Dilim AI reads the user's daily step count, read only, after the user turns on health sync, to include walking in the day's calorie target, to show it on the day screen and, if the user turns on the move reminder, to send at most two reminders a day after about two hours with almost no steps (the last two hours are read on the phone only and are not sent or stored). Nothing is written back and nothing is read in the background." |
| `android.permission.health.READ_EXERCISE` | Activity and fitness: Exercise sessions | "Dilim AI reads the minutes of the user's workouts, read only, to add the energy of real exercise to the day's calorie allowance (optional setting) and to show it in the day's summary." |
| `android.permission.health.READ_WEIGHT` | Body composition: Weight | "Dilim AI reads the user's weight records, read only, to offer them as a weigh-in so that the weekly review and the calorie plan follow the real weight without typing it twice." |

Also required by Google (from the page above): the privacy policy must be the same text the user
sees through Health Connect's "Privacy policy" link. The app has the activity alias
`ViewPermissionUsageActivity` (`PrivacyLinkActivity`, plugin `withHealthPrivacyLink`) so that
Health Connect can open the policy: it needs the privacy policy URL. Request the minimum: the
three permissions are all and no write, history or background permission is requested. Health
data is not used for advertising, is not sold, and is shown to the user alone.
Health Connect needs Android 8 (API 26), the app's `minSdkVersion`.

## Monetise: subscriptions

Play Console > Monetise with Play > Products > Subscriptions. The app takes whichever products
RevenueCat's current offering names (see `app-store.md`); use the same ids so that both stores
look alike.

| Field | Yearly | Monthly |
|---|---|---|
| Product ID | `dilim_yearly` | `dilim_monthly` |
| Name (shown to users), Turkish | `Dilim AI Yıllık` (15/55) | `Dilim AI Aylık` (14/55) |
| Name, English | `Dilim AI Yearly` (15/55) | `Dilim AI Monthly` (16/55) |
| Name, German | `Dilim AI Jährlich` (17/55) | `Dilim AI Monatlich` (18/55) |
| Description, Turkish | Tüm özellikler: tabak önerisi, haftalık menü, beslenme koçu. Yılda bir ödenir. | Tüm özellikler: tabak önerisi, haftalık menü, beslenme koçu. Her ay ödenir. |
| Description, English | All features: plate advice, weekly menu, nutrition coach. Billed once a year. | All features: plate advice, weekly menu, nutrition coach. Billed every month. |
| Description, German | Alle Funktionen: Tellerempfehlung, Wochenmenü, Ernährungscoach. Einmal pro Jahr. | Alle Funktionen: Tellerempfehlung, Wochenmenü, Ernährungscoach. Jeden Monat. |
| Benefits (up to 4, optional) | Tabak önerisi / Haftalık menü / Koç sohbeti / Hatırlatmalar | same |
| Base plan ID | `yearly` | `monthly` |
| Billing period | every 1 year, auto-renewing | every 1 month, auto-renewing |
| Price | 849.99 TRY (Turkey); other countries the owner's decision | 149.99 TRY |
| Grace period / account hold | grace 7 days, account hold on (Google's defaults) | same |
| Resubscribe | allowed | allowed |
| Offer | "Free trial": **7 days**, eligibility **New customer acquisition** (never had this subscription), phases: one phase, free, 1 period of 7 days [owner: trial length] | same |
| Tags | none | none |

Limits (memory): product name 55, description 80; every description above is at most 80
characters (script-checked against that limit; the limit itself is from memory).
Subscription disclosure rules (Google Play Payments policy, memory; the page was not read): the
app must show price, billing period, the trial's end and the charge that follows, and how to
cancel; the paywall and the subscription screen do (boards 20, 62, 81).

## Release path

1. Internal testing: upload the `.aab` signed by Play App Signing. Add testers.
2. Closed testing for the required number of testers and days (see "Waiting for the owner").
3. Production with a staged rollout (for example 20%, 50%, 100%).
4. Country availability: Turkey first.

## Rules read for this file

| Rule | Where |
|---|---|
| Graphic asset sizes and counts, the short description's 80 characters | <https://support.google.com/googleplay/android-developer/answer/9866151> (read 22 Dec 2026) |
| Data safety: collected, shared, optional, encryption, deletion | <https://support.google.com/googleplay/android-developer/answer/10787469> (read 22 Dec 2026) |
| Account deletion: in-app path and web link | <https://support.google.com/googleplay/android-developer/answer/13327111> (read 22 Dec 2026) |
| Health apps declaration and the health content summary | <https://support.google.com/googleplay/android-developer/answer/16679511> (read 22 Dec 2026, text was truncated) |
| Health Connect: the declaration, the features list, the justification rule | <https://developer.android.com/health-and-fitness/guides/health-connect/publish/request-access> (read 22 Dec 2026) |
| Title 30 and full description 4000 limits, tags, IARC questionnaire wording, personal-account closed-test requirement, subscription disclosure rules, product name and description limits | memory, not re-read |
