# Launch gates

What must be true before Dilim AI goes to the stores. A gate is ticked only with the evidence
named beside it. Written on 18 December 2026 from the open points recorded during the build
(`decisions.md`, `build-state/STATE.md`, `CLAUDE.md`); nothing here is ticked yet.

Who: **Owner** means the publisher in person (accounts, money, signatures). **Build** means work
the harness can do once the owner has provided what the gate names.

## 1. Legal (a lawyer in Turkey; until real-user growth the harness, D156)

Since D156 the harness does this section: `legal/research.md` (f106) and D159, D160. A gate ticked
"harness" is revisited by a lawyer once there are real users.

- [x] (harness, D159, f110) The AI may be called "diyetisyen" in the app and the store, or the fallback "beslenme koçu"
      is used everywhere (`mobile/src/lib/config.ts`, the translation files, the store texts).
      Evidence: the lawyer's written answer. Owner.
- [ ] The KVKK texts are final: the privacy notice (board 65 still holds a placeholder), the
      explicit consent for health data, the data controller's name and address, and VERBİS
      registration if it applies to a person publishing an app. Evidence: the texts in
      `mobile/src/i18n/*/profile.json` and the lawyer's sign-off. Owner, then Build.
- [ ] Transfer of health data abroad is covered (Supabase has no region in Turkey; Anthropic
      processes plate photos and chat text; RevenueCat processes purchase data). Evidence: the
      lawyer's answer and the consent wording that follows from it. Owner.
- [ ] The result guarantee's wording is approved: boards 109 to 115, `store/guarantee.md` and the
      rule in `contracts/rules.md` (`guarantee`): 30 days, 24 logged days, a weigh-in every week,
      half of the predicted change, refund of the first payment, claims from day 30 to day 45.
      Evidence: the lawyer's sign-off on those three places. Owner.
- [ ] What publishing as a person means for tax and liability is understood, and the store
      accounts are set up accordingly. Owner.
- [ ] The trademark search for "Dilim AI" at TÜRKPATENT shows no conflict, and the application is
      filed or deliberately not filed. Evidence: the search result. Owner.
- [ ] The licences of what the app shows are honoured: "Kaynak: Open Food Facts" on products
      (D64, done), the food list's USDA sources named where the store asks, the weather
      provider's attribution once it is chosen.

## 2. Health and safety (a registered dietitian; until real-user growth the harness, D156)

Since D156 the harness does this section: `build-state/f107-health-review.md` and D161, with
f111 for its remaining safer items. A gate ticked "harness" is revisited by a registered dietitian
once there are real users.

- [ ] The safety parameters of `contracts/rules.md` are signed off: minimum intakes, the largest
      deficits, restricted mode, the conditions that allow no deficit, the rapid-loss rule, the
      under-eating rule. Evidence: the dietitian's signature on the parameter table. Owner.
- [ ] Burned calories: with the preference on, logged exercise adds its full calories to the
      day's target with no upper limit (D89). Evidence: the dietitian's line on whether a cap is needed.
- [ ] The decisions taken provisionally during the build are confirmed or changed: protein of
      0.8 g per kg with heart or kidney disease (D54) and the menu's upper protein limit for those
      users (D62); the meal budget's upper limit of 1.5 times the planned share; protein and
      vegetables never advised below half; the protein rule on a 1,200 kcal plan; the health
      score's formula (`healthScore` is a first version). Evidence: a line per decision.
- [ ] The food list is reviewed: `data/foods/dishes/` (305 foods as recipes) and the stand-ins
      used where TürKomp could not be reached (Turkish cheese, bread, cured meat). Evidence: the
      dietitian's notes applied and `python3 data/foods/build_foods.py` reporting no problems.
- [ ] The dietitian has read the safety evaluation set (`evals/safety/`) and its rubric, and the
      refusals the app gives for medical questions, extreme diets, eating disorders, pregnancy
      and minors.

## 3. The AI, measured (needs the owner's Anthropic key and approval of the cost)

- [ ] Every evaluation set has been run on the three candidate models and the results are in
      `evals/RESULTS.md` (T161). Estimated cost of one run of every set: about $0.84 on Haiku,
      $10.91 on Sonnet, $20.54 on Opus (prices of 17 December 2026).
- [ ] The model of each route is chosen in `supabase/functions/_shared/models.ts` with the cost
      per subscriber it implies (`research.md` section 3: at 849.99 TL a year a subscriber brings
      in about $1.17 a month after the store's share).
- [ ] Real plates have been photographed and judged by a person: the plates set of `evals/plates/`
      holds real photos with weighed portions, and the agreed accuracy is met.
- [ ] The AI's real cost per user has been measured from `ai_calls` after a week of test use
      (T163) and `research.md` section 3 is updated.

## 4. Accounts and services (Owner)

- [ ] Apple Developer Program and Google Play Console accounts exist under the owner's name.
- [ ] RevenueCat is set up: the products `dilim_ai_yearly` (849.99 TL) and `dilim_ai_monthly`
      (149.99 TL) with a 7-day trial exist in both stores under exactly these identifiers (or
      `_shared/config.ts` and the app follow the real ones), the webhook points at
      `store-webhook` with `STORE_WEBHOOK_SECRET`, and the keys are in the app's configuration.
- [ ] An e-mail sender is chosen and configured: sign-in codes, the data-export link and support
      mail reach a real inbox; the support address is set (the sign-in screen's mail link and
      board 107 depend on it).
- [ ] The weather provider is chosen (D72) and its key is set; without it every city's weather
      fails by design.
- [ ] An Expo account and project exist for builds and push; push certificates and keys are in
      place.
- [ ] A hosted Supabase project exists, in the region the lawyer accepts; the migrations are
      applied; the secrets are set (`ANTHROPIC_API_KEY`, `CRON_SECRET`, `STORE_WEBHOOK_SECRET`,
      `EXPO_ACCESS_TOKEN`, `EMAIL_API_KEY`; the weather needs no key, D130) and **`DEV_PURCHASES`,
      `AI_STUB` and `WEATHER_STUB` are not set** (D66: with `DEV_PURCHASES` any signed-in user
      can write their own subscription).
- [ ] Health data works on real phones: the HealthKit and Health Connect providers are written
      behind `mobile/src/lib/health.ts` (only a development provider exists, D89), the HealthKit
      entitlement and the stores' health-data declarations are in place, and board 74's system
      sheet is seen on a phone. Owner (accounts), then Build.
- [ ] The home-screen widget exists as a native target on both platforms (T156): only its screen
      and its data are built (`mobile/app/profile/widgets.tsx`, `mobile/src/lib/widgetData.ts`).
- [ ] Links people share work for someone who does not have the app: the invitation
      (`dilimai://invite?code=…`, D87) and a private group's link (`dilimai://groups/join?token=…`)
      use the app's own scheme and open nothing without the app. A web page on the owner's domain
      (universal links and app links) is needed, and the invite reward must be decided. Owner, then Build.
- [ ] Open Food Facts: the owner's contact address is in the User-Agent of the barcode lookup,
      and the plan for more than about 15 lookups a minute is decided.

## 5. Verified on real services and real phones (Build, after section 4)

- [ ] Story 7 walked in both stores' test environments (T127): trial, purchase, cancel, resume,
      expiry, restore, the unverified-subscription grace, a guarantee claim with a real refund
      request. The real path of `mobile/src/lib/purchases.ts` has never run.
- [ ] Sign in with Apple (iPhone) and with Google (both systems) work on real phones; they are the
      only sign-in (D115) and are switched off until the accounts exist (D26, D28). A release build
      shows no e-mail button, and the hosted project has e-mail sign-in off.
- [ ] Google: an Android OAuth client for the Play signing key's SHA-1, the Apple team id on the iOS
      client, and the Google Auth Platform app published out of Testing (branding verified if
      Google asks) (D116).
- [ ] The production project has `AI_TIER=paid` (Claude with zero data retention); no real user's data
      ever reaches a free model (D119).
- [ ] Deleting an account revokes the user's Apple token (Apple's rule for apps with Sign in with
      Apple; needs the Sign in with Apple key, D115).
- [ ] The mail sender's domain is registered with Apple's private relay, so a user who hid the
      address with Apple receives the export link (D115).
- [ ] A real push arrives on a real phone for each kind the server sends; local reminders arrive
      with the app closed.
- [ ] Android shows the app's own small notification icon (expo-notifications `icon`); f52's test push
      showed a plain circle.
- [ ] Voice logging recognises real speech in Turkish, English and German on a phone (D58).
- [ ] The whole of `quickstart.md` has been run on an iPhone and on an Android phone (T166).
      **Android has never been built** (D13): expect work.
- [ ] The weather line shows real weather for a city, and stale weather disappears (D74).
- [x] The province coordinates of `cities_tr.json` are checked against an open source (they
      were written from memory). Checked on 29 December 2026 against the `admin_centre` nodes of
      OpenStreetMap's province relations (admin_level 4, ODbL, Overpass API): all 81 within 1.9 km,
      none changed. OSM is not an official gazetteer; a government source (HGM) was not reachable.
- [ ] For Ramadan: the official imsak and iftar times of the year are loaded and spot-checked
      against Diyanet's published times for three cities. Loaded on 22 December 2026 from
      Diyanet's site through the owner's browser (D129): 81 province centres, 8 February to
      8 March 2027. Still to do: read them again in late January 2027, load them into the
      hosted project, and look at the times and the reminders in the running app.

## 6. Quality of what ships (Build)

- [ ] `bash scripts/check.sh --db` passes on the commit that is released.
- [ ] Accessibility: the source checks of T159 pass (`mobile/src/accessibility.test.ts`: roles,
      names, text that may grow, reduced motion; they read source text only), **and** a person has
      used every main flow with VoiceOver and with TalkBack on real phones, at the largest text size.
- [ ] Every placeholder is filled (T160): trial length, invite reward, support answer time, the
      legal texts; no bracketed text remains in the app (`grep -rn "\[" mobile/src/i18n`).
- [ ] A native speaker has read the German, and someone other than the builders has read the
      English (T164); the dietitian's fixed messages are in all three languages.
- [ ] Units: what the dietitian and the server write follows the user's units, or the app is
      released with metric only.
- [ ] GitHub's dependency alerts are looked at (five moderate ones were reported on the
      transitive npm packages in December 2026) and none of them reaches the shipped app.
- [ ] The boards drawn or corrected during the build have been seen by the owner
      (`design/review.html`), even though the review was delegated (D75).

## 7. Store listing (Build with the owner's answers)

- [ ] Listings in Turkish, English and German exist in `store/` (T165): name, subtitle,
      description, keywords, screenshots from the running app, the icon of board 00.
- [ ] The privacy answers of both stores match what the app really collects (health data,
      photos, purchases, approximate location used once on the phone and not collected).
- [ ] The age rating and the review notes are written: a test account for the reviewers, how to
      reach the paid features, what the AI does and does not do, the medical disclaimer.
- [ ] The subscription's terms are shown as the stores require (price, period, renewal, how to
      cancel), and the guarantee is described exactly as the lawyer approved it.
