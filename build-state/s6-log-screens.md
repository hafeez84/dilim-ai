# s6-log-screens (US6 screens: T111 manual+voice, T112 exercise+water, T113 day detail, speech module)

Simulator: "iPhone 17e B" (DILIM_SIM="iPhone 17e B"). Pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us6-log/

## Done
- expo-speech-recognition 58.2.0 pinned in package.json; plugin + NSMicrophone/NSSpeechRecognition texts (app.config.ts ios.infoPlist + mobile/locales/{tr,en,de}.json)
- expo-camera: dropped `microphonePermission: false` (it deleted the mic text); recordAudioAndroid:false kept
- rebuild done: prebuild --clean, run:ios on 17e B, simctl install on 17e; adhoc, TeamIdentifier not set; both --session OK; "rebuild done" sent
  app: ~/Library/Developer/Xcode/DerivedData/DilimAI-eigezpotoscndxaqnzxzsncltpuj/Build/Products/Debug-iphonesimulator/DilimAI.app

## Now
- reading docs and code, then logging.ts and screens

## Left
- read docs, boards 50-54
- logging.ts, food/manual, food/voice, exercise, water, day/[date], Today wiring, _layout routes, i18n log/day
- side-by-side, walk, checks, report

## Decisions

## Commands
- test user: see brief (deniz-b@example.com, createReference history:true)
