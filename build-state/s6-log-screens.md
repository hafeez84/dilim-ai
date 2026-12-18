# s6-log-screens (US6 screens: T111 manual+voice, T112 exercise+water, T113 day detail, speech module)

Simulator: "iPhone 17e B" (DILIM_SIM="iPhone 17e B"). Pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us6-log/

## Done
- expo-speech-recognition 58.2.0 pinned in package.json; plugin + NSMicrophone/NSSpeechRecognition texts (app.config.ts ios.infoPlist + mobile/locales/{tr,en,de}.json)
- expo-camera: dropped `microphonePermission: false` (it deleted the mic text); recordAudioAndroid:false kept
- rebuild done: prebuild --clean, run:ios on 17e B, simctl install on 17e; adhoc, TeamIdentifier not set; both --session OK; "rebuild done" sent
  app: ~/Library/Developer/Xcode/DerivedData/DilimAI-eigezpotoscndxaqnzxzsncltpuj/Build/Products/Debug-iphonesimulator/DilimAI.app

- logView.ts (pure) + logView.test.ts: 10 pass (glasses, manualItem, minutesByKind, healthTip)
- shapes read: build-state/s6-shapes.md (0006 applied, no reset)

- written: logging.ts, app/food/manual.tsx, food/voice.tsx, exercise.tsx, water.tsx, day/[date].tsx, Today card -> day detail, _layout routes (food/search, food/[id], food/manual, food/voice sheet, exercise, water sheet, day/[date]; add uses shared `sheet` options), i18n log/day tr/en/de, TextField small+labelColor, Icon mic, Sheet KeyboardAvoidingView
- rules.ts healthChecks, chooseSlot, openSlots, minutesOf, waterGoal landed: used, no stopgaps left
- tsc clean, eslint clean on my files

## Now
- screenshots of 50-54 on 17e B, compare with boards

## Waiting
- text kind response + stub case name (server builder) for the voice walk

## Left
- read docs, boards 50-54
- logging.ts, food/manual, food/voice, exercise, water, day/[date], Today wiring, _layout routes, i18n log/day
- side-by-side, walk, checks, report

## Decisions
- D60 (architect): voice follows board 51: Bitir ve ekle -> meal-advice text -> items logged at once, eaten in full, source voice, slot from the answer, eaten_at now (dev clock) -> Today. No scan/advice. Error: stay on voice, keep transcript, general error line (weigh-in copy), type / manual. Offline: no queue.
- scan.ts change 1 landed (food builder): MealAdviceRequest kind text, MealSource, mealRecord(advice, eaten, source)
- D61: tip templated (praise first full check: protein,fibre,vegFruit,sugar,sodium; suggest fewest points, ties vegFruit,fibre,protein,sugar,sodium); healthChecks + chooseSlot move to rules.ts by server builder
- voice meal: advice fields nulled (budget/advised/verdict/advice_text/ate_as_advised, items advised_fraction) since no advice was given; eaten in full
- manual: grams 100 (ponytail), category mixed, fibre/sugar/sodium 0, empty portion -> "1 porsiyon"; own food inserted when Yemeklerime kaydet; item.food_id = own food
- health card hidden on a day with no meal (rule gives 8 on an empty day) and for eating_disorder_history or show_health_score=false (FR-182)
- water/exercise take ?date= (default today, dev clock); Kaydet/glass -> router.back()

## Commands
- test user: see brief (deniz-b@example.com, createReference history:true)
