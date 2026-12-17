# s5-progress-screens (builder, US5 screens T096-T101 + expo-store-review)

## Done
- read brief, CLAUDE.md, HARNESS.md, decisions.md, spec US5, contracts, boards 34-38, 93, 94, 108
- expo-store-review ~58.0.3 installed (npx expo install); no config plugin needed
- rebuild done once: prebuild --clean, run:ios on "iPhone 17e B", simctl install+launch on "iPhone 17e"
  - pbxproj: no DEVELOPMENT_TEAM; app signature adhoc, TeamIdentifier not set
  - both sims answer --session (deniz-b, deniz-a)

## Now
- screens

## Left
- screens: weigh-in (35/94), target-reached (93), weekly-review (36, T100 rating rule), progress tab (34), badges (37), weight-history (38)
- wirings: Today streak pill -> badges, chat open_weigh_in -> weigh-in, weigh-in reminder -> weigh-in
- api.ts weighIn, i18n progress.json tr/en/de
- compare boards, walk when functions ready, checks

## Decisions
- (see report)

## Commands
- sim: DILIM_SIM="iPhone 17e B" python3 scripts/shot.py ...
- test user: deniz-b@example.com
- built app: ~/Library/Developer/Xcode/DerivedData/DilimAI-eigezpotoscndxaqnzxzsncltpuj/Build/Products/Debug-iphonesimulator/DilimAI.app
