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

## Now
- context.ts (Ramadan next_meal, summarize per-day pattern), meal-advice slot, templates slotTitle

## Left
- menuCheck servedIn + MenuRequest.ramadan; prompts/menu.ts ramadan flag + TASK text; menu handler weekPlan
  Ramadan DAY + delete other-pattern rows on written days; stub canned Ramadan (sahur←breakfast, iftar←lunch,
  evening_snack←snack scaled); chatTools meal_budget (validate vs mode), SLOT_ORDER, get_summary open
- fixture option `ramadan` (İstanbul test rows 15–21 Feb 2027, imsak 06:14−i, iftar 18:16+i; sahur 800 at 05:10 on 15 Feb)
- tests: context, meal-advice (iftar 900), menu (Ramadan week, switch rebuild), chatTools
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
