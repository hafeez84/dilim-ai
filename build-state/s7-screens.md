# s7-screens (subscription and guarantee screens, purchases module)

Tasks: T118, T119, T120, T121 (app part), T125. Simulator "iPhone 17e". Test user deniz-a@example.com.

## Done
- read briefs and documents
- installed react-native-purchases 11.1.1 (12.x is SPM-only: its PurchasesHybridCommon 21.x is not on CocoaPods trunk; v12 README says Expo apps with CocoaPods deps use v11)
- prebuild --clean done (no DEVELOPMENT_TEAM; entitlements only aps-environment)

## Now
- npx expo run:ios --device "iPhone 17e" --no-bundler (log scratchpad/runios.log), then install on B

## Left
- install react-native-purchases, rebuild once, both sims, check no DEVELOPMENT_TEAM, tell architect "rebuild done"
- purchases.ts (+ pure tested part)
- paywall 20, guarantee 109, why 103, locked Today 102, subscription_required -> paywall
- profile/subscription 62/81/104/105, sheet 106, profile/guarantee 110-115
- i18n tr/en/de subscription.json guarantee.json
- compare boards, walk, checks

## Decisions

## Commands
