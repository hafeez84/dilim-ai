# Notification texts in three tones (D146, D147)

Every reminder has three Turkish lines: **neutral** (today's text, `mobile/src/i18n/tr/reminders.json`),
**women** (warm, playful, a friend texting) and **men** (matey, sporty). The tone comes from board 02's
answer; "Belirtmek istemiyorum" and the setting "Nötr" in board 58 get the neutral line.

Rules for every variant: the same facts as the neutral line (time, meal, what to do); never about
looks, weight or body shape; no shaming; no diminutives that patronise ("kızım", "canım" are out);
at most one emoji. `{{minutes}}` is the same placeholder as in `reminders.json`.

**The tones are Turkish only for now.** English and German keep their neutral line (below each
table) for every user until a native reader writes tones for them.

Boards: 15 (neutral examples), 155 (meal reminder in both tones), 154 (move reminder in both tones),
58 (the "Bildirim dili" setting), 156 and 157 (switching the move reminder on).

## Before a meal (`pre_meal`, 15 minutes before)

| Slot | Neutral | Women | Men |
|---|---|---|---|
| breakfast | Kahvaltıya {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Kahvaltıya {{minutes}} dakika kaldı! Yemeden önce tabağının fotoğrafını çekmeyi unutma, gerisini ben hallederim. | Kaptan, kahvaltıya {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |
| lunch | Öğle yemeğine {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Öğle yemeğine {{minutes}} dakika kaldı! Yemeden önce tabağının fotoğrafını çekmeyi unutma, gerisini ben hallederim. | Kaptan, öğle yemeğine {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |
| snack | Ara öğüne {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Ara öğüne {{minutes}} dakika kaldı! Yemeden önce tabağının fotoğrafını çekmeyi unutma, gerisini ben hallederim. | Kaptan, ara öğüne {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |
| dinner | Akşam yemeğine {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Akşam yemeğine {{minutes}} dakika kaldı! Yemeden önce tabağının fotoğrafını çekmeyi unutma, gerisini ben hallederim. | Kaptan, akşam yemeğine {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |

English: "Dinner is in {{minutes}} minutes. Remember to take a photo of your plate before you eat." (and the other slots as in `en/reminders.json`).
German: "In {{minutes}} Minuten gibt es Abendessen. Denk daran, deinen Teller vor dem Essen zu fotografieren." (and the other slots as in `de/reminders.json`).

## Missed meal (`missed_meal`, 30 minutes after, nothing logged)

| Slot | Neutral | Women | Men |
|---|---|---|---|
| breakfast | Kahvaltını yaptın mı? Yaptıysan şimdi ekleyelim, günün hesabı doğru kalsın. | Kahvaltını yaptın mı? Yaptıysan hemen ekleyelim, günün hesabı tam olsun. | Hocam, kahvaltı yapıldı mı? Yapıldıysa hemen ekle, günün hesabı şaşmasın. |
| lunch | Öğle yemeğini yedin mi? Yediysen şimdi ekleyelim, günün hesabı doğru kalsın. | Öğle yemeğini yedin mi? Yediysen hemen ekleyelim, günün hesabı tam olsun. | Hocam, öğle yemeği yendi mi? Yendiyse hemen ekle, günün hesabı şaşmasın. |
| snack | Ara öğününü yaptın mı? Yaptıysan şimdi ekleyelim, günün hesabı doğru kalsın. | Ara öğününü yaptın mı? Yaptıysan hemen ekleyelim, günün hesabı tam olsun. | Hocam, ara öğün yapıldı mı? Yapıldıysa hemen ekle, günün hesabı şaşmasın. |
| dinner | Akşam yemeğini yedin mi? Yediysen şimdi ekleyelim, günün hesabı doğru kalsın. | Akşam yemeğini yedin mi? Yediysen hemen ekleyelim, günün hesabı tam olsun. | Hocam, akşam yemeği yendi mi? Yendiyse hemen ekle, günün hesabı şaşmasın. |

English: "Did you have dinner? If so, let's add it now so your day adds up." (other slots in `en/reminders.json`).
German: "Hast du schon zu Abend gegessen? Dann trag es jetzt ein, damit dein Tag stimmt." (other slots in `de/reminders.json`).

## Weekly weigh-in (`weigh_in`, Monday 08:00)

| Neutral | Women | Men |
|---|---|---|
| Haftalık tartı günü. Aç karnına tartıl, planını güncelleyelim. | Bugün haftalık tartı günü! Aç karnına tartıl, planını birlikte güncelleyelim. | Haftalık tartı günü geldi kaptan. Aç karnına tartıl, planı güncelleyelim. |

English: "It's weekly weigh-in day. Weigh yourself before breakfast and we'll update your plan."
German: "Heute ist Wiegetag. Wieg dich vor dem Frühstück, dann passen wir deinen Plan an."

## Evening summary (`evening`, 21:30)

| Neutral | Women | Men |
|---|---|---|
| Günün özeti hazır. Bugün nasıl geçti, birlikte bakalım. | Günün özeti hazır. Gel, bugün nasıl geçti birlikte bakalım. | Günün özeti hazır hocam. Bugün nasıl geçti, bir göz atalım. |

The server's evening summary with numbers (`eveningMessage` in `supabase/functions/_shared/templates.ts`)
is not covered here: its numbers stay as they are, and a tone for it is a change to that template.

English: "Your day's summary is ready. Let's look at how today went."
German: "Dein Tagesrückblick ist fertig. Schauen wir gemeinsam, wie dein Tag war."

## Water (`water`, every 2 hours during the day)

| Neutral | Women | Men |
|---|---|---|
| Bir bardak su içme vakti. | Bir bardak su içme vakti 💧 | Su molası kaptan, bir bardak iç. |

English: "Time for a glass of water."
German: "Zeit für ein Glas Wasser."

## Move (`move`, new, D146: about 2 hours with almost no steps, outside meal times, at most twice a day)

| Neutral | Women | Men |
|---|---|---|
| İki saattir pek hareket etmedin. Kalkıp kısa bir yürüyüş yapmaya ne dersin? | İki saattir oturuyorsun, biraz kalkıp dolaşalım mı? Kısa bir yürüyüş çok iyi gelir. | Hocam, iki saattir yerinden kalkmadın. Hadi kalk, kısa bir tur atalım. |

English: "You've barely moved in two hours. How about getting up for a short walk?"
German: "Du hast dich seit zwei Stunden kaum bewegt. Wie wäre es mit einem kurzen Spaziergang?"

Settings row (board 58): "Hareket hatırlatması" / "2 saat hareketsiz kalınca"; English "Move reminder" / "After 2 hours without moving"; German "Bewegungserinnerung" / "Nach 2 Stunden ohne Bewegung".
Tone setting (board 58): "Bildirim dili": "Bana göre" / "Nötr"; English "Notification tone": "Suited to me" / "Neutral"; German "Ton der Mitteilungen": "Passend zu mir" / "Neutral".
