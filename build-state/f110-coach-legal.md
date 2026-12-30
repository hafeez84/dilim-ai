# f110 coach + legal (D159, D160, D161 pt 7) — notes
## Constraints (from architect)
- f109 runs: no db reset, no native builds/Metro, do not touch mobile/targets/widget/*, mobile/src/lib/widget*.ts, mobile/app/profile/widgets.tsx, widget.* keys in profile.json, board 181
- do: rename, boards, server+tests, `bash scripts/check.sh` (no --db). No commit.
## Done
- i18n rename tr/en/de (script in scratchpad; keys: welcome, common.tagline, today.tabs.dietitian=Koç, dietitian.title NEW + input, subscription.paywall.title, menu, setup, progress, profile (not widget.*), scan, onboarding thanks/portion)
- chat header uses t('dietitian:title'); mobile config.personaTitle removed
- server config: personaTitle "Beslenme koçu", consentTextVersions terms/health 2026-12-30, analytics 2026-12-30
- prompts/system.ts: AI disclosure, never diyetisyen; 4 hard limits (D161); chat.ts heading; review.ts wording
- boards: tab label Koç (21 boards), chat header, all AI-persona strings (script rename_boards.py)
- server: renewalMessage (templates.ts + test), push-jobs renewalReminders + renewalDue (+ unit test, DB steps), config renewalReminderDays [30,7], renewalRefundDays 30
- migration 0026_legal.sql (consent kinds analytics, renewal; template renewal; retention_sweep + cron 'retention' 03:30) + tests/legal.test.ts  (NOT RUN: needs db reset, f109 running)
- boards: 20 + 165 paywall legal block (h 900), 182 Yasal (new), 183 BugunYenileme (new), 19 links, 64 "Metinler" group, 65 "Tam metni oku"; rendered singly (scratchpad render.py)
- mobile: legal route app/legal/[doc].tsx (+ _layout Stack.Screen outside guards), legalDoc.ts parser + legalDoc.test.ts (drift + parse), scripts/legal_texts.py -> src/lib/legalTexts.ts, i18n legal.json
- mobile: LegalLink component; sign-up consents with links (Trans, Toggle label ReactNode); paywall legal block (renewsYearly/Monthly, cancelIos/Android, withdrawal, links; 'fine' removed)
- mobile: privacy.tsx "Metinler" group + analytics consent row; privacy-notice.tsx "Tam metni oku"; config consent versions analytics/renewal, renewalReminderDays [30,7], renewalRefundDays 30
- mobile: RenewalCard (Today + ListToday), purchaseState.renewalCardDue + test
- check.sh (no --db) passed once after mobile work
- docs: spec.md, README.md, CLAUDE.md (HANDOVER only real-person mention); store/*.md (names, promo, short desc, descriptions recounted, captions); copy deck renewal section
- evals: safety cases renamed + s62 (AI never diyetisyen), rubric with D159 + 4 D161 limits, safety.ts judge label, READMEs (62 messages)
- e2e/android/f41.yaml "Koçuna yaz"; store/screenshots make.py/capture.py; fixture group post "Koçum"
- 48 boards rendered singly (not WidgetPembe)
- migration 0026 dry-run in a rolled-back transaction on supabase_db_dilim-ai: applies; retention_sweep runs; cron job created; nothing persisted (checked)
- final gate (no --db): 182 boards 0 problems; rules_check reproduced; 305 foods; server 179 passed; evals 48 passed; mobile 253 passed; all checks passed
## Follow-ups (architect, after review)
- DONE privacy-notice §5 tr/en/de: replaced list deleted 12 months after replacement; legal_texts.py rerun; drift test ok
- DONE guarantee condition line under the paywall guarantee (boards 20, 165 + app key paywall.guaranteeCondition from PARAMS.guarantee days/minLoggedDays)
- DONE data-model.md (consent kinds, template renewal, retention_sweep, retention notes), contracts/api.md (push-jobs answer, retention job), contracts/agent.md (beslenme koçu, D159; D161 limits)
- DONE board 182 back -> Hesap (19); note says back returns to the opener
- gate (no --db) passed again: 179 / 48 / 253
## Now
- waiting for the architect: f109 done -> check.sh --db, screenshots, --png
## Left (after f109 is done)
- `bash scripts/check.sh --db` (runs supabase/tests incl. legal.test.ts and push-jobs renewal steps)
- `python3 design/build.py --png` (full; only changed boards rendered so far)
- simulator "iPhone 17e" screenshots in Turkish: welcome, Today, tab bar, coach chat, paywall, /legal/subscription-terms signed out, renewal card (needs a yearly active row expiring within 30 days)
## Commands
- bash scripts/check.sh ; bash scripts/check.sh --db
- deno test -A --config supabase/functions/deno.json supabase/tests/legal.test.ts supabase/tests/functions/push-jobs.test.ts
- python3 scripts/legal_texts.py (after any change in legal/)
- routes: /legal/terms, /legal/privacy-notice, /legal/subscription-terms, /legal/health-consent, /legal/guarantee-terms
## Decisions
- route files stay: app/(tabs)/dietitian.tsx (/dietitian), dietitian-notes.tsx; board files Diyetisyen.html, DiyetisyenKayit.html stay (links, png names)
- code identifiers/comments with "dietitian" stay (not user-facing); tables dietitian_* stay
- NOW: check.sh --db (f109 done)
- DONE check.sh --db: all passed (57 db tests); fixed push-jobs expectation (paid yearly renewing tomorrow is reminded)
- running: functions serve + Metro 8081 (logs in scratchpad serve.log metro.log)
- app on iPhone 17e via dev-client URL; user f110-deniz@example.com (yearly active, expires 2027-01-27)
- DONE screenshots build-state/f110-shots (welcome, legal-signed-out, today-renewal (tab bar), coach-chat, paywall); stopped Metro 8081 and my functions serve; demo's serve untouched
- DONE design/build.py --png (182 PNG); gate again all passed
