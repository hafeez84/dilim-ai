# f25-translations-test (T164 first step)

## Status
- done: mobile/src/i18n/texts.test.ts written (5 rules + unit tests + known-findings list). No JSON edited.
- done: checks run (see below).

## Scope
- own: mobile/src/i18n/texts.test.ts only
- did not touch any screen/component/JSON. Other builder editing TextField.tsx, TimePickerSheet.tsx, accessibility.test.ts.

## What each rule can and cannot see

1. **placeholder parity** (rule `placeholder`)
   - can: compare the set of `{{name}}` placeholder names in tr vs en vs de per key; normalizes i18next format (`{{count}}` and `{{count, number}}` same name "count"); catches lost/renamed variables.
   - cannot: detect a placeholder that is present but used in the wrong semantic position; cannot detect missing/wrong plural-form placeholders beyond name parity (plural completeness is rule 2).

2. **plural completeness** (rule `plural`)
   - can: for any base key pluralized (`_one`/`_other`/...) in any language, require en/de to have both `_one` and `_other`; require tr to have `_other` and `_one` only if tr uses `_one`.
   - cannot: validate CLDR categories beyond one/other; cannot tell if the plural text is correct, only that the form exists.

3. **untranslated / identical to tr** (rule `untranslated`)
   - can: flag en/de text identical to tr when it contains a Turkish-only letter (en: ç ğ ı İ ö ş ü; de: ç ğ ı İ ş — ö/ü allowed) OR when longer than 3 words. Catches copy-paste leftovers.
   - cannot: detect a wrong translation that is not identical to tr; cannot detect mistranslation/meaning errors; short identical strings (<=3 words) with no Turkish-only letter are allowed (units/brands like "kcal") — this also lets a short untranslated ASCII string slip through.

4. **writing leftovers** (rule `leftover`)
   - can: flag `[ ...CAPS... ]` bracket placeholders, TODO, FIXME, lorem, doubled spaces, leading/trailing edge spaces, replacement char U+FFFD, in any language.
   - cannot: detect other placeholder styles; cannot detect wrong content inside non-bracket text; edge-space check is literal (flags intentional leading-space format fragments too).

5. **Turkish word left in en/de** (rule `turkish-in-translation`)
   - can: flag en/de words containing Turkish-only letters (en: ç ğ ı İ ö ş ü; de: ç ğ ı İ ş). Small explicit allow-list for intentional Turkish dish/proper/place names (e.g. çorba, köfte, börek/böreği, lavaş, İstanbul/izmir names as listed) — explained in code.
   - cannot: detect a Turkish word that uses only ASCII letters (e.g. "tamam"); cannot judge context, so an allowed dish name is allowed everywhere; allow-list is intentionally small and may need review if new dish names appear.

## Known findings (in test, suite stays green; no JSON edited)
Total 23. Summary line:
`texts checked per language=1230 | known findings=23 (placeholder=0 plural=0 untranslated=6 leftover=15 turkish-in-translation=2)`

By rule:
- placeholder=0
- plural=0
- untranslated=6 (4 format strings identical by design; 2 language-name intentionally native)
- leftover=15 (9 owner placeholders — expected, waiting for owner; 6 real edge-space formatting defects)
- turkish-in-translation=2 (language name "Türkçe" intentionally native in all locales)

## Ten findings that matter most to a user (written out)

1. [leftover|tr|profile|notice.controllerText] OWNER PLACEHOLDER (expected)
   tr: "[AD SOYAD], [ADRES], [İLETİŞİM E-POSTASI]"
   (en: "[FULL NAME], [ADDRESS], [CONTACT EMAIL]" / de: "[VOR- UND NACHNAME], [ADRESSE], [KONTAKT-E-MAIL]") — data controller identity missing; legal/privacy screen shows raw brackets.

2. [leftover|tr|profile|notice.full] OWNER PLACEHOLDER (expected)
   tr: "[HUKUKÇU ONAYLI TAM AYDINLATMA METNİ BURAYA GELECEK]"
   (en/de equivalents) — full privacy notice missing; user sees a bracketed stub.

3. [leftover|tr|profile|support.subtitle] OWNER PLACEHOLDER (expected)
   tr: "Yaz, [YANIT SÜRESİ] içinde e-postayla yanıtlayalım."
   en: "Write to us and we'll answer by email within [ANSWER TIME]."
   de: "Schreib uns, wir antworten innerhalb von [ANTWORTZEIT] per E-Mail."
   — support response-time promise shows raw placeholder.

4. [leftover|tr|guarantee|status.notEligible.and] REAL formatting defect (edge space)
   tr: ", "  (trailing space)  (same in en ", " and de ", ")
   — separator string has a trailing space; minor but real leftover formatting.

5. [leftover|en|guarantee|status.notEligible.and] (same defect, en) value: ", "
6. [leftover|de|guarantee|status.notEligible.and] (same defect, de) value: ", "

7. [leftover|tr|log|water.goal] REAL formatting defect (edge space)
   tr: " / {{goal}} ml" (leading space) (same in en/de)
   — water goal fragment has a leading space; used as a joined/display fragment.

8. [leftover|en|log|water.goal] (same defect, en) value: " / {{goal}} ml"
9. [leftover|de|log|water.goal] (same defect, de) value: " / {{goal}} ml"

10. [untranslated|en|profile|languages.tr] + [turkish-in-translation|en|profile|languages.tr] (intentional, not a defect)
    en: "Türkçe" (identical to tr, contains Turkish letters) — native language name; intentionally kept as "Türkçe" in all locales. Flagged by rules but correct.

(Other 4 known: untranslated format strings dietitian.notes.paceValue and food.search.row in en/de — identical "{{pace}} · {{kcal}} kcal" / "{{portion}} · {{kcal}} kcal", placeholders+units only, harmless/intentional.)

## Commands (real output, last lines)

### deno test -A mobile/src/i18n/texts.test.ts
```
texts checked per language=1230 | known findings=23 (placeholder=0 plural=0 untranslated=6 leftover=15 turkish-in-translation=2)
...
rule 5 turkish words: passing when no Turkish-only letter or word is allowed ... ok (34µs)
rule 5 turkish words: failing when a Turkish-only letter leaks through ... ok (33µs)

ok | 12 passed | 0 failed (272ms)
```

### deno test -A --quiet mobile/src/
```
the evening snack has no time and stays open until logged ... ok (67µs)

ok | 179 passed | 0 failed (874ms)
```

### (mobile/) source ~/.nvm/nvm.sh && nvm use && npx expo lint
```
Found '/Users/hafizullahqasemi/apps/dilim-ai/mobile/.nvmrc' with version <24>
Now using node v24.18.0 (npm v11.16.0)
env: load .env
env: export EXPO_PUBLIC_SUPABASE_KEY EXPO_PUBLIC_SUPABASE_URL
EXIT:0
```
(no lint errors)

## Notes / assumptions
- Did not edit any JSON. The 6 real edge-space leftovers (guarantee.status.notEligible.and, log.water.goal in tr/en/de) are real but small; left for the owner/architect to decide fix location.
- The 9 owner placeholders (profile.notice.controllerText/full, profile.support.subtitle in tr/en/de) are the expected ones named in the brief.
- Rule 5 allow-list is small and explicit (Turkish dish/ingredient/place names). "Lavaş" and "böreği" were allow-listed as dish names (intentional). "Türkçe" (language name) kept as a known finding rather than allow-listed broadly.
- Another builder was editing TextField.tsx/TimePickerSheet.tsx/accessibility.test.ts concurrently; I touched none of them.
