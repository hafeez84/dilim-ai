# f106 legal (D156) — notes
## Done
- read brief, D151/D156/D157, launch.md s1, store files, guarantee.md
- research so far (sources in legal/research.md when written):
  - KVKK 6698 art 6(3) (7499, 2024): health = special; for an app only (a) explicit consent fits
  - art 9 (7499): adequacy / standard contract notified in 5 iş günü / occasional consent only
  - art 12(5) breach -> Kurul + person "en kısa sürede"
  - VERBİS: 2025/1572 main activity special-cat -> exempt if <10 employees; 2025/2393 non-balance-sheet -> only employee count
  - MSY RG 27.11.2014: art 15(1)(ğ),(h) exceptions; art 5(1)(h) must tell
  - TKHK 6502 art 52(3) + Abonelik Yön. art 13: fixed-term subscription may not auto-extend; no fee without consent  -> yearly auto-renew is a real problem
  - TKHK 61/62 advertising, claims must be provable
  - Sağlık Hizm. Tanıtım Yön. RG 29.07.2023 no 32263 art 2, art 5
  - 1219 Ek Madde 13: diyetisyen = health profession, "bu unvanı takınanlar" 1-3 yıl hapis -> AI never "diyetisyen"
  - Ticari Reklam Yön. (RG 10.01.2015) art 7(5)(e), 8(1)(e), 9, Ek-A13, Ek-A16; amendment RG 01.07.2026 no 33297 (in force 01.08.2026) art 18(8): AI characters must be disclosed
  - Aydınlatma Tebliği (RG 10.03.2018 no 30356) art 5(1)(f) separate consent, (h) legal ground stated
  - breach: Kurul 2019/10 -> 72 h
  - GVK mük. 20/B: istisna belgesi, dedicated TR bank account, 15% withholding by bank, limit = 4th bracket of art 103
  - trademark: TÜRKPATENT public search (no login) "dilim" contains: 431 hits; no "dilim ai"; live "dilim" MEB 2025/005397 in 38/41; Eti "dilimpaykek şekil" 2006/22240 in 38/42/44/45; others below (raw list in scratchpad, not in repo: personal names)
  - licences: MET CC BY 4.0+NLOD "Data from MET Norway"; OFF ODbL attribution + link; USDA CC0 (attribution requested)
  - analytics: KVKK Çerez Rehberi -> analytics needs açık rıza -> default OFF
## Now
- writing legal/research.md, then texts
## Left
- legal/research.md; texts tr/en/de; i18n; config.ts; store files; checks
## Decisions
## Commands
- python3 design/build.py ; cd mobile && npx tsc --noEmit && npx expo lint ; deno test mobile/src
## Progress 2
- written: legal/research.md, legal/breach.md, legal/tr/{privacy-notice,health-consent,terms,subscription-terms,guarantee-terms}.md
- next: legal/en, legal/de, legal/README.md, then i18n (auth.signUp.terms/healthData, profile.notice.*), config.legal, privacy-notice.tsx + board 65, store files
- decision: NO cross-border consent file (art 9(6)(a) only for occasional transfers; standard contracts needed)
- decision: sign-up.tsx and _layout not touched (not mine, f108 edits _layout); only i18n labels on board 19
- DONE legal/{tr,en,de}/{privacy-notice,health-consent,terms,subscription-terms,guarantee-terms}.md, legal/README.md
- NOW: i18n + config.legal + privacy-notice.tsx/board 65
- DONE: config.legal + consentTextVersions 2026-12-30; i18n auth.signUp.terms/healthData, profile.notice.* (who/whoText new) tr/en/de; privacy-notice.tsx (5 sections, config params, link when privacyUrl); boards 65 + 19 html and png (rendered singly, not --png); build.py 0 problems
- NOW: checks, then store files
- DONE: store/app-store.md, store/google-play.md (privacy + legal rows, D157 rows, AD_ID note), store/guarantee.md (header, double payment, rejection)
- DONE checks: design/build.py 180 boards 0 problems; tsc exit 0; expo lint exit 0; deno test mobile/src 249 passed 0 failed
- touched outside list (needed for green test): mobile/src/i18n/texts.test.ts — removed 6 stale KNOWN_FINDINGS (notice.controllerText/full x3 langs)
- NOT DONE: simulator screenshot of board 65 — iPhone 17e and port 8081 are in use by f108 (dilim-ai-f108 Metro on 8081)

## Report (final)
Answers (sources in legal/research.md):
1 diyetisyen: protected title (1219 Ek Madde 13: "bu unvanı takınanlar" 1-3 yıl hapis); never call app/AI diyetisyen -> "Beslenme koçu"; name "Dilim AI: Beslenme Koçu"; D151 line1 "Cebindeki beslenme koçu: bir diyetisyen randevusundan daha az fiyata, sana özel plan."; line2 keeps "diyetisyenin" = user's own professional
2a health data: only art 6(3)(a) explicit consent fits; notice and consent separate (Tebliğ 5(1)(f))
2b abroad: standard contract per provider + notify in 5 iş günü (art 9(4)(c),(5)); consent only for occasional transfers (9(6)) -> no cross-border consent text
2c VERBİS: exempt (<10 employees, no balance-sheet books: 2025/1572, 2025/2393)
2d retention: art 7, 13(2) 30 days; periods in privacy notice s5
2e breach: Kurul within 72 h (2019/10), users asap; legal/breach.md
2f analytics: KVKK cookie guide -> explicit consent -> DEFAULT OFF; crash reports on (legitimate interest)
3 MSY 5(1)(h), 15(1)(ğ)(h) exception valid only if told before buying; TKHK 52(3)+ASY 13: yearly auto-renewal without approval is unlawful -> reminders + refund promise
4 guarantee lawful as conditional refund with conditions beside it (Reklam Yön. 7(5)(e), 8(1)(e)); never kilos in ads
5 GVK mük. 20/B: certificate, dedicated TR bank account, 15% bank withholding, limit 4th bracket
6 TÜRKPATENT: 431 "dilim" hits, no "dilim ai"; live MEB "dilim" 2025/005397 cl 38/41; nothing live alone in 9/42/44
7 OFF ODbL attribution+link; USDA CC0 (requested); MET CC BY 4.0+NLOD "MET Norway"
