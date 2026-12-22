# UX review of the first-week flows (22 December 2026)

An independent read of the boards a new user meets in the first week. I looked at the pictures in
`design/png/` in the order the user sees them, and checked each element I would cut against the
constitution and the spec (`spec.md` FR numbers are given). Where the app differs from its board,
I checked the code (read only). I changed nothing.

Boards reviewed (47): 01 to 10, 18, 19, 70; 27, 21, 102, 54, 53; 39, 22, 40, 23, 100, 24, 43, 44,
42, 41; 47, 49, 48, 50, 101; 32, 33, 78, 92; 35, 94, 36, 34; 25, 137, 26; 55, 57; 20, 103, 62.

What I did not check: how the screens feel on a phone (I only looked at the pictures), the English and
German copy, and the motion added by D131 and D132.

---

## 1. Welcome, sign-up, plan, account

**Count, opening the app to a saved account:** 12 screens (01, 02 to 10, 18, 19) and about 28 taps
when the numbers are typed: Başla 1; sex, workouts, goal and health conditions each need a choice
and "Devam et" (8); birth date needs three pickers of two taps each plus "Devam et" (7); height,
weight and target weight each need a tap on the number, the typing and "Devam et" (6); the pace is
preselected (1); plan ready (1); the account needs two ticks and a provider (3), plus the system
sheet. If the user uses the steppers instead, it costs about 220 taps from the starting value of
70,0 kg to 92,0 kg, because each tap moves 0,1 kg. See finding 1.

Nothing can be cut from this count. FR-001 fixes the nine questions, FR-011 requires the two
consent ticks, and FR-003 requires the pace choice.

| Board | One job | Does not serve it / not understood |
|---|---|---|
| 01 Welcome | Start (or sign in) | The body text repeats the sample card above it: "Herkese aynı liste değil. Kilona, hedefine ve alışkanlıklarına göre plan kurar, tabağını çekince ne kadarını yiyeceğini söyler. Türk mutfağını tanır." Three lines of small print come before the buttons; FR-160 requires the first two, and the guarantee line was approved by the owner (spec table, "01, 20, 62"). |
| 02, 03, 07 | One choice | Nothing extra. |
| 04 Birth date | Date | Nothing extra. |
| 05 Height, 06 Weight | One number | **Nothing shows that the number can be typed.** The app's `NumberStepper` (`mobile/src/components/TextField.tsx`) opens a keyboard when the number is tapped, but on the board the number looks like a label next to −/+. On 05 the subtitle does not say how to enter it; 06 at least says "yaz". |
| 08 Target weight | One number | The card title "12 kg vermek bir planla başlar" does not say anything. "Sağlıklı aralık 18,5 ile 24,9 arasıdır" appears next to a target BMI of 25,2, so a new user may read their target as unhealthy and lower it. This belongs to the dietitian adviser, not to this review; FR-006 only requires the two BMI values. |
| 09 Health conditions | Declare conditions | The subtitle "Planını buna göre daha temkinli kurarız." repeats the note box below it ("…önerileri daha temkinli veririz"). The note is a safety text and stays. |
| 10 Pace | Choose a pace | Every field on the cards is required (FR-003: days, date, kcal, rate). The footnote uses the word "açık" (deficit), which a lay user will not know. It is a safety explanation, so I leave it. On the board "Önerilen" sits on Dengeli while Yavaş is selected. That is because Deniz is drawn as a user who chose Yavaş (D134); the app preselects the recommended pace (`pace.tsx`), so this only confuses people reading the board, for example in store screenshots. The footnote says "en az 1.500 kcal" while board 57 says the floor is 1.600. Both are right (one is the absolute floor, the other Deniz's need − 1.000), but a user who sees both sees two different floors. That is for the architect and the dietitian. |
| 18 Plan ready | Show the plan | Fine. The four "Hedefine nasıl ulaşırsın?" rows teach the routine and earn their place. |
| 19 Save account | Consent and create the account | **The order is wrong.** The Apple and Google buttons come before the consent boxes, and in the app they stay disabled until both boxes are ticked (`sign-up.tsx` l.104). A first-time user taps a grey button, then has to find the boxes below it. The board also draws both required boxes **already ticked**. The code starts them unticked, which is correct for explicit consent, but a later builder copying the board would get it wrong. |
| 70 Sign in | Sign in | Fine. |

## 2. Today

**Job:** what is left today and the next step. FR-020 requires every element on 21: date, greeting,
streak, eaten/left/target, macros, the next meal with its time and budget, and today's meals. The
weather line comes from FR-100. I propose no removal on 21.

| Board | Does not serve the job / not understood |
|---|---|
| 27 first day | The dashed box "Henüz öğün yok. Tabağını çektiğinde burada görünür." repeats the lime card just above it. "0 gün" with a flame has no noun: a new user cannot tell it is a streak, and on day one it reads as a zero score. FR-020 requires the streak, so the chip stays. |
| 21 | The "11 gün" chip, as on 27. The day detail (board 54: water, movement, health score) opens only by tapping the calorie card, which looks like it cannot be tapped (D33/T113). |
| 102 locked | The card text is longer than it needs to be: "Yediklerini elle kaydetmeye devam edebilirsin. Porsiyon önerisi, menü ve hatırlatmalar için ücretsiz denemeni başlat." |

## 3. Adding a meal from a photo

**Count, Today to first meal logged from a photo (new account):** 7 screens (Today, camera
permission 75, tips 40, camera 22, analysing 23, question 100 when the model asks, advice 24) and
5 to 7 taps: "Tabağı çek", "İzin Ver", "Anladım", the shutter, (an answer and "Öneriyi göster"),
"Önerilen kadar yedim". After that, Today opens the trial screen once by itself (`(tabs)/index.tsx`
l.123, US7 scenario 1), which takes one more tap ("Şimdi değil").

**Count, from opening the app for the first time:** about 19 to 20 screens and 34 to 36 taps.

**Can a tap be removed?** Yes, one: "Öneriyi göster" on 100 when there is only one question
(finding 4). The tips screen could also go, but I would not remove it (see the list).

| Board | One job | Does not serve it / not understood |
|---|---|---|
| 39 Add sheet | Choose how to add | Fine. "Barkod oku" repeats the camera's Barkod mode, but users look for it by name (see the list). Voice entry is only reachable through search. |
| 22 Camera | Take the photo | **The board shows live recognition the app does not have**: labels on the plate ("Ayran", "Adana kebap", …) and "4 yemek tanındı" before the shutter. The app shows only "Tabağın tamamı kadrajda olsun" (`scan.json` camera.hint). The "?" has no text; it opens the tips (it has a screen-reader label). |
| 40 Tips | Three tips | Fine. Opened by itself once, after the camera permission (board 75's "İzin Ver" links to it). |
| 23 Analysing | Wait | Fine. |
| 100 Question | Answer one detail | It draws **two** questions ("İki şeyden emin olamadım"), but D138 now lets the model ask at most one. With one question, "Öneriyi göster" is a tap that decides nothing. |
| 24 Advice | What to eat, then log it | The "19:34" in the header repeats the phone's own clock. Everything else is required (FR-023 macros, FR-025 both logs and the correction). |
| 43 Over target | Choose a recovery | Required (FR-026). Note that it shows up right after "Hepsini yedim", which comes close to FR-176 ("nothing interrupts after logging"); the spec chose this. |
| 44 Meal detail | See and edit a logged meal | **"Öğünlerime kaydet" sits next to "Düzenle" at the same size**, so a new user can read it as "this meal is not saved yet". It means "add to favourites" (FR-029). The title "Menemenli kahvaltı" also differs from the name on Today, "Menemen, peynir, ekmek". |
| 42 Fix | Correct amounts | Fine. |
| 41 Failed | Retry or type | Fine. |

## 4. Search and manual entry

**Count:** a frequent meal takes 2 taps (+, then the row's +; FR-173). A search result takes 3 taps
plus typing (+, Yemek ara, the result's +), or 4 through the food detail. Manual entry takes 4 taps
plus typing (+, Yemek ara, Elle ekle, Öğüne ekle).

| Board | Does not serve the job / not understood |
|---|---|
| 47, 49, 101 Search | **Four tabs for three overlapping lists**: "Tümü / Yemeklerim / Öğünlerim / Kayıtlı". According to `app/food/search.tsx` l.3-4, "Kayıtlı" already contains everything in "Yemeklerim" and "Öğünlerim" plus barcode products. A new user cannot tell "Yemeklerim" from "Kayıtlı". Three different words name the act of saving: "Yemeklerime kaydet" (50), "Öğünlerime kaydet" (44) and "Kayıtlı" (the tab). |
| 48 Food detail | Fine. |
| 50 Manual | "Ad ve kalori yeterli. Aşağıdakileri biliyorsan yaz, bilmiyorsan boş bırak." could be half as long. |
| 101 No result | "Adından yola çıkarak kalorisini tahmin edebilirim. Miktarını sonra sen düzeltirsin, ben de bir dahaki sefere hatırlarım." is longer than it needs to be. |

## 5. Weekly menu and changing it

**Count:** logging a menu meal takes 3 taps (Menü, the meal, "Menüdeki gibi yedim"). Changing the
menu takes 3 taps (Menü, "Değiştir", "Menüyü değiştir"). Nothing to remove: the confirmation spends
one of the three weekly changes (FR-053).

| Board | Does not serve the job / not understood |
|---|---|
| 32 Menu | "Menüden sıkıldın mı?" does not say that **all the remaining days** change. The popup (78) says it, but the card does not. A user who wants another dinner tonight has two tools, and both are wrong for that: "Değiştir" spends a weekly change on the whole week, and "Bu yemeği sevmedim, bir daha önerme" bans the dish for good. Swapping one meal is a feature, so I do not propose it; it is here for the architect. |
| 33 Menu meal | "Yerken tabağı çek" ("while eating") contradicts "Yemeden önce tabağını çek" on Today and in the chat. |
| 78 Popup | "Bu hafta 2 hakkın var. Değiştirirsen 1 kalır." plus three dots says the same thing twice. |
| 92 Preparing | The chip "Bugün yediklerin değişmez" repeats 78, which the user saw a second earlier. |

## 6. Weigh-in and progress

**Count:** 3 taps plus typing (İlerleme, Tartı, Kaydet). Popup 94 appears only after a large change.
The pace choice on 35 is required (FR-061), so 35 has two jobs by design. Splitting it would add a
screen.

| Board | Does not serve the job / not understood |
|---|---|
| 35 | Fine. |
| 36 Review | The "%82 Porsiyon uyumu" tile repeats "28 öğünün 23'ünde önerilen kadar yedin", and "Porsiyon uyumu" is not an everyday word. "2.010 Ortalama kcal" has no reference to the target. Every element is required (FR-063). |
| 34 Progress | Fine. Everything on it is required (FR-064). |

## 7. The dietitian's chat

**Count:** 2 taps (the tab, send); logging from a proposal is 1 more ("Kaydet"). 25, 137 and 26
are clear. The subtitle "Seni tanır, sana göre önerir." is a marketing line on a screen the user
opens to talk. It costs a line, and the per-user dietitian is the selling point, so I leave it.

## 8. Profile (first level) and the plan screens

| Board | Does not serve the job / not understood |
|---|---|
| 55 Profile | 19 rows. "Kilo geçmişi" and "Seri ve rozetler" repeat Progress, where FR-064 puts them (the chart's "Kilo takibi ›" and the streak tile). "Beslenme hedefleri" is the expert override (FR-091), yet it comes first in "Planım", ahead of "Hedef kilo" and "Hız", which are the rows a user actually changes. "Ana ekran araçları" sits under "Takip" but is an app setting. |
| 57 Nutrition goals | Fine. See the 1.500 / 1.600 note under board 10. |

## 9. Trial and paywall

**Count, from board 102:** the card button, then the trial CTA, then the store sheet.

| Board | Does not serve the job / not understood |
|---|---|
| 20 Trial | Dense, but almost every line is required: amounts and periods, three dated lines, "Şimdi değil" and restore (FR-163, US7 scenario 1), one subscription (FR-164) and the guarantee before purchase (FR-184). The link "Ücretsiz sohbet robotundan farkı ne?" is the one optional line, and the owner approved it (complaint 14). |
| 103, 62 | Fine. |

---

## Ranked changes

Each change lists the cost (board, code, rule/contract) and the risk. None of them touches a calorie rule, a price, a legal text or a safety notice.

1. **05, 06, 08: show that the number is typed.** Draw the number on a field outline (copy board
   50's input style) and add "Rakama dokunup yaz." to 05's subtitle ("Günlük kalori ihtiyacını
   hesaplamak için kullanırız." → "Kalori ihtiyacın için. Rakama dokunup yaz."). Why: a user who
   only finds −/+ faces up to 220 taps, which is the likeliest place sign-up is abandoned. Cost:
   three boards; one shared component (`NumberStepper` in `TextField.tsx`); `onboarding.json` ×3
   languages. Risk: none.
2. **19: consent boxes above the provider buttons, drawn unticked.** Why: the user reads the
   requirement before meeting a disabled button, and the board matches explicit consent. Cost:
   board 19; the layout order in `(auth)/sign-up.tsx`. No legal text changes. Risk: none.
3. **47, 49, 101, 44, 50: two tabs, "Tümü" and "Kayıtlı"; one verb, "Kayıtlılara ekle".** Remove
   "Yemeklerim" and "Öğünlerim". 44's "Öğünlerime kaydet" and 50's "Yemeklerime kaydet" become
   "Kayıtlılara ekle", and 49's hint changes to match. Why: one list, one word; the meal-detail
   button stops reading as "not logged yet". Cost: five boards; `food/search.tsx`, `food.json`,
   `meal.json`, `log.json` ×3 languages; no data change, since "Kayıtlı" already merges them. Risk:
   a user with many saved items loses the split by type (rows still say "Öğün, 4 parça").
4. **100: one question (D138); a tap on the answer shows the advice.** "Geç, tahminle devam et"
   stays. Why: it takes one tap off the free first plate and the board matches D138. Cost: board
   100; `scan/question.tsx` (send on tap when there is one question); FR-169 is unchanged. Risk: a
   mis-tap sends a wrong answer, which "Tahmini düzelt" on 24 can fix.
5. **22: remove the live labels and "4 yemek tanındı"; keep "Tabağın tamamı kadrajda olsun".**
   Why: the board, and any screenshot taken from it, promises recognition before the shutter that
   the app does not do. Cost: board only. Risk: none.
6. **32, 78, 92: say what "Değiştir" changes.** 32: "Menüden sıkıldın mı?" → "Kalan günleri
   değiştir", "Bu hafta 2 hak kaldı" stays. 78: "Bu hafta 2 hakkın var. Değiştirirsen 1 kalır." →
   "Değiştirirsen bu hafta 1 hakkın kalır." 92: remove the chip "Bugün yediklerin değişmez". Cost:
   boards; `menu.json` ×3. Risk: none.
7. **33: "Yerken tabağı çek" → "Tabağı çek".** This makes it consistent with every other screen. Cost: board;
   `menu.json` snap. Risk: none.
8. **55: remove "Kilo geçmişi" and "Seri ve rozetler"; order "Planım" as Hedef kilo, Hız, Beslenme
   hedefleri; move "Ana ekran araçları" to "Uygulama".** Why: the profile gets shorter and the
   expert row stops leading. Cost: board 55; `profile/index.tsx`. Boards 38 and 37 stay linked from
   Progress. Risk: a user who looks for weight history in the profile.
9. **24: remove "19:34" from the header.** Cost: board; `scan/advice.tsx`. Risk: none.
10. **Copy, shorter** (boards and `*.json` ×3; no risk):
    - 01: "Herkese aynı liste değil. Kilona, hedefine ve alışkanlıklarına göre plan kurar, tabağını çekince ne kadarını yiyeceğini söyler. Türk mutfağını tanır." → "Kilona ve hedefine göre plan kurar, tabağını çekince ne kadarını yiyeceğini söyler. Türk mutfağını tanır."
    - 09: "Planını buna göre daha temkinli kurarız. Birden fazla seçebilirsin." → "Birden fazla seçebilirsin."
    - 08: "12 kg vermek bir planla başlar" → "Hedefin: 12 kg vermek"
    - 50: "Ad ve kalori yeterli. Aşağıdakileri biliyorsan yaz, bilmiyorsan boş bırak." → "Ad ve kalori yeterli, gerisi isteğe bağlı."
    - 101: "Adından yola çıkarak … hatırlarım." → "Adından kalorisini tahmin edeyim, sonra düzeltebilirsin." (FR-172's "estimate, editable" still holds.)
    - 102: card text → "Elle kaydetmek ücretsiz. Porsiyon önerisi, menü ve hatırlatmalar denemeyle açılır."
    - 36: "Porsiyon uyumu" → "Öneriye uyum".
11. **27: on the first day, remove "Bugünkü öğünler" and its dashed empty box.** The lime card
    already says what to do. Cost: board 27; the empty state in `(tabs)/index.tsx`. Risk: low;
    the list appears with the first meal.

### Tempting, but I would not do them

- **Auto-advance on 02, 03 and 07.** It saves 3 taps but breaks the rhythm of nine identical
  screens and D132's hop on choosing, and a mis-tap moves on silently.
- **Skip tips 40 after the camera permission.** It saves one screen on the first plate, but that
  plate is free and is the conversion moment. A failed first scan costs more than a tap.
- **Remove "Barkod oku" from the add sheet (39)** because the camera has a Barkod mode. Users with a
  package look for the word, and the mode switch is easier to miss.
- **Remove the guarantee line from 01 or "Ücretsiz sohbet robotundan farkı ne?" from 20.** Both were
  approved by the owner in answer to complaints 14 and 17.
- **Remove the macros from 24, the ring's three numbers or the "0 gün" streak from Today, or split
  35.** FR-023, FR-020 and FR-061 require them.
- **Shorten the footnote on 10, the healthy-range line on 08 or the note on 09.** These are safety
  explanations. Send the "açık" jargon, the 25,2 against 24,9 reading and the 1.500 against 1.600
  floors to the dietitian adviser instead.
- **Delay the trial screen after the first advice** (tension with FR-176). The spec chose it in US7
  scenario 1, and it is the owner's money decision.

### Not proposed, for the architect

There is no way to swap one menu meal without spending a weekly change or banning the dish (32,
33). That would be a feature.
