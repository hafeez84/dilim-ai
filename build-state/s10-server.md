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

## Now
- reading contracts / code

## Left
- T144: establish Diyanet facts (Ramadan 2027 dates, published?), fetch or stop
- rules.ts Ramadan slot choice + DaySlot
- meal-advice iftar/sahur
- menu Ramadan plan, menuCheck, prompt, stub week
- context: fasting + imsak/iftar
- fixture option
- message to screen builder

## Decisions
