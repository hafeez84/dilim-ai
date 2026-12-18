# s7-screens (subscription and guarantee screens, purchases module)

Tasks: T118, T119, T120, T121 (app part), T125. Simulator "iPhone 17e". Test user deniz-a@example.com.

## Done
- read briefs and documents
- installed react-native-purchases 11.1.1 (12.x is SPM-only: its PurchasesHybridCommon 21.x is not on CocoaPods trunk; v12 README says Expo apps with CocoaPods deps use v11)
- prebuild --clean done (no DEVELOPMENT_TEAM; entitlements only aps-environment); run:ios OK, adhoc signed; installed+launched on B; architect told 'rebuild done'

## Now
- comparing screens with boards on iPhone 17e (fixtures for states); done: 20, 103, 109, 102, 62, 110, 81, 104, 105 (look right); 106, 111, 112-115 match; walked: cancel -> 104, resume -> 62, restore, claim (row requested, access claimed, 2nd claim same), claimed: Today no card, tabs -> paywall -> 113
- claimed users are never sold to: paywall redirects to /profile/guarantee; Today shows no card
- NOW: full walk with a new user signed up on the simulator
- dev-purchase shape: {action:'dev-purchase', product:'yearly'|'monthly', kind: trial|purchase|cancel|expire|restore|resume}; claim {action:'guarantee-claim'}
- architect allowed: edit app/(tabs)/_layout.tsx (locked: menu/dietitian tabs -> /paywall) DONE

## Done (code)
- purchases.ts, purchaseState.ts(+test), api.ts paywallRequest, paywall/why/guarantee, profile/subscription, profile/guarantee, Today locked + paywall triggers, _layout routes + GraceNotice + identify; i18n tr/en/de subscription+guarantee; Icon minusCircle/shield/alert; Button danger/quiet
- tsc, lint, keys test pass

## Left
- compare boards (20,62,81,102-106,109-115), walk with dev-purchase when architect sends shapes (account 404 until then), checks, report

## Decisions
- access = rpc subscription_access: active|grace|claimed|none (not rebuilt from the row)
- refused AI call: api.ts errorOf sets paywallRequest; Today (where every caller returns) pushes /paywall
- paywall opens by itself once after first advice (AsyncStorage paywall-shown:<user>), from Today
- dev mode only when no key AND __DEV__; product ids dilim_ai_yearly/monthly
- pure part: mobile/src/lib/purchaseState.ts (+test): trialDates, periods, guaranteeRows (rows -> rules.ts guaranteeStart/dayLogs/guarantee, D70)
- chat.ts: ordering moved to pure chatOrder.ts (+test), trial_ending ranks as dietitian's (architect allowed)

## Commands
- scratchpad/fixture.sh [--history] [--subscription=X] [--guarantee=Y]: recreate deniz-a, sign in, Turkish
- scratchpad/used.sh: mark free advice used (service role)
- deno test -A mobile/src/lib/purchaseState.test.ts
- fixture: deno run -A --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --subscription=trial|active|cancelled|expired|grace|none  --guarantee=claimable|claimed|met|not_eligible
