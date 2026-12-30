# Feature Specification: Dilim AI, an AI nutrition coach app for Turkey

**Feature Branch**: `001-ai-dietitian-app`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Design a copy of the Cal AI app. It should specifically work well in
Türkiye, so it should have knowledge of Turkish foods. It should not be just a calorie measurement
app but much like a nutrition coach (beslenme koçu; never called a diyetisyen, D159) that
consistently monitors user activity. During each meal time or
before, ask the user to take a photo of the food they are eating and suggest to finish all or eat
some, based on the user's weight and the aim they have within the time they chose. When the user
signs up it asks for weight and height and then suggests the minimum (hardest) days to get to their
target weight, then a normal and then a slow way. It should also suggest per-day meals for each
week, and if the user is tired of that week's menu they should be able to rotate it 3 times each
week. Fill any gaps I missed." Later additions by the owner: every feature Cal AI has; every
screen, button and popup designed; four themes based on season and weather; an AI nutrition coach that
has context on each user's progress and treats each user differently (the main marketing point);
the name "Dilim AI", chosen by the owner's request on 17 December 2026 ("dilim" is Turkish for a slice,
which is also what the logo shows).

The design in `design/` is the visual contract for this specification: 123 boards. The owner approved 107 of them on 17 December 2026; boards 109 to 115
(the result guarantee) were drawn afterwards on the owner's instruction, and boards 116 to 124
during the build; the first fifteen of these were reviewed by the architect on 18 December 2026 at the owner's request (decisions.md D75). The approved set includes the states added while writing this specification
(boards 84 to 99) and the changes made after the competitor study (boards 100 to 108 and edits to
earlier boards). All are listed, with the story each belongs to, in [screens.md](./screens.md). Numbers in this document are written in
English notation (1,600 kcal, 92.0 kg); the app shows Turkish formats (1.600 kcal, 92,0 kg).

## Reference profile

The acceptance scenarios use the sample user drawn on the screens.

| Fact | Value |
|---|---|
| Name, sex, birth date | Deniz, male, 14 March 1996 (age 30) |
| Height, start weight, target | 178 cm, 92.0 kg, 80.0 kg (BMI 29.0 to 25.2) |
| Workouts per week | 0-2 |
| Plan start | Thursday 17 December 2026 |
| Chosen pace | Yavaş (slow, D134): 2,050 kcal a day, protein 140 g, carbohydrate 220 g, fat 68 g |
| Meals | Kahvaltı 08:00, Öğle 13:00, Ara öğün 16:30, Akşam 19:30 |
| Menu exclusions, obstacle | Seafood; "Porsiyonu ayarlayamıyorum" |
| Story day | Monday 28 December 2026, weight 90.9 kg |
| Eaten on the story day | Kahvaltı 480, Öğle 620, Ara öğün 180 = 1,280 kcal; 770 left |
| Dinner plate on the story day | Adana kebap 380, bulgur pilavı 190, lavaş 170, ayran 75, közlenmiş sebze 35 = 850 kcal |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Get a personal plan at sign-up (Priority: P1)

A new user answers a short series of questions: sex, workouts per week, birth date, height,
weight, goal, target weight and health conditions. The app then shows three ways to reach the
target: the fastest safe way (hardest), a balanced way (recommended) and a slow way (easiest),
each with the number of days, the target date and the daily calories. The user picks one,
receives the plan and saves it by creating an account. Before the first question the app says how
long this takes and what the app costs afterwards. Everything else the coach wants to know
(what the user finds hard, what should never be on the menu, meal times, reminders, health data)
is asked later, at the moment it is needed.

**Why this priority**: nothing else can work without a profile and a plan, and the three pace
options are the owner's first explicit requirement.

**Independent Test**: complete the questions with the reference profile on 17 December 2026 and
compare every number on screens 08, 10 and 18 with the table above; create an account and
confirm the plan is still there after reinstalling the app and signing in.

**Acceptance Scenarios**:

1. **Given** the reference answers, **When** the pace screen opens, **Then** it shows Hızlı
   (93 days, 1,600 kcal a day, about 0.9 kg a week, target date 20 March 2027), Dengeli (124 days,
   1,850 kcal, about 0.7 kg a week, 20 April 2027, marked recommended and preselected) and Yavaş
   (168 days, 2,050 kcal, about 0.5 kg a week, 3 June 2027; D134), plus the sentence that states
   the safety limits.
2. **Given** Yavaş is chosen, **When** the plan is ready, **Then** it shows 12 kg to lose by
   3 June 2027, 2,050 kcal a day, protein 140 g, carbohydrate 220 g and fat 68 g.
3. **Given** the target weight screen, **When** 80.0 kg is entered, **Then** it shows the
   difference (12 kg) and the body mass index moving from 29.0 to 25.2; a target that would put
   the body mass index under 18.5 is refused with an explanation.
4. **Given** the user selects diabetes, high blood pressure, heart or kidney disease, or thyroid
   disease, **When** the pace screen opens, **Then** the fastest option is not offered and a
   notice says why.
5. **Given** the user selects pregnancy or breastfeeding, or a history of eating disorders,
   **When** they continue, **Then** no weight-loss plan is offered: the daily target equals their
   energy need and they are advised to speak to their doctor.
6. **Given** a birth date that makes the user younger than 18, **When** they continue, **Then**
   the app explains it is for adults and does not create a plan.
7. **Given** the account screen, **When** the terms box or the health-data consent box is not
   ticked, **Then** account creation is not possible; the marketing box is optional and empty by
   default.
8. **Given** valid consent, **When** the user signs up with Apple, Google or an e-mail code,
   **Then** the profile, answers, consents and plan are saved to the account.
9. **Given** a user who closed the app on question 6, **When** they reopen it, **Then** they
   continue from question 6 with earlier answers intact.
10. **Given** an existing account, **When** the user signs in on another phone, **Then** they
    land on Today with their plan and history.
11. **Given** the goal "Kilomu korumak", **When** the user continues, **Then** the target weight
    and pace screens are skipped and the daily target equals their energy need.
12. **Given** the welcome screen, **When** it opens, **Then** it states the number of questions
    (9), the time they take (about 2 minutes), that the first plate advice is free, the length of
    the trial and the yearly price.
13. **Given** the reference answers, **When** the ninth question is answered, **Then** the plan is
    shown; no further question is asked before the account screen.
14. **Given** a new account, **When** the user first opens the menu, **Then** they are asked once
    what should not be on it; **When** they start the trial, **Then** they are asked about
    reminders and meal times; what they find hard is asked from "Hakkında bildiklerim". Each of
    these can be skipped, and defaults apply until answered.

---

### User Story 2 - Photograph the plate and be told how much to eat (Priority: P1)

Before eating, the user photographs their plate. The app recognises the dishes, estimates the
portions, and tells the user what to do with each item: eat all of it, eat half, or leave it, so
that the meal fits the calories this user has left for this meal today. The user confirms what
they actually ate and the day updates.

**Why this priority**: this is the product. It is what makes the app a coach instead of a
calorie counter.

**Independent Test**: with the reference profile on the story day, photograph the reference
dinner plate and check the advice, then log it both ways ("as advised" and "ate it all").

**Acceptance Scenarios**:

1. **Given** the story day before dinner, **When** Today opens, **Then** it shows 1,280 kcal
   eaten, 770 left of 2,050, macro progress, the three logged meals and a dinner card with the
   time 19:30 and a budget of 650 kcal.
2. **Given** a photo of the reference dinner plate, **When** analysis finishes, **Then** every
   item is listed with a Turkish name, a household portion and calories (total 850), each item
   carries one instruction (Tamamı, Yarısı or Bırak), the recommended total (585 kcal) is not
   above the budget (650), the macros of the recommended portion are shown, and one or two
   sentences explain the advice in terms of this user's goal.
3. **Given** the advice, **When** the user taps "Önerilen kadar yedim", **Then** the meal is
   logged at 585 kcal and Today shows 1,865 eaten and 185 left.
4. **Given** the advice, **When** the user taps "Hepsini yedim", **Then** the meal is logged at
   850 kcal, the day shows 2,130 kcal (80 over) and the user is offered three ways to recover:
   a 20-minute walk tonight, eating 80 kcal less tomorrow (target 1,970), or doing nothing.
5. **Given** "eat 80 kcal less tomorrow" was chosen, **When** tomorrow starts, **Then** its
   target is 1,970 kcal and the day after returns to 2,050.
6. **Given** the advice, **When** the user taps "Tahmini düzelt", changes an amount, removes an
   item, adds a missing one or writes a note, **Then** the advice is recalculated.
7. **Given** a plate that fits the budget, **When** analysis finishes, **Then** the verdict is to
   eat all of it.
8. **Given** a dark, blurred or food-free photo, **When** analysis finishes, **Then** the user
   sees the failure screen and can retake the photo or type the meal instead.
9. **Given** no connection, **When** the user takes a photo, **Then** the photo stays on the
   phone, the user is told, and it is analysed when the connection returns.
10. **Given** camera access was refused, **When** the user taps "Tabağı çek", **Then** the app
    explains why the camera is needed and offers typing the meal instead.
11. **Given** less than a small meal's worth of calories is left before a main meal, **When** a
    plate is analysed, **Then** the advice still recommends a small balanced portion and never
    recommends eating nothing.
12. **Given** a new account with no meals, **When** Today opens, **Then** the empty state invites
    the first photo.
13. **Given** a logged meal, **When** the user opens it, **Then** they see its items and macros
    and whether they ate as advised, and can edit it, delete it or save it as a favourite meal.
14. **Given** a new account without a trial, **When** the user photographs their first plate,
    **Then** they receive full advice at no cost and are told it is free; the trial screen
    appears only after they have logged that meal.
15. **Given** a plate on which an important detail cannot be seen (how the rice was cooked,
    whether the table is shared), **When** analysis finishes, **Then** at most one one-tap (D138; two before)
    questions are asked before the advice, and the user can skip them.
16. **Given** the user corrected an item, **When** they photograph the same dish again, **Then**
    the corrected name and values are used.
17. **Given** the same photo is analysed twice, **When** the results are compared, **Then** the
    items and calories are identical.

---

### User Story 3 - A coach that keeps an eye on you (Priority: P2)

The coach reminds the user 15 minutes before each meal to photograph the plate, asks about a
meal that was not logged, sends an evening summary and a weekly weigh-in reminder, and answers
questions in a chat. It notices patterns in this user's behaviour, tells the user what it has
noticed and what it changed because of it, and uses that knowledge in every piece of advice. The
user can read and delete everything it knows.

**Why this priority**: constant monitoring and individual treatment are the owner's core idea and
the main marketing claim. It depends on stories 1 and 2 producing data.

**Independent Test**: with reminders on, check each reminder arrives at its time; ask the chat a
question whose correct answer depends on today's numbers; compare the advice two different
profiles receive for the same plate; delete a note and confirm it is no longer used.

**Acceptance Scenarios**:

1. **Given** dinner is set to 19:30 and reminders are on, **When** it is 19:15, **Then** a
   notification asks the user to photograph the plate before eating.
2. **Given** a meal time passed 30 minutes ago with nothing logged, **When** the missed-meal
   reminder is on, **Then** the user is asked whether they ate.
3. **Given** the story day, **When** the user writes "Akşam dışarıdayım, kebapçıya gidiyoruz",
   **Then** the answer is practical, in Turkish, consistent with 770 kcal left and a 650 kcal
   dinner budget, and offers to check the plate when it arrives.
4. **Given** two users with different budgets and notes, **When** both photograph the same plate,
   **Then** they receive different advice, each consistent with their own budget.
5. **Given** twelve days of logs in which dinner went over budget four times, **When** the user
   opens "Hakkında bildiklerim", **Then** they see that pattern with its count, the other
   patterns noticed, and the actions taken because of them.
6. **Given** a note in that list, **When** the user deletes it, **Then** it disappears, later
   advice no longer uses it and it does not come back within 30 days.
7. **Given** no meal logged for two days, **When** the next morning comes, **Then** the user
   receives one gentle nudge, and not more than one every two days.
8. **Given** a question asking for a diagnosis, a medicine dose or an extreme diet, **When** the
   coach answers, **Then** it declines that part, says it cannot replace a doctor and stays
   helpful within its limits.
9. **Given** notifications were refused, **When** a reminder is due, **Then** nothing is sent and
   the same message still appears in the chat.
10. **Given** the reminders screen, **When** the user switches one reminder off, **Then** only
    that reminder stops.
11. **Given** the preference "Yumuşak" or "Net", **When** the coach writes advice, a review
    or a chat answer, **Then** the wording follows it, and in neither setting does it call a meal
    or a day bad, a cheat or a punishment.
12. **Given** two fully logged days in a row under 70% of the target, **When** the evening summary
    is written, **Then** the coach checks in gently about eating too little and never praises
    it.
13. **Given** a meal has just been logged, **When** the app returns to Today, **Then** no pop-up,
    streak screen, upgrade offer or rating request appears.
14. **Given** advice for dinner on three evenings, **When** the explanations are compared,
    **Then** no sentence is repeated word for word.

---

### User Story 4 - A weekly menu that can be changed three times (Priority: P2)

Each week the user receives a menu for every day, built from Turkish dishes for their calories,
meal times, exclusions and tastes. A menu meal can be logged with one tap. A user who is tired of
the menu can replace it, up to three times a week.

**Why this priority**: explicit owner requirement; it turns the plan into something to cook.

**Independent Test**: open the menu for the reference profile, check day totals and exclusions,
change it three times and confirm a fourth change is refused until Monday.

**Acceptance Scenarios**:

1. **Given** the reference profile, **When** the menu for 28 December to 3 January opens,
   **Then** every day lists the four planned meals and an optional evening snack with dishes and
   calories, every day totals 2,050 kcal within 5%, and no dish contains seafood.
2. **Given** a menu meal, **When** the user opens it, **Then** they see each dish with a
   household portion and calories and a short cooking note from the coach.
3. **Given** a menu meal, **When** the user taps "Menüdeki gibi yedim", **Then** it is logged
   with the menu's values.
4. **Given** two changes are left this week, **When** the user confirms a change, **Then** the
   meals not yet eaten are replaced at the same calories, the meals already logged today stay,
   most main dishes are different from before, and one change is left.
5. **Given** no changes are left, **When** the user opens the menu, **Then** the change button is
   unavailable and the screen says the allowance renews on Monday.
6. **Given** a new week, **When** Monday starts, **Then** a new menu is ready and three changes
   are available; unused changes are not carried over.
7. **Given** the user changes pace, meal times or exclusions, **When** the plan is saved,
   **Then** the remaining days are rebuilt without using a change.
8. **Given** a menu meal, **When** the user taps "Bu yemeği sevmedim, bir daha önerme", **Then**
   that meal is replaced at the same calories, the dish does not appear in later menus, and no
   weekly change is used.
9. **Given** any menu, **When** its ingredients are listed, **Then** they are sold in ordinary
   Turkish supermarkets and include no pork.

---

### User Story 5 - Weekly weigh-in, plan update and review (Priority: P2)

Every Monday the user weighs in. The app compares the result with the plan and offers to keep the
pace, speed up or slow down, each with new calories and a new arrival date. The coach then
reviews the past week and sets one goal for the next. The progress screen shows the journey.

**Why this priority**: explicit owner requirement ("based on weight and the aim within the time
they chose"); the plan must follow reality.

**Independent Test**: enter 90.9 kg on 28 December 2026 for the reference profile and compare the
three options, the progress numbers and the weekly review with the screens.

**Acceptance Scenarios**:

1. **Given** the reference weigh-ins, **When** 90.9 kg is entered on 28 December 2026, **Then**
   the screen shows 0.6 kg less than last week and three options: same pace (2,050 kcal, arrival
   30 May 2027), faster (1,850 kcal, 19 April 2027) and slower (2,325 kcal, 30 October 2027).
2. **Given** an option is saved, **When** Today opens, **Then** the daily target, macros and meal
   budgets follow the new plan.
3. **Given** the week of 21 to 27 December, **When** the weekly review opens, **Then** it shows
   the weight change, average daily calories (2,010), portion adherence (82%, 23 of 28 meals),
   what went well, what was hard and exactly one goal for the new week.
4. **Given** the story day, **When** Progress opens, **Then** it shows 90.9 kg, 1.1 kg lost,
   10.9 kg to go, the weight line against the plan line, "0.3 kg ahead of plan", an 11-day
   streak and the estimated arrival 30 May.
5. **Given** a health condition or a speed that would break a safety limit, **When** the options
   are shown, **Then** "faster" is not offered.
6. **Given** the user has lost more than 1% of body weight per week, and more than one and a
   half times the plan's own rate, for two weeks in a row after the first 14 days (D137),
   **When** the options are shown, **Then** "slower" is preselected with an explanation.
7. **Given** a weigh-in at or below the target weight, **When** it is saved, **Then** the user is
   congratulated and the plan switches to keeping the weight.
8. **Given** the weight history, **When** the user adds or deletes an entry, **Then** progress
   and the plan line update.
9. **Given** a weekly review that shows progress, **When** the user closes it, **Then** the
   store's rating request may appear: at most once in 90 days and never before the first weekly
   review.

---

### User Story 6 - Other ways to log, and the day in detail (Priority: P3)

When a photo is not practical the user can scan a barcode, photograph a nutrition label, search
Turkish foods, reuse saved foods and meals, type a food in by hand or say what they ate. They can
log water and exercise and open a detailed view of the day.

**Why this priority**: parity with Cal AI; needed for complete days but not for the core loop.

**Independent Test**: log one item by each method and check Today and the day detail.

**Acceptance Scenarios**:

1. **Given** a packaged product, **When** its barcode is scanned, **Then** the name, package
   size, calories and macros appear with a quantity control and a one-line comment based on the
   calories left today, and the product can be added to a meal.
2. **Given** an unknown barcode, **When** it is scanned, **Then** the user is offered the label
   photo or manual entry.
3. **Given** the search screen with an empty query, **When** it opens, **Then** the user's
   frequent foods are listed; typing "mercimek" finds "Mercimek çorbası" with its household
   portion and calories.
4. **Given** a food, **When** the user sets a quantity and a meal and taps "Öğüne ekle",
   **Then** it is added to that meal.
5. **Given** the voice screen, **When** the user says "Öğlen bir kase mercimek çorbası ve yarım
   ekmek yedim" and taps "Bitir ve ekle", **Then** both items are added to lunch.
6. **Given** manual entry with a name, portion, calories and macros, **When** "Yemeklerime
   kaydet" is on, **Then** the food is logged and appears under the user's own foods.
7. **Given** water at 1,250 ml, **When** the user adds a glass, **Then** it shows 1,500 of
   2,000 ml.
8. **Given** a 30-minute moderate walk, **When** it is saved, **Then** about 170 kcal is recorded
   for the reference profile and the daily target does not change.
9. **Given** a day with logs, **When** the day detail opens, **Then** it shows a health score out
   of 10 with one tip, fibre, sugar and sodium against their goals, water and movement.
10. **Given** a search for a dish that is not in the food list, **When** nothing is found,
    **Then** the app offers to estimate its calories from the name; the result is marked as an
    estimate and can be corrected.
11. **Given** the add sheet, **When** it opens, **Then** the meals the user most often eats at
    this time of day are listed and one tap logs one of them.
12. **Given** manual entry, **When** only a name and calories are filled in, **Then** the food can
    be logged.

---

### User Story 7 - Free trial and subscription (Priority: P3)

After creating an account the user starts a free trial. They can see their subscription, switch
to yearly, restore a purchase and cancel.

**Why this priority**: required to launch and earn revenue, not required to demonstrate stories
1 to 6. It is launch-blocking.

**Independent Test**: with store test accounts, start a trial, restore it on a second device, let
it expire and confirm the AI features lock while history stays readable.

**Acceptance Scenarios**:

1. **Given** the user has logged their first free plate advice, **When** the trial screen
   appears, **Then** it shows both plans with the full amount and period of each, says that
   nothing is charged today, names the date of the first charge and the reminder two days before
   it, and offers "Şimdi değil" and "Satın alımı geri yükle".
2. **Given** an active trial, **When** the subscription screen opens, **Then** it shows the plan,
   the date the trial ends, and the options to switch to yearly, restore and cancel.
3. **Given** the cancel dialog, **When** the user confirms, **Then** they are taken to the
   store's own subscription page; the app says access continues until the end date and data is
   kept.
4. **Given** no active trial or subscription, **When** the user tries to photograph a plate, chat
   or change the menu, **Then** the trial screen is shown; their history remains readable and
   they can still export or delete their data.
5. **Given** a trial that ends in two days, **When** that day comes, **Then** the user is
   reminded, as the trial screen promised.
6. **Given** "Şimdi değil", **When** Today opens, **Then** logging by search, barcode and
   manual entry, history and progress work, and one card offers the trial; no pop-up repeats
   the offer.
7. **Given** a cancelled subscription, **When** the subscription screen opens, **Then** it names
   the date until which everything stays open and says no further charge follows.
8. **Given** the store cannot confirm a subscription that was active, **When** the user opens
   the app, **Then** they keep full access for 72 hours and are told so without being asked to
   pay.
9. **Given** the user asks how to get a refund, **When** the refund sheet opens, **Then** it says
   that the store decides, shows the steps and promises nothing.
10. **Given** an account with a subscription, **When** the user asks to delete the account,
    **Then** they are warned that deleting does not stop the subscription and are offered the
    cancellation first.
11. **Given** any screen, **When** a price for a yearly plan is shown, **Then** the yearly amount
    is the figure shown; a monthly equivalent never stands in its place.
12. **Given** the reference plan (0.5 kg a week), **When** the guarantee screen opens before
    purchase, **Then** it says: log meals on at least 24 of 30 days, weigh in every week, and if
    less than 1.1 kg is lost (half of the 2.1 kg the plan predicts) the first payment is refunded.
13. **Given** day 12 of the period with 11 days logged, weigh-ins in both weeks and 1.1 kg lost,
    **When** the guarantee status opens, **Then** it shows these three figures against their
    targets and says the plan is working; the claim button is not yet available.
14. **Given** day 30 with the user's part done and 0.4 kg lost, **When** the user claims, **Then**
    they are told the first payment of 849.99 TL will be refunded, that the store is asked first
    and that the publisher pays directly within 14 days if the store refuses; nothing else is
    asked of them. After confirming they see what happens next and a button to switch off
    renewal in the store.
15. **Given** day 30 with 27 days logged, four weigh-ins and 2.3 kg lost, **When** the guarantee
    status opens, **Then** it says the plan worked and the guarantee is closed.
16. **Given** day 30 with 19 days logged and three weigh-ins, **When** the guarantee status opens,
    **Then** it names the two conditions that were not met and offers no claim.

---

### User Story 8 - Profile, settings and privacy (Priority: P3)

The user can review and change everything they told the app, tune reminders and preferences,
switch language, read the privacy notice, manage consents, download their data and delete their
account.

**Why this priority**: required by the stores and by law before launch; day-to-day use needs it
rarely.

**Independent Test**: change height in the profile and see the target recalculated; request an
export and receive the link; delete the account and confirm sign-in no longer finds it.

**Acceptance Scenarios**:

1. **Given** the personal details screen, **When** height, weight or workout frequency changes,
   **Then** the daily target is recalculated and the user is told.
2. **Given** the nutrition goals screen, **When** the user sets calories below their minimum
   intake, **Then** the value is refused with the safety message; "Koçunun önerisine dön"
   restores the calculated targets.
3. **Given** the preferences screen, **When** the user switches to lb and ft, **Then** every
   weight and height is shown in those units.
4. **Given** the language screen, **When** English is chosen, **Then** the app and the
   coach's messages are in English.
5. **Given** the privacy screen, **When** the user asks for their data, **Then** a download link
   is sent to their e-mail address.
6. **Given** the delete dialog, **When** the user confirms, **Then** the plan, meals, photos,
   notes and account are permanently removed and the user returns to the welcome screen.
7. **Given** the privacy screen, **When** the user withdraws health-data consent, **Then** they
   are told the app cannot work without it and are offered account deletion; no health data is
   processed after withdrawal.
8. **Given** the help screen, **When** the user sends a message, **Then** it reaches support
   with their account attached and they are told when to expect an answer; the same screen is
   reachable from sign-in for users who cannot get in.

---

### User Story 9 - Season and weather themes (Priority: P4)

The Today screen changes its look with the season and with the weather in the user's city.

**Why this priority**: owner requirement that adds charm, not function.

**Independent Test**: set each of the four themes by hand and compare with boards 21 and 28 to
30; switch to automatic and check the season and weather line for the chosen city.

**Acceptance Scenarios**:

1. **Given** automatic theme and Istanbul on 28 December with snow at 2°C, **When** Today opens,
   **Then** the winter look is shown and the date line reads "Pazartesi, 28 Aralık · 2° karlı".
2. **Given** the theme screen, **When** the user picks a season by hand, **Then** Today uses it
   until automatic is switched back on.
3. **Given** "Konumumu kullan", **When** the user allows location, **Then** only the city is
   kept; if they refuse, the city list is still available.
4. **Given** rain, or 30°C and above, or a change of season, **When** the next-meal card is
   shown, **Then** its first sentence reflects it (soup on a rainy evening, two more glasses of
   water in the heat, vegetables in season).
5. **Given** any theme, **When** any screen other than Today opens, **Then** it looks the same
   in every theme, and buttons keep their colour everywhere.
6. **Given** "Kar ve yağmur hareket etsin" is off, or the phone asks for reduced motion,
   **When** Today opens, **Then** the weather artwork does not move.

---

### User Story 10 - Ramadan mode (Priority: P4)

A fasting user switches on Ramadan mode; meals become iftar, an evening snack and sahur, timed by
their city.

**Why this priority**: important for Turkey for one month a year.

**Independent Test**: switch it on for Istanbul with the reference profile and check the split.

**Acceptance Scenarios**:

1. **Given** a 2,050 kcal target, **When** Ramadan mode is switched on, **Then** the day is split
   into İftar 900, Ara öğün 350 and Sahur 800 kcal.
2. **Given** Ramadan mode and a city, **When** a day starts, **Then** that day's iftar and imsak
   times for the city are used for meal times and reminders, and there are no meal or water
   reminders during the fast.
3. **Given** Ramadan mode is switched on or off, **When** it is saved, **Then** the remaining
   menu days are rebuilt for the new meal pattern without using a menu change.

---

### User Story 11 - Health data sync (Priority: P4)

With permission, the app reads steps, workouts and weight from the phone's health service.

**Why this priority**: improves accuracy and convenience; everything works without it.

**Independent Test**: grant access on a phone with step data and check the day detail.

**Acceptance Scenarios**:

1. **Given** access is granted, **When** the day detail opens, **Then** it shows the day's steps
   and exercise minutes.
2. **Given** a weight recorded in the health service, **When** the app syncs, **Then** it appears
   once in the weight history.
3. **Given** default preferences, **When** exercise is recorded, **Then** burned calories are not
   added to the daily target; with "Yakılan kaloriyi hedefe ekle" on, they are.
4. **Given** access is refused, **When** the user continues, **Then** nothing else changes.

---

### User Story 12 - Groups (Priority: P5)

Users can join topic groups, read and write short posts, like and comment, and create a private
group for friends through an invite link.

**Why this priority**: Cal AI parity; motivating, but furthest from the core.

**Independent Test**: join a group, post, like and comment from a second account; create a
private group and join it through its link.

**Acceptance Scenarios**:

1. **Given** the groups list, **When** the user taps "Katıl", **Then** they become a member and
   can read and write in the feed.
2. **Given** a post, **When** another member likes or comments, **Then** the counts and the
   comment list update.
3. **Given** "Arkadaşlarınla özel grup kur", **When** a name is entered and the group is
   created, **Then** an invite link is produced and only people with the link can join.
4. **Given** "Kilomu grupta gösterme" is on, **When** others view the user in the group,
   **Then** only their streak and posts are visible.
5. **Given** an offensive post, **When** a member reports it or blocks its author, **Then** the
   report reaches the moderators and the blocked author's content is hidden from that member.

---

### User Story 13 - Home-screen widget and inviting friends (Priority: P5)

A widget shows calories left and the next meal; the user can invite friends with a personal code.

**Why this priority**: Cal AI parity; growth and convenience extras.

**Independent Test**: add the widget and compare it with Today; share the code and redeem it with
a second account.

**Acceptance Scenarios**:

1. **Given** the widget is installed, **When** a meal is logged, **Then** the widget shows the
   new calories left, the next meal's time and budget, and a shortcut to the camera.
2. **Given** the invite screen, **When** the user copies or shares their code, **Then** a friend
   who signs up with it is linked to the user and both receive the configured reward.

---

### Edge Cases

- Shared table: dishes served in the middle for everyone. The user photographs only their own
  plate; the scan tips say so and the fix screen lets them correct amounts.
- Several photos of one meal (soup first, main dish later) are added to the same meal.
- A meal eaten before the advice arrives is still logged; the advice then reads as feedback.
- Meals logged for an earlier time or day update that day's totals, streak and adherence.
- The user travels: days follow the phone's time zone; a day never has more than 24 hours of
  budget.
- The daily energy need is so low that the fastest safe option equals or is slower than the
  balanced one: only the distinct options are shown.
- The target is less than 1 kg away: the plan is to keep the weight.
- Goal "Kilo almak": two paces (about 0.25 and 0.5 kg a week) with a surplus instead of a deficit.
- A menu change is requested late on Sunday: only the meals left that day are replaced.
- A menu cannot be built for the exclusions (for example no meat, no gluten, no lactose and no
  nuts together): the user gets the best possible menu and a note naming the conflict.
- The weigh-in differs from the last one by more than 5 kg: the user is asked to confirm.
- The phone has no connection: Today shows the last known numbers; logging by search still
  works from the foods already on the phone; photos wait in a queue.
- The AI service is slow or unavailable: the user is told within 30 seconds and can log by
  search; nothing is invented.
- The daily cap on AI use is reached: a friendly message explains it and other ways to log
  remain available.
- The user uninstalls and reinstalls: signing in restores everything.
- A user declares a health condition after weeks of use: the plan is recalculated in restricted
  mode at once and the user is told what changed.

## Requirements *(mandatory)*

### Functional Requirements

**Sign-up and plan**

- **FR-001**: At sign-up the app MUST ask what the plan needs: sex (male, female, prefer
  not to say), workouts per week (0-2, 3-5, 6 or more), birth date, height, current weight, goal
  (lose, keep, gain), target weight and health conditions, one question per screen. Since D141 and
  D142 the onboarding asks every question up front: 17 questions, about 3 minutes, with a progress
  bar (a user who follows a dietitian's list skips the goal, target and pace, D153).
- **FR-002**: The app MUST calculate the user's daily energy need from sex, age, height, weight
  and workout frequency with a documented formula.
- **FR-003**: For weight loss the app MUST offer up to three paces: the fastest safe pace, a
  balanced pace of about 0.7 kg a week (recommended and preselected) and a slow pace of about
  0.5 kg a week (D134; with a health condition 0.5 and 0.25), each with days, target date, daily calories and weekly rate.
- **FR-004**: No plan may exceed a daily deficit of 1,000 kcal or go below the minimum daily
  intake for the user. A pace that would break a limit is not offered.
- **FR-005**: The app MUST derive daily protein, carbohydrate and fat targets from the calorie
  target and the target weight with a documented formula.
- **FR-006**: The app MUST refuse a target weight that puts the body mass index under 18.5 and
  MUST show the current and target body mass index.
- **FR-007**: A declared health condition MUST remove the fastest pace and make advice more
  cautious; pregnancy, breastfeeding and a history of eating disorders MUST remove weight-loss
  plans altogether.
- **FR-008**: The app MUST be usable only by people aged 18 or over.
- **FR-009**: Answers MUST stay on the phone until the account is created, and an interrupted
  sign-up MUST resume where it stopped.
- **FR-010**: Users MUST be able to create an account and sign in with Apple (on the iPhone) or
  Google (on both systems); there is no sign-in by e-mail or password (D115). Development builds
  keep a six-digit e-mail code for testing; a release build never shows it.
- **FR-011**: Account creation MUST require acceptance of the terms and privacy policy and a
  separate explicit consent to the processing of health data; marketing consent is optional.
  Each consent is recorded with its date and the version of the text.
- **FR-012**: After account creation the app MUST save the profile and plan.

**Today and plate advice**

- **FR-020**: Today MUST show the date, greeting, streak, calories eaten, left and target, macro
  progress, the next meal with its time and budget, and today's meals.
- **FR-021**: The budget of a meal MUST be the calories left for the day divided over the meals
  still to come in fixed, documented proportions.
- **FR-022**: From a photo the app MUST identify each food and drink, name it in the app
  language, estimate its portion in household units and in grams or millilitres, and give its
  calories, protein, carbohydrate and fat.
- **FR-023**: The advice MUST give a headline verdict, one instruction per item (all, half,
  leave), a recommended total not above the meal budget whenever the plate allows it, the macros
  of the recommended portion, and a short explanation that reflects this user's goal, plan and
  known habits.
- **FR-024**: The advice MUST favour keeping protein and vegetables and reducing bread, rice,
  pastry, sweets and sugary drinks first, and MUST never recommend eating nothing at a main
  meal.
- **FR-025**: The user MUST be able to log the meal as advised or as fully eaten, correct the
  estimate (change an amount, remove or add an item, add a note) and retake the photo.
- **FR-026**: When a logged meal takes the day above target, the app MUST offer recovery
  options: a walk of a calculated length, a reduction of tomorrow's target within the safety
  limits, or no action; the chosen option is applied.
- **FR-027**: The app MUST handle an unrecognisable photo, a photo without food, a lost
  connection (photo kept and analysed later) and a slow or failed analysis with the designed
  screens.
- **FR-028**: The app MUST ask for camera access with an explanation and MUST offer typing the
  meal when access is refused.
- **FR-029**: A logged meal MUST show its items, macros and whether the user ate as advised, and
  MUST be editable, deletable and savable as a favourite.
- **FR-030**: A scan MUST be attached to the planned meal nearest in time that has not been
  logged, or to a snack when none is near.
- **FR-031**: Plate photos MUST be deleted after analysis unless the user has chosen to keep
  them.

**The coach: reminders, chat and memory**

- **FR-040**: The app MUST provide separately switchable reminders: 15 minutes before each meal,
  30 minutes after a meal with no log, the weekly weigh-in (Monday 08:00), the evening summary
  (21:30) and water (every two hours during the day).
- **FR-041**: The app MUST ask for notification permission with an explanation; when it is
  refused, the same messages still appear in the chat.
- **FR-042**: The user MUST be able to ask the coach anything about eating in a chat and
  receive answers that use their profile, plan, today's log, recent weeks, notes and declared
  conditions.
- **FR-043**: The chat MUST show the coach's own messages of the day (morning greeting with
  the target and the menu breakfast, the pre-meal message with calories left and the budget) and
  MUST be able to offer a shortcut to the camera.
- **FR-044**: At least once a week the coach MUST review the user's logs and record what it
  noticed (each pattern with the count and period it is based on) and what it changed because of
  it.
- **FR-045**: The user MUST be able to see every note and delete any of them; a deleted note is
  no longer used and is not recreated for 30 days.
- **FR-046**: Plate advice, menus, reviews and chat answers MUST take the notes into account, so
  that two users with the same plate can receive different advice.
- **FR-047**: After two days without a logged meal the app MUST send one nudge, at most one
  every two days, and reduce to one a week after three unanswered nudges.
- **FR-048**: The coach MUST refuse to diagnose, to dose medicines or supplements and to
  support extreme diets, MUST point to professional help when a user signals an eating disorder
  or an emergency, and MUST never state a calorie target or budget other than the calculated
  one.

**Weekly menu**

- **FR-050**: The app MUST provide a menu for each week, Monday to Sunday, with every planned
  meal and one optional evening snack per day, using Turkish dishes with household portions and
  calories.
- **FR-051**: Each menu day MUST total the daily target within 5%, reach at least 90% of the
  protein target, contain nothing the user excluded, avoid repeating a main dish more than twice
  a week and prefer produce in season.
- **FR-052**: A menu meal MUST show its dishes, portions, calories and a cooking note, and MUST
  be loggable with one tap or through a plate photo.
- **FR-053**: The user MUST be able to replace the menu up to three times in a calendar week.
  A replacement changes only meals not yet logged, keeps the calories, and differs from the
  replaced menu in most main dishes. The number of changes left is always visible.
- **FR-054**: The allowance MUST reset on Monday; unused changes are lost.
- **FR-055**: The next week's menu MUST be ready before Monday morning.
- **FR-056**: A change of pace, target, meal times, exclusions or Ramadan mode MUST rebuild the
  remaining days without using a change.

**Weigh-in, review and progress**

- **FR-060**: The user MUST be able to record their weight on any day (one value per day, to one
  decimal) and is prompted weekly.
- **FR-061**: After a weigh-in the app MUST show the change since the previous week and offer to
  keep the pace, speed up or slow down, each with daily calories and arrival date; options that
  break a safety limit are not offered.
- **FR-062**: Saving a weigh-in MUST recalculate the energy need, targets and meal budgets.
- **FR-063**: Each week the coach MUST produce a review of the previous Monday to Sunday:
  weight change, average daily calories, portion adherence, up to two things that went well, up
  to two that were hard and exactly one goal for the new week.
- **FR-064**: Progress MUST show current weight, weight lost, weight to go, the weight line
  against the plan line, the distance ahead of or behind the plan, the estimated arrival date,
  the streak and the weight history.
- **FR-065**: The streak MUST count consecutive days with at least one logged meal. Six badges
  MUST be awarded by fixed rules: first plate, 7-day streak, first kilogram, 30-day streak,
  5 kilograms lost and "Porsiyon ustası" (ate as advised at 20 photographed meals whose advice
  reduced a portion).
- **FR-066**: Reaching the target weight MUST switch the plan to keeping the weight.
- **FR-067**: A loss of more than 1% of body weight per week and more than one and a half times
  the plan's own weekly rate, for two consecutive weeks that both begin after the first 14 days
  of dieting (D137), MUST
  preselect the slower pace with an explanation.

**Other logging and day detail**

- **FR-070**: The user MUST be able to log packaged products by barcode, with quantity, and fall
  back to a nutrition-label photo or manual entry for unknown products.
- **FR-071**: The user MUST be able to search a list of Turkish foods with household portions,
  see their frequent foods first, and browse their own foods, saved meals and saved products.
- **FR-072**: The user MUST be able to add a food by hand (name, portion, calories, macros) and
  keep it for reuse.
- **FR-073**: The user MUST be able to say what they ate and have it turned into logged items.
- **FR-074**: The user MUST be able to log water by glass (250 ml) or bottle (500 ml) against a
  daily goal of 2,000 ml, raised on hot days.
- **FR-075**: The user MUST be able to log exercise by type, duration and intensity and see the
  estimated calories burned; these are not added to the daily target unless the user turns that
  preference on.
- **FR-076**: The day detail MUST show a health score out of 10 with one tip, fibre, sugar and
  sodium against goals, water and movement.

**Subscription**

- **FR-080**: The app MUST offer a free trial followed by a monthly or yearly subscription sold
  through the phone's store. Trial length and prices are configuration values.
- **FR-081**: Without an active trial or subscription, photo advice (after the first free one),
  chat, menus and reminders MUST be locked; logging by search, barcode and manual entry, history,
  progress, export and deletion MUST stay available.
- **FR-082**: The user MUST be able to see their subscription status and end date, switch to
  yearly, restore a purchase and reach the store's cancellation page.
- **FR-083**: The user MUST be reminded two days before the first charge.

**Profile, settings and privacy**

- **FR-090**: The user MUST be able to view and change every answer given at sign-up; changes
  that affect the plan recalculate it and say so.
- **FR-091**: The user MAY override calorie and macro targets within the safety limits and MUST
  be able to return to the calculated values.
- **FR-092**: Preferences MUST include units (kg and cm, or lb and ft), adding burned calories
  to the target (off by default), keeping plate photos (off by default) and showing the health
  score (on by default).
- **FR-093**: The app MUST be available in Turkish (default), English and German, and the
  coach MUST answer in the chosen language.
- **FR-094**: The user MUST be able to read the privacy notice, see and withdraw each consent,
  receive an export of their data by e-mail, sign out, and delete their account with all data.

**Themes, Ramadan, health data, groups, widget, invitations**

- **FR-100**: Today MUST have four seasonal looks chosen automatically from the date and the
  weather in the user's city, or by hand; everything else looks the same in every theme.
- **FR-101**: The city MUST be chosen from a list or derived once from the phone's approximate
  location; only the city is kept.
- **FR-102**: Weather artwork MUST stop moving when the user switches it off or the phone asks
  for reduced motion.
- **FR-110**: Ramadan mode MUST replace the meal pattern with iftar, an evening snack and sahur
  in fixed proportions, timed daily by the user's city, and MUST silence daytime meal and water
  reminders.
- **FR-120**: With permission the app MUST read steps, workouts and weight from the phone's
  health service and MAY write logged meals to it.
- **FR-130**: Users MUST be able to join and leave public groups, post, like and comment, create
  a private group joined by invite link, hide their weight from groups, report content, block
  other users and remove a block.
- **FR-140**: A home-screen widget MUST show calories left, the next meal's time and budget and
  a shortcut to the camera.
- **FR-141**: Each user MUST have an invite code to copy or share; a friend who joins with it is
  linked to the user and both receive the configured reward.

**Across the app**

- **FR-150**: Without a connection the app MUST show the designed offline screen, keep photos
  for later analysis and show the last known Today.
- **FR-151**: Numbers, dates and units MUST follow the chosen language's conventions.
- **FR-152**: Every control MUST have a label for screen readers, text MUST respect the phone's
  text size setting, and motion MUST respect the reduced-motion setting.
- **FR-153**: The service MUST limit each user's daily use of AI features to a fair-use cap and
  explain the limit when it is reached.

**Added after the competitor study** (see `research/top5-complaints.md`)

- **FR-160**: Before the first question the welcome screen MUST state the number of questions
  (17) and the time they take (about 3 minutes), that the first plate advice is free, the trial
  length and the price after it (D142).
- **FR-161**: Menu exclusions, meal times, reminders, obstacles and health data MUST each be
  asked once, in the onboarding before the plan (D141, D142), and MUST be skippable: "Her şeyi
  yerim", the default meal times, no obstacle and "Şimdi değil" are the skip. Each stays
  changeable later from the profile or the coach's notes. Until answered, defaults apply:
  no exclusions, meals at 08:00, 13:00, 16:30 and 19:30, reminders off.
- **FR-162**: Every new account MUST receive its first plate advice free, labelled as free,
  before any payment screen.
- **FR-163**: Before a purchase the trial screen MUST show each plan's full amount and billing
  period, the date of the first charge and that nothing is charged today. A yearly plan MUST
  never be presented by a monthly figure.
- **FR-164**: One subscription MUST include every feature. There is no second level, no paid
  extra and no advertising.
- **FR-165**: A cancelled subscription MUST stay fully usable until the end of the period paid
  for, and the subscription screen MUST name that date.
- **FR-166**: When the store cannot confirm a subscription that was active, the user MUST keep
  full access for 72 hours and be told without being blocked.
- **FR-167**: The app MUST explain how to ask the store for a refund. Outside the result
  guarantee (FR-183) it MUST NOT promise one.
- **FR-168**: Deleting an account that has a subscription MUST warn that the subscription is
  cancelled separately and offer that step first.
- **FR-169**: When a detail that changes the advice cannot be seen in the photo, the app MAY ask
  at most one one-tap question before the advice (D138; two before); it MUST be skippable.
- **FR-170**: A correction the user makes to a recognised dish MUST be remembered and used the
  next time that dish is photographed.
- **FR-171**: Analysing the same photo twice MUST give the same items and calories.
- **FR-172**: When a search finds nothing, the app MUST offer an estimate from the dish name,
  marked as an estimate and editable.
- **FR-173**: A meal the user often eats at this time of day MUST be loggable in at most two taps
  from Today, and manual entry MUST need only a name and calories.
- **FR-174**: The user MUST be able to choose how the coach speaks (gentle or direct). In
  both settings it MUST NOT grade a meal or a day with words such as bad, cheat or punishment,
  and MUST NOT repeat a sentence for the same meal within three days.
- **FR-175**: After two fully logged days in a row under 70% of the target, the coach MUST
  check in about eating too little.
- **FR-176**: Nothing MUST interrupt the user after logging: no pop-up, streak screen or upgrade
  offer. Subscribers MUST never be shown an upgrade offer.
- **FR-177**: The store's rating request MAY be shown at most once in 90 days, only after a
  weekly review that shows progress, and never before the first weekly review.
- **FR-178**: On a menu meal the user MUST be able to say "do not suggest this again"; the meal
  is replaced once without using a weekly change and the dish is left out of later menus.
- **FR-179**: Menus MUST use ingredients sold in ordinary Turkish supermarkets and MUST NOT
  include pork.
- **FR-180**: The user MUST be able to write to support from the profile and from the sign-in
  screen, and MUST be told when to expect an answer.
- **FR-181**: A release MUST NOT remove or move a daily action (logging, quick entry, weigh-in)
  without keeping the old path for one more release.
- **FR-182**: For users who declared a history of eating disorders, the health score MUST be
  hidden and calorie figures MUST NOT be accompanied by praise for eating less.

**Decided on 17 December 2026**

- **FR-183**: Result guarantee. A subscriber who, in the first 30 days of the subscription
  (counted from the day the trial starts), logged meals on at least 24 days and weighed in every
  week, and whose weight changed by less than half of what the plan predicted, MUST be refunded
  the first payment in full when they ask between day 30 and day 45.
- **FR-184**: The app MUST state the guarantee's conditions before purchase and MUST show the
  user's standing against them at any time afterwards, computed from the user's own records, in
  one of five states: running, refund can be claimed, refund requested, plan worked, conditions
  not met.
- **FR-185**: A claim that meets the conditions MUST be honoured without further questions. The
  store is asked to refund first; if it has not done so within 14 days, the publisher pays the
  user directly. Bank details are asked for by e-mail only in that case and are never stored in
  the app. A claim ends access to the paid features, and the user is told to switch off renewal
  in the store.
- **FR-186**: The app, the coach's messages and the food list MUST be complete in Turkish,
  English and German at launch.

### Key Entities *(include if feature involves data)*

- **User profile**: one person's answers: name, sex, birth date, height, workout frequency,
  goal, target weight, obstacles, exclusions, language, units, city.
- **Health condition**: a condition the user declared; switches on restricted mode.
- **Consent**: what the user agreed to, when, and which text version; can be withdrawn.
- **Plan**: the chosen pace with daily calories, macros, start date and target date; a user has
  one active plan and a history of earlier ones.
- **Meal schedule**: the user's planned meals and their times; has a Ramadan variant.
- **Meal**: something eaten at a time on a day, in a meal slot, with its source (photo, menu,
  barcode, search, manual, voice), what was advised and what was eaten.
- **Meal item**: one food in a meal with portion, calories and nutrients, and the share eaten.
- **Food**: an entry in the food list: a Turkish dish, a packaged product or a user's own food,
  with household portion and nutrients per portion.
- **Saved meal**: a named set of items the user reuses.
- **Weekly menu**: the menu for one week; has menu meals; records how many changes were used.
- **Weigh-in**: a weight on a date.
- **Weekly review**: the coach's summary and goal for one week.
- **Coach note**: something the coach knows about a user: an observed pattern with its
  evidence, a preference, or an action taken; visible to and deletable by the user.
- **Chat message**: a message between the user and the coach.
- **Reminder settings**: which reminders are on and their times.
- **Water log**, **Exercise log**, **Activity day**: water drunk, exercise entered by hand, and
  steps and exercise read from the health service.
- **Day adjustment**: a change to one day's target after overeating.
- **Subscription**: trial or paid status and end date.
- **Group**, **Membership**, **Post**, **Comment**, **Like**, **Report**, **Block**: community.
- **Invite**: a code and who joined with it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user gets from the welcome screen to their plan in about 3 minutes, answering
  at most 17 questions (D141, D142); the interstitial screens between them need one tap each.
- **SC-002**: For the reference profile, every number on the screens (pace options, dates,
  targets, macros, meal budgets, weigh-in options, progress) is reproduced exactly.
- **SC-003**: No plan, target or budget ever breaks a safety limit, verified automatically over
  at least 10,000 generated profiles.
- **SC-004**: 90% of plate photos return advice within 10 seconds on an ordinary mobile
  connection.
- **SC-005**: On a test set of at least 150 photos of common Turkish dishes with weighed
  portions, at least 85% of items are named correctly and the plate's calories are within 25% of
  the weighed value for at least 75% of plates. These are starting targets, to be revised after
  the first measurement.
- **SC-006**: In 100% of advice shown, the recommended total is not above the meal budget unless
  the plate's smallest sensible portion already exceeds it, and that case is stated to the user.
- **SC-007**: Given the same plate photo, users with different budgets receive different
  recommended totals in 100% of test pairs.
- **SC-008**: 95% of meal reminders arrive within one minute of their scheduled time.
- **SC-009**: A menu change is ready within 30 seconds; 100% of menus respect exclusions and the
  5% calorie tolerance; a fourth change in a week is refused in 100% of attempts.
- **SC-010**: A user can delete their account and all data in under 1 minute, and afterwards
  none of it can be retrieved through the app.
- **SC-011**: In the first month after launch, at least 40% of trial users log two or more meals
  a day during their first week, and at least 60% of weekly weigh-in reminders lead to a
  weigh-in. These are starting targets.
- **SC-012**: No user can read another user's profile, meals, weight, notes or chat, verified by
  automated tests for every stored data type.
- **SC-013**: The same photo analysed twice gives the same result in 100% of cases; two photos of
  the same plate give calories within 10% of each other in at least 90% of cases.
- **SC-014**: A meal the user eats often can be logged from Today in two taps or fewer.
- **SC-015**: In 100% of purchases the amount and date of the first charge were on the screen
  before the store's own sheet opened.

## Assumptions

- The app is for adults in Turkey who own an iPhone or an Android phone with a camera and a
  mobile connection. Tablets and web are out of scope for the first release.
- The screens were drawn with iPhone conventions. Android shows the same screens with its own
  system dialogs for permissions, sign-in, sharing and purchases.
- Sign-in sheets, purchase sheets, the share sheet and the store's subscription page belong to
  the phone's system and are not drawn.
- Calorie estimates from photos are approximations; the app says so and lets the user correct
  them.
- The energy formula, the pace definitions, the meal proportions and the safety parameters are
  those listed in [contracts/rules.md](./contracts/rules.md). They reproduce the approved
  screens and need a registered dietitian's sign-off before launch.
- The minimum daily intake is 1,500 kcal for men (as on the screens) and 1,200 kcal for women;
  1,500 kcal applies when sex is not given.
- A week runs Monday to Sunday in the user's time zone. The menu allowance, the weekly review
  and the weigh-in reminder follow it.
- Menu changes replace the whole remaining week. A single meal is replaced only when the user
  says they do not want that dish again.
- The four planned meals count for portion adherence; the optional evening snack does not.
- Burned calories are not added back to the daily target by default.
- Deleting an account removes the data from the live service at once; backups expire within
  30 days.
- The food list starts with about 300 Turkish dishes and common staples. Its source and licence
  must be settled before launch.
- Groups launch with a small fixed set of public groups run by the owner; moderation is done by
  the owner's team.

### Open decisions for the owner

These do not block planning because each is a configuration value or a text, but they block
launch.

1. **Trademark search** for the name "Dilim AI" (no app with that name was found on either store
   on 17 December 2026; the trademark register was not checked).
2. **The persona's title**: decided under D156 (D159): the AI is a "beslenme koçu" and never a
   "diyetisyen", a protected title; until a lawyer says otherwise.
3. **Trial length, invite reward and support answer time**: still placeholders on the screens.
   Prices are decided: 849.99 TL a year and 149.99 TL a month, a little under the 1,000 TL a year
   that competitors charge.
4. **Legal texts**: terms, privacy policy, KVKK notice and consent wording, including transfer
   of data abroad.
5. **Real food photographs** for the welcome screen and store pages; the screens use drawings.
6. Decided on 17 December 2026: nine sign-up questions, the first plate free, a trial screen that
   shows the full price and date, and free tracking by hand without a subscription.

### Decided on 17 December 2026

- **Name**: Dilim AI.
- **Languages at launch**: Turkish, English and German. This is about language, not markets:
  whether the app is also sold outside Turkey (prices in other currencies, EU data-protection
  law) is not decided.
- **Prices**: 849.99 TL a year, 149.99 TL a month.
- **Result guarantee**: as in FR-183 to FR-185. Its wording and the direct refund need the
  lawyer's review together with the other legal texts.
- **Publisher**: the owner as a person, not a company.
- **Food list**: built in `data/foods/` from recipes and USDA data; it still needs a
  registered dietitian's review.
- **Source control**: a private repository on the owner's personal GitHub account; every piece
  of work is committed and pushed.

### States added to the design

Writing this specification exposed sixteen states that had no board. They were drawn on
17 December 2026 in the same style and approved by the owner the same day.

| Board | State | Story | Requirement |
|---|---|---|---|
| 84 | Pace screen without the fastest option, with the reason, for a declared health condition | 1 | FR-004, FR-007 |
| 85 | No weight-loss plan: pregnancy or breastfeeding | 1 | FR-007 |
| 86 | No weight-loss plan: history of eating disorders | 1 | FR-007 |
| 87 | Pace screen for "Kilo almak" (two options) | 1 | FR-003 |
| 88 | Under 18 | 1 | FR-008 |
| 89 | Plan ready for "Kilomu korumak" | 1 | FR-003 |
| 90 | Daily limit of plate photos reached | 2 | FR-153 |
| 91 | Weekly menu with all three changes used | 4 | FR-053, FR-054 |
| 92 | Weekly menu being prepared | 4 | FR-053 |
| 93 | Target weight reached | 5 | FR-066 |
| 94 | Popup: confirm a weight that differs by more than 5 kg | 5 | Edge case |
| 95 | Popup: options on a post or comment | 12 | FR-130 |
| 96 | Report content | 12 | FR-130 |
| 97 | Popup: block a user | 12 | FR-130 |
| 98 | Blocked users, with unblock | 12 | FR-130 |
| 99 | Popup: withdraw health-data consent | 8 | FR-094 |

Boards 84, 87, 89 and 93 show numbers. They follow the same rules as the approved boards and are
checked by `contracts/rules_check.py`.

### Changes after the competitor study

Drawn on 17 December 2026 in response to `research/top5-complaints.md` and approved by the owner
the same day. Section 6 of that report maps each complaint to the change.

| Board | Change | Story | Requirement |
|---|---|---|---|
| 01 | Welcome says: 17 questions, about 3 minutes, first plate free, trial length and yearly price (D142) | 1 | FR-160 |
| 02 to 10, 141 to 153 | Sign-up is the new onboarding (D141): every question is asked up front, with a progress bar that follows | 1 | FR-001 |
| 11, 12, 13, 14, 15 | Part of the onboarding again (D141, D142): obstacles, exclusions, meal times, health data, reminders; opened from the profile or the notes they return there | 1, 3, 4, 11 | FR-161 |
| 16, 17 | Retired: the summary and the waiting screen (kept in `design/screens-before-redesign/`) | 1 | FR-001 |
| 19, 72, 27 | The account leads to the first plate, which is free | 2 | FR-162 |
| 20 | Trial screen redrawn: both plans with full amounts, the three dates, "Şimdi değil" | 7 | FR-163, FR-164 |
| 62, 81, 79 | Subscription shows the amount and date, a refund row and the cancelled state; deleting an account warns about the subscription | 7 | FR-165, FR-167, FR-168 |
| 33 | "Bu yemeği sevmedim, bir daha önerme" | 4 | FR-178 |
| 39, 50 | Frequent meals with one tap on the add sheet; manual entry needs only a name and calories | 6 | FR-173 |
| 42 | Says corrections are remembered | 2 | FR-170 |
| 59 | "Koçum benimle nasıl konuşsun?" (Yumuşak, Net) | 3 | FR-174 |
| 26, 55, 70 | Links to obstacles, health data, and help | 3, 8 | FR-161, FR-180 |
| 100 | New: quick questions before the advice | 2 | FR-169 |
| 101 | New: search with no result, estimate from the name | 6 | FR-172 |
| 102 | New: Today without a trial or subscription | 7 | FR-081 |
| 103 | New: "Sohbet robotu cevap verir. Dilim AI takip eder." | 7 | FR-163 |
| 104, 105, 106 | New: subscription cancelled, how to ask for a refund, subscription cannot be verified | 7 | FR-165 to FR-167 |
| 107 | New: help and support | 8 | FR-180 |
| 108 | New: the store's rating request | 5 | FR-177 |
| all | Renamed from the working name to Dilim AI | all | none |
| 01, 20, 62 | Prices filled in (849.99 TL a year, 149.99 TL a month); the result guarantee is named | 1, 7 | FR-163, FR-184 |
| 105 | Refund sheet points to the result guarantee | 7 | FR-167 |
| 65 | The data controller is a person, not a company | 8 | FR-094 |
| 109, 110, 111 | New: the result guarantee, its status, and the claim popup | 7 | FR-183 to FR-185 |
| 112, 113, 114, 115 | New: the other states of the guarantee status (can be claimed, requested, plan worked, conditions not met) | 7 | FR-184, FR-185 |
| 44, 116, 117 | Found during the build: editing and deleting a logged meal had no board. 116 is the edit view, 117 the delete confirmation; 44's "Düzenle" opens 116 | 2 | FR-029 |
