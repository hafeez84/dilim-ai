# s7-screens (subscription and guarantee screens, purchases module)

Tasks: T118, T119, T120, T121 (app part), T125. Simulator "iPhone 17e". Test user deniz-a@example.com.

## Done
- read briefs and documents
- installed react-native-purchases 11.1.1 (12.x is SPM-only: its PurchasesHybridCommon 21.x is not on CocoaPods trunk; v12 README says Expo apps with CocoaPods deps use v11)
- prebuild --clean done (no DEVELOPMENT_TEAM; entitlements only aps-environment); run:ios OK, adhoc signed; installed+launched on B; architect told 'rebuild done'

## Now
- switching access to rpc('subscription_access') (architect, build-state/s78-shapes.md); then screens

## Left
- purchases.ts (+ pure tested part)
- paywall 20, guarantee 109, why 103, locked Today 102, subscription_required -> paywall
- profile/subscription 62/81/104/105, sheet 106, profile/guarantee 110-115
- i18n tr/en/de subscription.json guarantee.json
- compare boards, walk, checks

## Decisions
- access = rpc subscription_access: active|grace|claimed|none (not rebuilt from the row)
- refused AI call: api.ts errorOf sets paywallRequest; Today (where every caller returns) pushes /paywall
- paywall opens by itself once after first advice (AsyncStorage paywall-shown:<user>), from Today
- dev mode only when no key AND __DEV__; product ids dilim_ai_yearly/monthly
- pure part: mobile/src/lib/purchaseState.ts (+test): trialDates, periods, guaranteeInputs

## Commands
- deno test -A mobile/src/lib/purchaseState.test.ts
- fixture: deno run -A --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=deniz-a@example.com --subscription=trial|active|cancelled|expired|grace|none  --guarantee=claimable|claimed|met|not_eligible
- presets: /?preset=locked|unverified, /profile/subscription?preset=..., /profile/guarantee?preset=...
