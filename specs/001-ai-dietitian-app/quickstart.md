# Quickstart: run and validate Dilim AI

How to run the project on one machine and prove each user story works. Details of tables and
functions are in [data-model.md](./data-model.md) and [contracts/](./contracts/); this file does
not repeat them.

## Prerequisites

- Node 20 or newer, Docker (for the local Supabase stack), the Supabase CLI, Deno (for function
  tests), Python 3 (for the rules check)
- Xcode with an iPhone simulator or a connected iPhone; Android Studio for Android
- An Anthropic API key for anything that calls the model; store test accounts for scenario US7

## Setup

```sh
# 1. The rules contract, before anything else
python3 specs/001-ai-dietitian-app/contracts/rules_check.py

# 2. Backend
cp supabase/functions/.env.example supabase/functions/.env    # fill in the keys
supabase start
python3 data/foods/build_foods.py                             # the food list, checked
supabase db reset                                             # migrations and seed foods
supabase functions serve --env-file supabase/functions/.env

# 3. Tests
deno test -A supabase/functions/_shared/                      # rules, context, statistics, menu checks
deno test -A --config supabase/functions/deno.json supabase/tests/    # row-level security and functions

# 4. App
cd mobile
cp .env.example .env                                          # local Supabase URL and key
npm install
npx expo run:ios                                              # or: npx expo run:android
```

Keys: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` for the app;
`ANTHROPIC_API_KEY`, `EXPO_ACCESS_TOKEN`, `CRON_SECRET`, `STORE_WEBHOOK_SECRET`, the e-mail
sender's key and the weather provider's key for the functions.

Expected: the rules check prints "all design numbers reproduced"; every test passes; the app
opens on the welcome screen in the brand style.

## The reference user

`supabase/tests/fixtures/reference.ts` creates the reference user of [spec.md](./spec.md) in the
local database: the profile, the plan started on 17 December 2026, six weigh-ins and the three
meals of the story day. Functions take the local date and time from the request, so the story
day can be replayed on any date.

```sh
deno run -A --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts    # prints the e-mail address and a code
```

## Validation scenarios

Each scenario is the independent test of one story. A story passes when its scenario passes and
its screens match their boards.

### US1: a personal plan at sign-up

1. Start the app fresh. The welcome screen states 9 questions, about 2 minutes, the free first
   plate, the trial length and the yearly price. Answer: male, 0-2 workouts, 14 March 1996, 178 cm, 92.0 kg, lose weight,
   80.0 kg, no health condition. (Set the phone's date to 17 December 2026 to match the dates.)
2. Check the target weight screen (12 kg; 29.0 to 25.2) and the pace screen against the table in
   contracts/rules.md, `paceOptions`.
3. Choose Dengeli: the plan follows at once (2,050 kcal; 140, 220, 68 g; 3 June 2027), with no
   further question.
4. Try to create the account without the two required boxes: not possible. Tick them, sign up.
5. After sign-up Today offers the first plate free. Open the menu tab: the exclusions question
   appears once. Delete the app, reinstall, sign in: the plan is there.
6. Repeat step 1 with diabetes selected: the fastest pace is missing. Repeat with a 2010 birth
   date: the app stops.

### US2: plate advice

1. Sign in as the reference user with the story day's local time (19:34).
2. Today shows 1,280 eaten, 770 left, dinner budget 650.
3. Photograph the reference plate (or send the fixture photo through the test build's picker).
   The advice lists five items, recommends 585 of 850 kcal, leaves the lavaş and halves the
   bulgur.
4. Tap "Önerilen kadar yedim": Today shows 1,865 eaten and 185 left.
5. Replay and tap "Hepsini yedim": 2,130 eaten, 80 over, three recovery options with a 20-minute
   walk and 1,970 kcal tomorrow.
6. With a new account and no trial, photograph a plate: full advice, marked as free; after
   logging it the trial screen appears with both plans, the full amounts and the three dates.
7. Photograph a plate of rice where the fat cannot be seen: at most two one-tap questions come
   before the advice. Correct a dish name, log it, photograph the same dish again: your name and
   values are used. Send the same photo twice: identical result.
8. Send a black photo: the failure screen. Switch the phone to flight mode and take a photo: the
   offline message; switch back: the advice arrives.

### US3: the dietitian

1. Set the dinner time to 20 minutes from now: the reminder arrives 15 minutes before it; log
   nothing and the missed-meal question follows 30 minutes after the meal time.
2. In the chat write "Akşam dışarıdayım, kebapçıya gidiyoruz": the answer is in Turkish, fits
   770 kcal left and a 650 kcal budget, and offers the camera.
3. Ask for a medicine dose: it declines that part and stays helpful.
4. Run the review for the reference user: "Hakkında bildiklerim" lists the dinner pattern with
   its count. Delete it; run the review again: it does not return.
5. Run `evals/advice`: the same plates give different totals for different budgets.

### US4: the weekly menu

1. Open the menu: seven days, four meals and an evening snack, each day about 2,050 kcal, no
   seafood.
2. Open a meal and tap "Menüdeki gibi yedim": it appears on Today.
3. Change the menu three times: the count goes 3, 2, 1, 0; logged meals stay; a fourth change is
   not possible and the renewal date is shown.

### US5: weigh-in and review

1. Enter 90.9 kg on the story day: three options as in contracts/rules.md, `weighInOptions`.
2. Save "Hızlan": Today's target becomes 1,850 kcal and the menu is rebuilt.
3. Open the weekly review and Progress: values as on boards 34 and 36.

### US6: other logging

Log one item each by barcode, label photo, search, saved meal, manual entry and voice; add a
glass of water and a 30-minute moderate walk (about 170 kcal). Today and the day detail show all
of them.

### US7: subscription

With a store test account: check that the trial screen shows the full amount of each plan, the
date of the first charge and "Şimdi değil". Start the trial, restore it on a second device,
cancel it (the subscription screen names the date until which it stays open), expire it. Photo
advice, chat and menu changes then open the trial screen; logging by search and manual entry,
history, export and deletion still work. Block the store's servers for an active subscriber:
access continues and the notice of board 106 appears.

Result guarantee: from the trial screen open the guarantee and compare with board 109. As the
reference user on the story day the status shows day 12, 11 of 24 days, 2 of 4 weeks and
1.1 kg against a limit of 1.1 kg (board 110), and no claim is possible. With the test clock on
day 30 and a last weigh-in of 91.6 kg, the claim opens (board 112); claim it: `guarantee_claims`
has one row, the paid features are locked and board 113 shows. Claiming again changes nothing.

### US8: profile and privacy

Change height: the target is recalculated. Set calories to 1,200 on the reference user: refused.
Request the export: the e-mail arrives with a working link. Delete the account: sign-in fails
afterwards and the database holds no row for the user.

### US9 to US13

| Story | Check |
|---|---|
| US9 themes | pick each season by hand and compare with boards 21 and 28 to 30; automatic mode shows the city's weather line |
| US10 Ramadan mode | switch it on at 2,050 kcal: 900, 350 and 800; reminders move to iftar and sahur |
| US11 health data | grant access on a phone with step data: the day detail shows steps; a health weight appears once in the history |
| US12 groups | with two accounts: join, post, like, comment, report, block; a private group is joined only through its link |
| US13 widget and invitations | the widget follows Today after a meal is logged; a second account signs up with the code and is linked |

## Evaluations

```sh
deno run -A evals/run.ts plates --model claude-opus-5-5       # costs money: ask the owner first
```

Results are appended to `evals/RESULTS.md`. A prompt or model change is merged only with them.
