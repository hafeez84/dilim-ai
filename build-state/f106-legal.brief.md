You are a builder in the Dilim AI build harness. Project root: /Users/hafizullahqasemi/apps/dilim-ai. Read `AGENTS.md` first. Keep notes in `build-state/f106-legal.md` from the first minute: if you are cut off, another builder continues from them.

## Your work package: the legal part of the launch, without a lawyer (D156)

Read D156 in `specs/001-ai-dietitian-app/decisions.md`, section 1 of `specs/001-ai-dietitian-app/checklists/launch.md`, `store/guarantee.md`, `store/app-store.md` and `store/google-play.md` (privacy answers, the items for the lawyer), D151 (marketing lines) and the boards that show legal text (`design/boards.json`: privacy, consent, guarantee terms, board 65, board 169). The repository is **public**: no personal data of anyone goes into it.

### 1. Research, with sources (`legal/research.md`)
Answer each question from Turkish law and official sources (mevzuat.gov.tr, kvkk.gov.tr, ticaret.gov.tr, Reklam Kurulu decisions, gib.gov.tr, saglik.gov.tr, turkpatent.gov.tr). Cite the article or the page for every rule; mark plainly what you could not confirm. Where the law is unclear, give the safer reading. Keep each answer short: the rule, what it means for Dilim AI, what we do.
1. **"Diyetisyen"**: may an AI app call itself or its persona "diyetisyen", "yapay zekâ diyetisyen", "cebindeki diyetisyen"? (The regulation of the profession and its title; the rules on health advertising and on misleading commercial practice; any Reklam Kurulu decisions on diet or "diyetisyen" claims by apps.) Give the wording you recommend for the app's name line, the persona, the store subtitle and the two marketing lines of D151, and what must never be said (cures, guaranteed kilos, medical advice).
2. **KVKK**:
   - The privacy notice (aydınlatma) and explicit consent (açık rıza) for health data (weight, conditions, plate photos, the dietitian's list photo, health-app data), under article 6 as amended in 2024.
   - Transfer abroad under article 9 as amended (Supabase, the AI provider through OpenRouter, RevenueCat, Expo push, Apple and Google), including standard contracts and the notification to the Authority.
   - Whether a person publishing an app must register in VERBİS.
   - Retention and deletion.
   - What to do after a data breach.
3. **Consumer law for the subscription**: the Mesafeli Sözleşmeler Yönetmeliği:
   - the pre-contract information;
   - the right of withdrawal for digital content and how its exception is validly used;
   - automatic renewal;
   - what applies when Apple or Google is the seller.
4. **The result guarantee** (boards 109 to 115, `store/guarantee.md`, rule `guarantee` in `contracts/rules.md`): is the promise lawful as worded? Advertising rules on weight-loss claims; what wording keeps it clear and not misleading.
5. **Tax and liability for a person** publishing a paid app: GVK article 20/B (the exemption for app developers through a Turkish bank account, the withholding) and its current conditions, VAT on store sales, and when a company becomes necessary. No advice beyond what the sources say.
6. **Trademark**: search TÜRKPATENT's public database for "Dilim" and "Dilim AI" in classes 9, 42 and 44 (and 41). If it needs an e-Devlet login, stop and say so; never enter credentials. Report what you found.
7. **Licences**: Open Food Facts (ODbL), USDA, MET Norway (the weather, D130): what attribution each needs, and where the app shows it.

### 2. The texts (`legal/`, in tr, en and de; Turkish is the binding text)
- `privacy-notice` (aydınlatma metni);
- `health-consent` (açık rıza; separate, freely given, can be withdrawn; covers the photos and the dietitian's list);
- `cross-border` consent wording, if your research says one is needed;
- `terms` (kullanım koşulları), with:
  - a clear medical disclaimer: not a doctor or a registered diyetisyen;
  - no use under 18, in pregnancy or with an eating disorder without a doctor;
  - user content in groups;
- `subscription-terms`, including the withdrawal exception and renewal;
- `guarantee-terms`, aligned with `store/guarantee.md`.

Write them as Markdown that can later be served as web pages (the stores need a privacy policy URL). The data controller's name and address stay placeholders `[VERİ SORUMLUSU AD SOYAD]`, `[ADRES]`, `[E-POSTA]`: the owner fills them later. Do not guess them.

### 3. Into the app and the store
- Put the privacy notice, the consent and the terms where the app shows them: board 65 and the consent screens. Replace the placeholder text in `mobile/src/i18n/{tr,en,de}/*.json` with a short version and a link or screen for the full text, as the boards draw it; the placeholders for name and address come from `mobile/src/lib/config.ts`. If a board must change, change it and run `python3 design/build.py` (0 problems).
- Update the store files' privacy answers and their "for the lawyer" items to what your research found.
- **Do not change the word "diyetisyen" anywhere in the app or the boards yet.** Recommend it in your notes; the architect decides and a later package applies it.

### Files you own
`legal/` (new), `mobile/src/i18n/{tr,en,de}/` (only the legal and consent keys), `mobile/src/lib/config.ts` (the placeholders), the boards with legal text and `design/boards.json` if needed, `store/guarantee.md`, `store/app-store.md` and `store/google-play.md` (privacy and legal sections only), your notes. **f107 runs at the same time** and owns `contracts/rules.md`, `rules.ts`, `data/foods/`, `evals/` and the safety copy. Touch none of them. Do not edit `checklists/launch.md` or `decisions.md`: the architect does.

### Running things
- Web research is allowed.
- Never send the owner's e-mail or any personal data anywhere, and fill in no forms.
- Do not start or reset the Supabase stack (f107 owns it), and do not run `scripts/check.sh --db`.
- Never touch the owner's demo (`~/apps/dilim-ai-demo`, ports 5532x, Metro 8082, simulator "iPhone 17").
- No paid model calls.

### Checks
- `python3 design/build.py`: 0 problems.
- In `mobile/`: `npx tsc --noEmit`, `npx expo lint`, and the i18n and accessibility tests (`deno test` on `mobile/src`) pass.
- Every key exists in tr, en and de with the same placeholders.
- If you changed a screen, a screenshot of it beside its board, on the simulator "iPhone 17e" with your own Metro on 8081, stopped at the end.

### Report
Finish your notes with:
- the answer to each research question in one or two lines, with its source;
- the recommended wording for "diyetisyen";
- the files changed;
- what could not be confirmed;
- what still needs the owner.

**Do not commit.**
