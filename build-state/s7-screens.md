# s7-screens (subscription and guarantee screens, purchases module)

Tasks: T118, T119, T120, T121 (app part), T125. Simulator "iPhone 17e". Test user deniz-a@example.com.

## Done
- read briefs and documents
- installed react-native-purchases 11.1.1 (12.x is SPM-only: its PurchasesHybridCommon 21.x is not on CocoaPods trunk; v12 README says Expo apps with CocoaPods deps use v11)
- prebuild --clean done (no DEVELOPMENT_TEAM; entitlements only aps-environment); run:ios OK, adhoc signed; installed+launched on B; architect told 'rebuild done'

## Now
- comparing screens with boards on iPhone 17e (fixtures for states); done: 20, 103, 109, 102, 62, 110, 81, 104, 105 (look right); 106, 111, 112-115 match; walked: cancel -> 104, resume -> 62, restore, claim (row requested, access claimed, 2nd claim same), claimed: Today no card, tabs -> paywall -> 113
- claimed users are never sold to: paywall redirects to /profile/guarantee; Today shows no card
- walked new user walk-us7@example.com (sign-up on sim): free advice -> paywall by itself -> not now -> locked Today -> photo/tab -> paywall -> restore nothing -> trial -> 15 -> 13 -> advice works -> profile -> subscription -> cancel 104 -> devExpire -> locked -> photo -> paywall (no-trial variant) -> buy -> open
- consent_required: refusal.ts (+test) shared with subscription_required; walked withdrawn consent: photo, menu, chat -> /profile/privacy
- profile routes added inside planSaved guard; signed out /profile -> welcome
- checks pass: tsc, lint, expo-doctor 20/20, deno test mobile/src 93 passed
- NOW: final report
- dev-purchase shape: {action:'dev-purchase', product:'yearly'|'monthly', kind: trial|purchase|cancel|expire|restore|resume}; claim {action:'guarantee-claim'}
- architect allowed: edit app/(tabs)/_layout.tsx (locked: menu/dietitian tabs -> /paywall) DONE

## Done (code)
- purchases.ts, purchaseState.ts(+test), refusal.ts(+test) via api.ts errorOf, paywall/why/guarantee, profile/subscription, profile/guarantee, Today locked + paywall triggers, _layout routes + GraceNotice + identify; i18n tr/en/de subscription+guarantee; Icon minusCircle/shield/alert; Button danger/quiet
- tsc, lint, keys test pass

## Left
- nothing but the report (all boards compared, walk done, checks pass)

## Decisions
- access = rpc subscription_access: active|grace|claimed|none (not rebuilt from the row)
- refused AI call (subscription_required, consent_required): api.ts errorOf -> refusal.ts; Today (where every caller returns) pushes /paywall or /profile/privacy
- paywall opens by itself once after first advice (AsyncStorage paywall-shown:<user>), from Today
- dev mode only when no key AND __DEV__; product ids dilim_ai_yearly/monthly
- pure part: mobile/src/lib/purchaseState.ts (+test): trialDates, periods, guaranteeRows (rows -> rules.ts guaranteeStart/dayLogs/guarantee, D70)
- chat.ts: ordering moved to pure chatOrder.ts (+test), trial_ending ranks as dietitian's (architect allowed)

## Commands
- scratchpad/fixture.sh [--history] [--subscription=X] [--guarantee=Y]: recreate deniz-a, sign in, Turkish
- scratchpad/used.sh: mark free advice used (service role)
- deno test -A mobile/src/lib/purchaseState.test.ts
- fixture: deno run -A --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --subscription=trial|active|cancelled|expired|grace|none  --guarantee=claimable|claimed|met|not_eligible

## Follow-up package (after report accepted)
1. board 105 picture showed home screen: find cause (left foreground vs crash), capture sheet beside 105
2. paywall: three dates with full sentences + guarantee row visible above button on iPhone 17e (tighten spacing)
3. swallowed first tap on "7 gün ücretsiz dene": find cause; sign up two more fresh users, count taps
4. trial eligibility in real path (RevenueCat eligibility check): not eligible -> no-trial version; unknown -> trial if product says so
5. new board after last number: Today locked for a user whose trial/subscription ended (started_at set): subscribe copy with full amount; build.py 0 problems, PNG; build + compare (--subscription=expired, free_advice_used true)
6. toast neutral variant (no check) for "nothing found"
Status:
- 1 done: no crash (same PID 72296, no new crash report); first Maestro run of the session started its driver and left the simulator on the home screen; side104-105.png regenerated with the sheet
- 2 done: paywall spacing tightened; tr/en/de all show 3 dates + guarantee above the button (German lines shortened)
- 3 done: plans wait for loaded state (getPlans(row)); experiments A/B/C + 2 fresh sign-ups (walk-us7b, walk-us7c): first tap worked each time
- 4 done in code: getPlans uses checkTrialOrIntroductoryPriceEligibility + trialFor (pure, tested); unverified
- 6 done: Toast `neutral` prop (no check) for nothing to restore
- 5 done: board 123 BugunAbonelikBitti (design/screens, boards.json, png/123-...), built in Today (lock 'renew') and subscription screen; side123.png
- extra: guarantee weights through formatWeight (units from profiles.units), tr promise _imperial variants (lb’yi, lb’den); lb pictures lb-guarantee.png
- checks pass: tsc, lint, expo-doctor 20/20, deno 97 passed, build.py 0 problems
- follow-up accepted; last: trialFor D71 (iOS unknown -> no trial, android product data), guaranteeRowShown (pure, tested) hides row for unpaid ended trial; checked expired + trial fixtures (guarantee-row.png)
- DONE
