# Legal texts

Written by the harness from Turkish law (D156); the research and its sources are in `research.md`.
The Turkish texts in `tr/` are binding; `en/` and `de/` are translations. Each file is Markdown to be
served as a web page (the stores need a privacy policy URL); the URLs go to `config.legal` in
`mobile/src/lib/config.ts`.

| File | What |
|---|---|
| `privacy-notice.md` | Aydınlatma metni (KVKK art. 10): read, not accepted |
| `health-consent.md` | Açık rıza for health data (KVKK art. 6(3)(a)), separate from the notice |
| `terms.md` | Kullanım koşulları: medical disclaimer, age and health limits, groups |
| `subscription-terms.md` | Pre-contract information, withdrawal exception, renewal |
| `guarantee-terms.md` | Result guarantee, aligned with `store/guarantee.md` and rule `guarantee` |
| `breach.md` | Internal: what to do after a data breach (English only) |

No cross-border consent text: regular transfers abroad need standard contracts, not consent
(`research.md` 2.2). The data controller's name and e-mail are filled in (D164). There is no postal address, at the owner's request: applications go by e-mail (`h.qasemy@gmail.com`); a KVKK application that arrives in writing is answered by the owner.
