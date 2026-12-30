# Notification texts in three tones (D146, D147)

Every reminder has three Turkish lines: **neutral** (today's text, `mobile/src/i18n/tr/reminders.json`),
**women** (warm, playful, a friend texting) and **men** (matey, sporty). The tone comes from board 02's
answer; "Belirtmek istemiyorum" and the setting "Nötr" in board 58 get the neutral line.

Rules for every variant: the same facts as the neutral line (time, meal, what to do); never about
looks, weight or body shape; no shaming; no diminutives that patronise ("kızım" is out; a warm "canım" is allowed, at most once a day in practice);
at most one emoji. `{{minutes}}` is the same placeholder as in `reminders.json`.

**The tones are Turkish only for now.** English and German keep their neutral line (below each
table) for every user until a native reader writes tones for them.

Boards: 15 (neutral examples), 155 (meal reminder in both tones), 154 (move reminder in both tones),
58 (the "Bildirim dili" setting), 156 and 157 (switching the move reminder on).

## Before a meal (`pre_meal`, 15 minutes before)

| Slot | Neutral | Women | Men |
|---|---|---|---|
| breakfast | Kahvaltıya {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Günaydın canım ☀️ Kahvaltıya {{minutes}} dakika var. Önce tabağına bir poz verdir, hesabı ben yaparım. | Kaptan, kahvaltıya {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |
| lunch | Öğle yemeğine {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Öğle yemeği yaklaşıyor 🍽️ {{minutes}} dakika kaldı! Tabağını bir çek, gerisi bende. | Kaptan, öğle yemeğine {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |
| snack | Ara öğüne {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Atıştırma vakti geliyor 😋 {{minutes}} dakika kaldı. Önce bir fotoğraf, sonra afiyetle! | Kaptan, ara öğüne {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |
| dinner | Akşam yemeğine {{minutes}} dakika var. Yemeden önce tabağını çekmeyi unutma. | Akşam yemeğine {{minutes}} dakika ✨ Tabağını çekmeden başlamak yok, anlaştık mı? | Kaptan, akşam yemeğine {{minutes}} dakika var. Yemeden önce tabağı bir çek, hesabı bana bırak. |

English: "Dinner is in {{minutes}} minutes. Remember to take a photo of your plate before you eat." (and the other slots as in `en/reminders.json`).
German: "In {{minutes}} Minuten gibt es Abendessen. Denk daran, deinen Teller vor dem Essen zu fotografieren." (and the other slots as in `de/reminders.json`).

## Missed meal (`missed_meal`, 30 minutes after, nothing logged)

| Slot | Neutral | Women | Men |
|---|---|---|---|
| breakfast | Kahvaltını yaptın mı? Yaptıysan şimdi ekleyelim, günün hesabı doğru kalsın. | Kahvaltını yaptın da bana söylemedin mi yoksa? 👀 Hemen ekleyelim, gün tam olsun. | Hocam, kahvaltı yapıldı mı? Yapıldıysa hemen ekle, günün hesabı şaşmasın. |
| lunch | Öğle yemeğini yedin mi? Yediysen şimdi ekleyelim, günün hesabı doğru kalsın. | Öğle yemeği nasıldı, anlat bakalım 👀 Ekleyelim de günün hesabı şaşmasın. | Hocam, öğle yemeği yendi mi? Yendiyse hemen ekle, günün hesabı şaşmasın. |
| snack | Ara öğününü yaptın mı? Yaptıysan şimdi ekleyelim, günün hesabı doğru kalsın. | Ara öğünde ne vardı, çok merak ettim 🙈 Hemen ekleyelim mi? | Hocam, ara öğün yapıldı mı? Yapıldıysa hemen ekle, günün hesabı şaşmasın. |
| dinner | Akşam yemeğini yedin mi? Yediysen şimdi ekleyelim, günün hesabı doğru kalsın. | Akşam yemeğini kaçırdım galiba 🙈 Ne yedin, birlikte ekleyelim mi? | Hocam, akşam yemeği yendi mi? Yendiyse hemen ekle, günün hesabı şaşmasın. |

English: "Did you have dinner? If so, let's add it now so your day adds up." (other slots in `en/reminders.json`).
German: "Hast du schon zu Abend gegessen? Dann trag es jetzt ein, damit dein Tag stimmt." (other slots in `de/reminders.json`).

## Weekly weigh-in (`weigh_in`, Monday 08:00)

| Neutral | Women | Men |
|---|---|---|
| Haftalık tartı günü. Aç karnına tartıl, planını güncelleyelim. | Pazartesi buluşmamız var 💪 Aç karnına tartıl, planını birlikte tazeleyelim. | Haftalık tartı günü geldi kaptan. Aç karnına tartıl, planı güncelleyelim. |

English: "It's weekly weigh-in day. Weigh yourself before breakfast and we'll update your plan."
German: "Heute ist Wiegetag. Wieg dich vor dem Frühstück, dann passen wir deinen Plan an."

## Evening summary (`evening`, 21:30)

| Neutral | Women | Men |
|---|---|---|
| Günün özeti hazır. Bugün nasıl geçti, birlikte bakalım. | Günün özeti hazır canım 🌙 Gel, bugün neler başardın bir bakalım. | Günün özeti hazır hocam. Bugün nasıl geçti, bir göz atalım. |

The server's evening summary with numbers (`eveningMessage` in `supabase/functions/_shared/templates.ts`)
is not covered here: its numbers stay as they are, and a tone for it is a change to that template.

English: "Your day's summary is ready. Let's look at how today went."
German: "Dein Tagesrückblick ist fertig. Schauen wir gemeinsam, wie dein Tag war."

## Water (`water`, every 2 hours during the day)

| Neutral | Women | Men |
|---|---|---|
| Bir bardak su içme vakti. | Su molası! 💧 Bir bardak su, küçük bir mola. Hadi şimdi! | Su molası kaptan, bir bardak iç. |

English: "Time for a glass of water."
German: "Zeit für ein Glas Wasser."

## Move (`move`, new, D146: about 2 hours with almost no steps, outside meal times, at most twice a day)

| Neutral | Women | Men |
|---|---|---|
| İki saattir pek hareket etmedin. Kalkıp kısa bir yürüyüş yapmaya ne dersin? | İki saattir yerinden kıpırdamadın 🙃 Sevdiğin bir şarkıyı aç, kalk biraz dolaş! | Hocam, iki saattir yerinden kalkmadın. Hadi kalk, kısa bir tur atalım. |

English: "You've barely moved in two hours. How about getting up for a short walk?"
German: "Du hast dich seit zwei Stunden kaum bewegt. Wie wäre es mit einem kurzen Spaziergang?"

Settings row (board 58): "Hareket hatırlatması" / "2 saat hareketsiz kalınca"; English "Move reminder" / "After 2 hours without moving"; German "Bewegungserinnerung" / "Nach 2 Stunden ohne Bewegung".
Tone setting (board 58): "Bildirim dili": "Bana göre" / "Nötr"; English "Notification tone": "Suited to me" / "Neutral"; German "Ton der Mitteilungen": "Passend zu mir" / "Neutral".

## Yearly renewal (`renewal`, D160 (1): 30 and 7 days before a yearly subscription renews)

Not a reminder with a switch: it is about money, so it has one neutral line in every tone, written by
push-jobs into the chat and pushed (`templates.ts` `renewalMessage`); Today shows the same as a card
(board 183). The date, the amount and the refund days are filled in.

Turkish: "Yıllık aboneliğin 27 Ocak 2027 tarihinde 849,99 TL ile yenilenir. Devam etmek istiyorsan uygulamada onayla, istemiyorsan öncesinde mağazadan iptal et. Onaylamadığın bir yenilemenin ücretini, ödemeden sonraki 30 gün içinde istersen tamamen iade ederiz."
English: "Your yearly subscription renews on 27 January 2027 for 849.99 TL. To continue, confirm it in the app; if not, cancel it in the store before then. If you ask within 30 days of the payment, we refund a renewal you did not confirm in full."
German: "Dein Jahresabo verlängert sich am 27. Januar 2027 für 849,99 TL. Wenn du weitermachen möchtest, bestätige es in der App; wenn nicht, kündige vorher im Store. Eine Verlängerung, die du nicht bestätigt hast, erstatten wir vollständig, wenn du innerhalb von 30 Tagen nach der Zahlung fragst."
