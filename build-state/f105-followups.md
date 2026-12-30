# f105 follow-ups (D155) -- builder notes
## Left
1 reload cover  2 list day on generating/plan  3 "X yerine Y" replaces  4 gallery picker
5 list/* guard  6 Today card unconfirmed list  7 zeytinyağlı group  8 FR-001  9 Android walk
## Done
- 7: build_foods.py check: free_vegetable must be <= 150 kcal/portion; 13 dishes -> none (zeytinyağlılar, imam bayıldı, kızartma, şakşuka, mücver, yumurtalı ıspanak, güveç, karnabahar, gavurdağı); README rules; regenerated foods_tr.csv, supabase/seed/foods.sql. Chose `none` (new group needs a migration check constraint, 0024)
- 3: dietitianList.ts replacedIndex + correctLine (test in dietitianList.test.ts, 13 pass); check.tsx uses correctLine, LineSheet inOption is a function -> "Kivinin yerine, Seçenek 3'te"; i18n line.instead tr/en/de
- 1 (code): accent.ts resumePending; _layout useResumeCover: canvas + BrandMark 96 cover while resuming, stack animation 'none' meanwhile, wait 150 ms then fade 200 ms (reduce motion: 0). Not yet seen running.
- 5: list/camera, list/reading, list/check under planSaved guard in _layout
- 2: list user (answers.dietitianList) -> generating: listText + listLines; plan-ready: listTitle/listSummary, no DailyTarget, list steps (list, swap, eat, weighKeep). No board: copy mine (tr/en/de). The list is not read yet at plan time (D154 (2)), so no number can be shown.
- 4: expo-image-picker ~58.0.10 (npx expo install; lock 58.0.10), plugin photosPermission:false; list.ts pickListPhoto; 169 + camera's gallery button use it (onGallery prop removed); galleryLater text removed
- 6: list.ts refreshList also reads the newest row: status 'read' -> state.unfinished (ReadList, day_kcal by dayRange); useUnfinishedList; components/list/UnfinishedListCard.tsx (locked-card style, no board) in TodayView and ListToday; readKeptPhoto refreshes; i18n list.unfinished tr/en/de
## Now
- tsc/lint/tests, then FR-001, then running (iOS rebuild needed: new native module)
- 8: spec.md FR-001 rewritten (17 questions, ~3 min, D141/D142; list users skip goal/target/pace)
- tsc clean, expo lint clean, deno test mobile/src 241 passed
- gate running in bg (log in scratchpad gate.log); iOS rebuild: npx expo prebuild -p ios --no-install && npx expo run:ios --device 7393B9C5-0F3A-432C-B2F5-26C4090F1C6F --no-bundler
- gate --db: all checks passed (db tests 55 passed / 422 steps)
- running (mine): functions serve pid 39436, Metro 8081 pid 39945 (npx); iOS dev app rebuilt on iPhone 17e
- walk iOS list user: build-state/f105-shots/list.sh (list-signup.yaml, list-questions.yaml, list-code.yaml)
- iOS walked (dev build, iPhone 17e, en): 169 gallery -> PHPicker (no permission prompt) -> kept -> questions; 18-list.png (list plan, no target); 172 after account; correction replaced kivi (172-corrected.png: Option 3 = yulaf + mandalina, 375); relaunch -> Today card (today-unfinished.png) -> Check it -> 172 from the server -> 173 "Instead of Kivi, Option 3" (173.png). Generating (153) shot not taken (maestro missed it)
- 1 seen: reload-after.mp4 / reload-after-frames.png: Continue -> ~1.4 s black with dev "Loading from Metro / Downloading" banner (native, dev client) -> cover (mark) 0.3 s -> fade -> board 03 directly; no welcome, no animated pushes
## Now
- Android retry; then stop processes and hand back
- emulator Dilim_AI_Pixel started by me: pid 49859
- Android build 1 failed: "CommandError: Expo stopped waiting for the ADB device property/boot query" (host load avg ~115, macOS searchpartyd at ~1376 % CPU, not ours). Retry once (architect: at most one), log scratchpad and-build2.log
- architect 03:36: skip the iOS Release measurement
- Android retry failed the same way (rc=1, and-build2.log). Point 9 NOT done: no Android build, no pink/icon walk on the emulator
- stopped: functions serve 39436, Metro 39945, emulator 49859. Left: supabase stack (was up before), simulator iPhone 17e (was booted before)
## State: DONE except point 9 (Android) and the Release-build black measurement (skipped by the architect). Not committed.
## Commands
- deno test -A supabase/functions/_shared/dietitianList.test.ts  (13 passed)
- bash scripts/check.sh --db  (all checks passed)
- python3 data/foods/build_foods.py  (no problems)
- iOS walks: build-state/f105-shots/reload.sh, list.sh (Metro 8081, functions serve with /tmp/dilim-stub.env)
