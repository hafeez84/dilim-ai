# h1: i18n audit (tr, en, de)

Run on 19 December 2026 against `mobile/src/i18n/{tr,en,de}/*.json` (23 namespaces, 1,241 keys per language). Checker only: no repository file was changed except this note.

Script: `/tmp/h1-i18n-audit.py` (Python 3, read-only). Run: `python3 /tmp/h1-i18n-audit.py` (optional argument: project root). Output below is its output, with the verdict under each heading.

Limits: the formal-imperative check covers the common plural imperatives (verin, seçin, kapatın ...) and the -iniz/-ınız endings, not every verb. The code check (section 5) catches Turkish phrases with Turkish letters or two-plus-word English phrases; single Turkish words without special letters (e.g. "Menemen", "Simit", "Ayran" in literals) are not caught by it. The `dev/components.tsx` gallery and the preset fixtures below are included because the brief asks for every literal.

## 1. Missing keys

Verdict: none. Every key of every file exists in all three languages; no file is missing in any language.

```
none
```

## 2. Placeholders and plurals

Verdict: none. All 358 `{{name}}` placeholder values have the same set in tr, en and de (358 per language). Plurals are written as dotted `one`/`other` keys, not `_one`/`_other`; `dietitian.json` `today.one` and `today.other` exist in all three languages with the same `{{count}}` and `{{kcal}}`. The Turkish pair is identical (Turkish has no plural distinction), so that is intended.

```
none
```

## 3. Not translated

Verdict: no real untranslated sentence. Most lines are the same word in two languages (cognates or proper names) and are acceptable: Protein, Sahur (a Ramadan meal name), Plan, Profil (German), Menü (German), Tempo (German), Deutsch, English, Türkçe (language names), and the units. Lines to look at:
- `en/welcome.json` `card.lavash`: "Lavaş flatbread" has a Turkish letter; English spelling would be "lavash".
- `en/food.json` `search.placeholder`: "What did you eat? E.g. 2 slices of su böreği" keeps the Turkish dish name "su böreği" (a food name, probably acceptable).
- `en/profile.json` `languages.tr`: "Türkçe" (endonym, acceptable).

```
en/food.json `detail.slots.sahur` == tr: 'Sahur'
de/food.json `detail.slots.sahur` == tr: 'Sahur'
en/food.json `protein` == tr: 'Protein'
en/food.json `search.placeholder` has Turkish letters: 'What did you eat? E.g. 2 slices of su böreği'
de/log.json `exercise.intensity` == tr: 'Tempo'
en/log.json `manual.protein` == tr: 'Protein (g)'
en/menu.json `slots.sahur` == tr: 'Sahur'
de/menu.json `slots.sahur` == tr: 'Sahur'
en/onboarding.json `plan.protein` == tr: 'Protein'
de/onboarding.json `plan.protein` == tr: 'Protein'
en/profile.json `goals.protein` == tr: 'Protein'
en/profile.json `languages.de` == tr: 'Deutsch'
de/profile.json `languages.de` == tr: 'Deutsch'
en/profile.json `languages.en` == tr: 'English'
de/profile.json `languages.en` == tr: 'English'
en/profile.json `languages.tr` == tr: 'Türkçe'
de/profile.json `languages.tr` == tr: 'Türkçe'
en/profile.json `languages.tr` has Turkish letters: 'Türkçe'
de/profile.json `title` == tr: 'Profil'
en/profile.json `widget.meals.sahur` == tr: 'Sahur'
de/profile.json `widget.meals.sahur` == tr: 'Sahur'
en/progress.json `tab.chart.plan` == tr: 'Plan'
de/progress.json `tab.chart.plan` == tr: 'Plan'
en/progress.json `target.protein` == tr: 'Protein'
en/ramadan.json `rows.sahur.name` == tr: 'Sahur'
de/ramadan.json `rows.sahur.name` == tr: 'Sahur'
en/scan.json `advice.protein` == tr: 'Protein'
en/scan.json `slots.sahur` == tr: 'Sahur'
de/scan.json `slots.sahur` == tr: 'Sahur'
en/today.json `macros.protein` == tr: 'Protein'
de/today.json `profile` == tr: 'Profil'
en/today.json `slots.sahur` == tr: 'Sahur'
de/today.json `slots.sahur` == tr: 'Sahur'
de/today.json `tabs.menu` == tr: 'Menü'
en/welcome.json `card.lavash` has Turkish letters: 'Lavaş flatbread'
```

## 4. Formal Turkish (tr values)

Verdict: three keys address the user formally. `scan.json` `camera.deniedText` is the known one (D96, board 75). Two are new and need a decision: `profile.json` `notice.whatText` ("verin") and `profile.json` `invite.subtitleReward` ("ikiniz", "kazanırsınız"). The informal sen-forms checked (dokun, kapat, dene, aç, yedin, denedin) are not formal. No `siz`, `Sizin` or `lütfen …-in` in any tr value.

```
profile.json `invite.subtitleReward`: 'Kodunla katılan her arkadaşın için ikiniz de {{reward}} kazanırsınız.' -> -iniz/-ınız form `ikiniz`, -iniz/-ınız form `kazanırsınız`
profile.json `notice.whatText`: 'Adın ve e-posta adresin. Boy, kilo, hedef ve belirttiğin sağlık durumları. Öğün kayıtların ve tabak fotoğrafların. İzin verirsen adım ve egzersiz verin.' -> formal imperative `verin`
scan.json `camera.deniedText`: 'Tabağınızdaki yemekleri tanıyıp porsiyon önerebilmemiz için kameraya ihtiyacımız var.' -> -iniz/-ınız form `Tabağınızdaki`
```

## 5. Texts written into code

Verdict: 99 hits, all in files that are gated to development builds (`__DEV__`, or a `preset`/`board` route parameter, or the `app/dev/` gallery whose route renders nothing outside development builds). Each file's gate, from the file itself:
- `mobile/app/dev/components.tsx`: "this route renders nothing outside development builds".
- `mobile/app/(tabs)/dietitian.tsx` (line 249): `const boardMessages … = __DEV__`.
- `mobile/app/(tabs)/menu.tsx` (line 49): `return __DEV__ && preset ? <PresetMenu …`.
- `mobile/app/add.tsx` (line 47): `const board = __DEV__ && preset === 'board'`; BOARD_FREQUENT is "Development only".
- `mobile/app/dietitian-notes.tsx` (line 240): `const board … = __DEV__`.
- `mobile/app/food/search.tsx` (line 93): `const preset = __DEV__ ? params.preset : undefined`.
- `mobile/app/food/voice.tsx` (line 43): `const sample = __DEV__ && params.preset === 'sample'`.
- `mobile/app/menu/[mealId].tsx` (line 38): `const board = __DEV__ && (preset === 'board' || …)`.
- `mobile/app/scan/product.tsx` (line 40): `if (__DEV__ && params.preset === 'board')`.
- `mobile/app/weekly-review.tsx` (line 54): `const preset = __DEV__ && (…)`.

So no Turkish or English text reaches a production user through a literal in these files; the copy still belongs in `t()` before any of these fixtures are reused. Not gated: none found (the attribute and alert literals outside `app/dev/` were searched and none exist).

```
mobile/app/(tabs)/dietitian.tsx:251: 'Günaydın Deniz. Bugünkü hedefin 2.050 kcal. Kahvaltıda menemen var.'
mobile/app/(tabs)/dietitian.tsx:252: 'Akşam yemeğine 15 dakika var. Bugün 770 kcal hakkın kaldı, akşam için 650 kcal ayırdım.'
mobile/app/(tabs)/dietitian.tsx:253: 'Akşam dışarıdayım, kebapçıya gidiyoruz.'
mobile/app/(tabs)/dietitian.tsx:254: 'Sorun değil. Pilavı yarım iste, ekmeği az tut. Tabak gelince fotoğrafını çek, porsiyonu birlikte ayarlayalım.'
mobile/app/(tabs)/menu.tsx:419: 'Mercimek çorbası'
mobile/app/(tabs)/menu.tsx:419: 'ızgara tavuk'
mobile/app/(tabs)/menu.tsx:421: 'Izgara köfte'
mobile/app/(tabs)/menu.tsx:422: 'Yarım simit'
mobile/app/add.tsx:38: 'Izgara köfte, taze fasulye, cacık'
mobile/app/add.tsx:39: 'Mercimek çorbası, ızgara tavuk'
mobile/app/dev/components.tsx:71: "Günlük kalori ihtiyacını hesaplamak için kullanırız."
mobile/app/dev/components.tsx:85: '93 gün'
mobile/app/dev/components.tsx:87: 'Günde 1.600 kcal · haftada yaklaşık 0,9 kg'
mobile/app/dev/components.tsx:92: '168 gün'
mobile/app/dev/components.tsx:94: 'Günde 2.050 kcal · haftada yaklaşık 0,5 kg'
mobile/app/dev/components.tsx:99: '336 gün'
mobile/app/dev/components.tsx:100: 'Hedef tarih: 18 Kasım 2027'
mobile/app/dev/components.tsx:101: 'Günde 2.325 kcal · haftada yaklaşık 0,25 kg'
mobile/app/dev/components.tsx:116: "92 kg'dan 80 kg'a inmek için üç yol var."
mobile/app/dev/components.tsx:136: JSX text 'Dilim AI tıbbi tavsiye yerine geçmez.'
mobile/app/dev/components.tsx:137: "İlerlemeni kaydet"
mobile/app/dev/components.tsx:137: "Planın ve kayıtların hesabında saklanır."
mobile/app/dev/components.tsx:143: "Kullanım Koşulları'nı ve Gizlilik Politikası'nı kabul ediyorum."
mobile/app/dev/components.tsx:144: "Sağlık verilerimin KVKK kapsamında işlenmesine açık rıza veriyorum."
mobile/app/dev/components.tsx:157: 'Deniz ürünü'
mobile/app/dev/components.tsx:165: "Şimdi değil"
mobile/app/dev/components.tsx:166: "Şimdi değil"
mobile/app/dev/components.tsx:168: "İade iste · 18 gün sonra açılır"
mobile/app/dev/components.tsx:170: "0-2 gün"
mobile/app/dev/components.tsx:170: "Ara sıra hareket ediyorum"
mobile/app/dev/components.tsx:171: "Porsiyonu ayarlayamıyorum"
mobile/app/dev/components.tsx:173: 'Deniz ürünü'
mobile/app/dev/components.tsx:179: "Öğün öncesi"
mobile/app/dev/components.tsx:179: "Her öğünden 15 dakika önce"
mobile/app/dev/components.tsx:180: "Su içmeyi hatırlat"
mobile/app/dev/components.tsx:180: "Gün içinde 2 saatte bir"
mobile/app/dev/components.tsx:184: JSX text '12 kg'
mobile/app/dev/components.tsx:214: "1 cm artır"
mobile/app/dev/components.tsx:228: "0,1 kg artır"
mobile/app/dev/components.tsx:240: "deniz@ornek.com adresine gönderdiğimiz 6 haneli kodu yaz."
mobile/app/dev/components.tsx:241: "6 haneli doğrulama kodu"
mobile/app/dev/components.tsx:261: 'Kahvaltı · 08:20'
mobile/app/dev/components.tsx:262: 'Mercimek çorbası, ızgara tavuk'
mobile/app/dev/components.tsx:262: 'Öğle · 13:20'
mobile/app/dev/components.tsx:263: 'Yoğurt, ceviz'
mobile/app/dev/components.tsx:263: 'Ara öğün · 16:40'
mobile/app/dev/components.tsx:275: JSX text 'Pazartesi, 28 Aralık · 2° karlı'
mobile/app/dev/components.tsx:277: JSX text 'Merhaba Deniz'
mobile/app/dev/components.tsx:279: "Günün detayını aç"
mobile/app/dev/components.tsx:285: 'kcal alındı'
mobile/app/dev/components.tsx:285: 'kcal kaldı'
mobile/app/dev/components.tsx:286: "Günlük kalorinin yüzde 62'si alındı"
mobile/app/dev/components.tsx:299: JSX text 'Akşam yemeği zamanı'
mobile/app/dev/components.tsx:304: JSX text 'Yemeden önce tabağını çek. Bu öğün için bütçen 650 kcal.'
mobile/app/dev/components.tsx:308: JSX text 'Tabağı çek'
mobile/app/dev/components.tsx:324: "Ana menü"
mobile/app/dev/components.tsx:336: "Tekrar göster"
mobile/app/dev/components.tsx:349: 'Izgara köfte, taze fasulye, cacık'
mobile/app/dev/components.tsx:349: '650 kcal · tek dokunuşla ekle'
mobile/app/dev/components.tsx:350: 'Mercimek çorbası, ızgara tavuk'
mobile/app/dev/components.tsx:350: '620 kcal · tek dokunuşla ekle'
mobile/app/dev/components.tsx:363: JSX text 'Tabağı çek'
mobile/app/dev/components.tsx:364: JSX text 'Ne kadarını yiyeceğini söyleyelim'
mobile/app/dev/components.tsx:408: "Kalan günler için aynı kaloride yeni bir menü hazırlarız. Bugün yediklerin değişmez."
mobile/app/dev/components.tsx:412: JSX text 'Bu hafta 2 hakkın var. Değiştirirsen 1 kalır.'
mobile/app/dev/components.tsx:413: "3 haktan 1'i kullanıldı"
mobile/app/dev/components.tsx:420: "Menüyü değiştir"
mobile/app/dev/components.tsx:438: "Planın, öğün kayıtların ve tabak fotoğrafların kalıcı olarak silinir. Bu işlem geri alınamaz."
mobile/app/dev/components.tsx:439: "Hesabı silmek aboneliği durdurmaz. Aboneliğin varsa önce onu iptal et."
mobile/app/dev/components.tsx:441: 'Önce aboneliği iptal et'
mobile/app/dev/components.tsx:442: 'Hesabı sil'
mobile/app/dev/components.tsx:461: "Geçen haftaki tartından 5,6 kg az. Yanlış yazdıysan düzelt."
mobile/app/dev/components.tsx:464: 'Doğru, kaydet'
mobile/app/dev/components.tsx:474: 'Menemenli kahvaltı kaydedildi'
mobile/app/dev/components.tsx:499: "Akşam yemeği saati"
mobile/app/dev/components.tsx:508: 'Saati artır'
mobile/app/dev/components.tsx:508: 'Dakikayı artır'
mobile/app/dev/components.tsx:508: 'Dakikayı azalt'
mobile/app/dietitian-notes.tsx:249: 'Akşam yemeklerinde porsiyonu aşmaya yatkınsın.'
mobile/app/dietitian-notes.tsx:250: 'Hafta sonları öğün kaydın azalıyor.'
mobile/app/dietitian-notes.tsx:251: 'Tavuğu kırmızı ete tercih ediyorsun.'
mobile/app/dietitian-notes.tsx:252: 'Akşam yemeğinden 15 dakika önce hatırlatıyorum.'
mobile/app/dietitian-notes.tsx:253: 'Menüne haftada 4 gün tavuk koydum.'
mobile/app/food/search.tsx:67: 'Mercimek çorbası'
mobile/app/food/search.tsx:67: 'Izgara köfte'
mobile/app/food/search.tsx:67: 'Fıstıklı baklava'
mobile/app/food/search.tsx:80: 'Menemenli kahvaltı'
mobile/app/food/voice.tsx:32: 'Öğlen bir kase mercimek çorbası ve yarım ekmek yedim'
mobile/app/menu/[mealId].tsx:243: 'Izgara köfte ve taze fasulye'
mobile/app/menu/[mealId].tsx:245: 'Köfteyi yağsız tavada ya da ızgarada pişir. Fasulyeye bir yemek kaşığından fazla zeytinyağı koyma.'
mobile/app/menu/[mealId].tsx:248: 'Izgara köfte'
mobile/app/menu/[mealId].tsx:249: 'Zeytinyağlı taze fasulye'
mobile/app/menu/[mealId].tsx:251: 'Tam buğday ekmeği'
mobile/app/scan/product.tsx:31: '300 ml şişe'
mobile/app/weekly-review.tsx:41: 'Kahvaltıyı hiç atlamadın.'
mobile/app/weekly-review.tsx:41: "28 öğünün 23'ünde önerilen kadar yedin."
mobile/app/weekly-review.tsx:42: 'Akşam yemeklerinde 3 kez bütçeyi aştın.'
mobile/app/weekly-review.tsx:43: 'Akşam tabağını çekmeden yemeğe başlama.'
```

## Script output

Full output of the last run is in `/tmp/h1-out.txt`.

## Architect's verdict (19 December 2026)

Nothing to fix. The two "new" formal hits are false positives: in `profile.json` `notice.whatText`
"adım ve egzersiz verin" is "your step and exercise data" (veri + possessive -n), not an imperative;
in `invite.subtitleReward` "ikiniz de … kazanırsınız" is "you both earn", where the plural is required.
The camera's formal text stays as D96 records. "Lavaş flatbread" is the dish's own name. The
hard-coded texts are all development fixtures behind `__DEV__` or a `preset`, never shown in a
release build.
