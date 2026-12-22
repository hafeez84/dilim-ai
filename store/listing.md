# Store listings: index

Everything the two stores ask for is in three files, written on 22 December 2026 (package f68,
task T165) from what the code does. The first draft of 18 December is replaced by them; its text
now lives only there.

| File | What it holds |
|---|---|
| `app-store.md` | App Store Connect, page by page: names, subtitle, promotional text, description, keywords, what's new, URLs, categories, age rating, App Privacy labels, subscriptions, review notes, export compliance, HealthKit, Sign in with Apple, account deletion. Turkish, English, German. |
| `google-play.md` | Play Console: title, short and full description, graphics, content rating, target audience, Data safety, health apps and Health Connect declarations, app access, subscriptions. Turkish, English, German. |
| `screenshots.md` | The eight pictures both stores share: route, data state, headline and sub-line in three languages, sizes. Picked up by package f69. |
| `guarantee.md` | What the publisher does with a result-guarantee claim (unchanged). |

Each of the first two files begins with "Waiting for the owner": the accounts, legal name,
address, support and privacy URLs, trial length, the lawyer's answers and the tax forms that only
the owner can supply. Fields that need them hold the project's [BRACKET] placeholders.

## What must not be claimed

- No medical claim: the app does not diagnose, treat, cure or prevent anything, and says so in
  every description (Google requires that sentence for non-medical health apps).
- "Diyetisyen" is used only if the lawyer allows it; otherwise every "diyetisyen" becomes
  "beslenme koçu" (open). `app-store.md` and `google-play.md` give the fallback names.
- No promise of a weight: the guarantee is described exactly as the lawyer approves it (open);
  the wording follows boards 109 to 115. "Lose X kg" and "in N days" are never written.
- Prices are named only with the subscription disclosure block, as Turkey's prices.
- The Ramadan mode is not advertised with iftar or sahur times until the owner supplies them
  (D79): the first release's description lists it as "the day planned around iftar and sahur",
  which stays true only after the times are loaded: remove that bullet if the release ships first.

## Open items that touch the launch checklist (`checklists/launch.md`, section 7)

- The privacy answers now declare approximate location as collected (a province derived from one
  low-accuracy reading is stored), health data, photos, user content, purchases, push token and
  user id as collected and none as tracking or shared. The checklist's line "approximate location
  ... not collected" no longer matches; the owner or the architect updates it.
- Code the stores will test and that is not in the store files: Sign in with Apple on and token
  revocation on deletion, the Android manifest's extra permissions, the Terms and privacy links
  on the paywall (all listed in `app-store.md` and `google-play.md`).
- Task T165 stays open until the pictures of `screenshots.md` exist and the owner's items are in.
