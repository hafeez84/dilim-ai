# s10-server: story 10 on the server (T144 times + Ramadan mode)

## Done
- read brief, constitution, HARNESS, decisions
- T144 STOPPED (do not retry): first and only request, 2026-12-18T12:54:40Z,
  `curl -A "DilimAI-imsakiye/1.0 (one-time read of the official Ramadan 2027 imsak and iftar times, one page at a time)" https://namazvakitleri.diyanet.gov.tr/robots.txt`
  → HTTP 200 with a WAF block page: "İsteğiniz güvenlik kurallarına takılmıştır." (Transaction ID 6544017-PPE2;
  asks to mail destek@diyanet.gov.tr with the ID and IP). = block → stopped per the rules; no second request,
  no other UA, no other Diyanet host. CSV NOT created. Dates / publication status not read at the source.
- Secondary only (one web search, news citing Diyanet's 2027 "dini günler" calendar, announced ~24 Aug 2026):
  Ramadan starts Mon 8 Feb 2027 (first sahur night 7→8 Feb), arefe Mon 8 Mar 2027, bayram Tue 9 Mar 2027
  → fasting days 8 Feb..8 Mar 2027 (29 days). Kadir gecesi 4→5 Mar. NOT verified at Diyanet.
  Sources: evrensel.net/haber/5997565, cnnturk.com/...-3447415, milligazete.com.tr (several).
- D78 from coordinator (fasting day = calendar day: sahur, iftar, evening snack; times imsak-45 / iftar / iftar+120;
  slot rule; stand-ins 05:30/18:30; serving slots).
- rules.ts: RamadanSlot, RamadanTimes, RAMADAN_DAY, ramadanMealTimes, openRamadanSlots, chooseRamadanSlot,
  servedIn, PARAMS.ramadan* ; tests in rules.test.ts (42 pass). Names sent to coordinator (SendMessage main).
  Coordinator answered: an entry before imsak+30 is ALWAYS sahur (done, test adjusted; 2nd sahur budget
  after 800 = 490 = 1250×39/100). T144 stays stopped; no further Diyanet requests; table empty, no CSV.

- context.ts (Ramadan next_meal, ramadanTimesOf, summarize per-day pattern, slot vs mode → HttpError invalid) + tests
- templates slotTitle(slot, lang, ramadan) + test; meal-advice slot MealSlot, text slot ignored in Ramadan + test
- fixture option `ramadan` (+ RAMADAN_DATE, RAMADAN_TIMES, RAMADAN_SAHUR) + fixtures.test.ts test
- menuCheck servedIn/ramadan, prompts/menu.ts ramadan + TASK lines, stub CANNED_SLOT (sahur←breakfast,
  iftar←lunch, evening snack←snack) + menuCheck tests; menu handler (userOf(userId, now) → {user, clock},
  weekPlan Ramadan + stale rows deleted after upsert) + menu.test.ts Ramadan test: all pass

## Now
- chatTools (meal_budget vs mode, SLOT_ORDER, get_summary open/ramadan)

## Left
- chatTools test
- rules_check.py? (only mirrors changed functions: dayPlan/mealBudget unchanged → probably nothing)
- checks; HTTP run with stub

## Decisions
- DaySlot (rules.ts, schemas.ts) unchanged; RamadanSlot separate (mobile/evals compile untouched)
- sahur serves breakfast+lunch foods (reason in PARAMS comment)
- context: next_meal.time = ramadanMealTimes(city times)[slot] (sahur imsak-45, snack iftar+120); null with stand-ins;
  no imsak/iftar fields (agent.md silent) → report
- slot outside user's day → 400 invalid (meal-advice); text route's normal slot ignored in Ramadan (clock decides)
- menu: whole week follows the mode (no per-day Ramadan by table dates)

## Outside my files (report)
- chat/handler.ts syncMessages: pre-meal/missed for breakfast..dinner still fire in Ramadan mode (FR-110)
- dayLogs/underEating/guarantee count only breakfast..dinner (rules.md contract) → Ramadan days never "logged"
- schemas.ts TextAnalysis/prompts/text.ts cannot name iftar/sahur
- system prompt: Ramadan line suggestion

## Commands
- cd supabase/functions && deno test -A _shared/rules.test.ts
