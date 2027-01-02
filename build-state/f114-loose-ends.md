# f114 loose ends (notes)

## Status
- started 2027-01-02
- DONE, handed back (not committed)
## Done
- 1 welcome line: app/index.tsx lead + phone 216x392 per board; i18n welcome.lead tr/en/de (screenshot pending)
- 3 lowProtein: stats.ts uses rules.healthChecks (slots logged); test rewritten first, failed (2 vs 3), now passes (deno test -A --config supabase/functions/deno.json supabase/functions/_shared/stats.test.ts; T062 needs db)
## Left
1 welcome line, 2 widget lang, 3 lowProtein, 4 dSYM, 5 iOS walk, 6 Android walk
## Decisions
## Commands
- 2 widget lang: session.tsx changeLanguage(phone).then(clearWidget, clearWidget) (device check pending)
- 4 dSYM: RNFB crashlytics react-native.config.js has scriptPhases '[RNFB] Crashlytics Configuration' (ios_config.sh, SPM upload-symbols). Checking if autolinking puts it into the app target with vars. NOW: prebuild ios with vars (ios/ is gitignored; re-prebuild without vars after)
- 4: with vars, prebuild ios app target HAS "[CP-User] [RNFB] Crashlytics Configuration" (autolinked from RNFB react-native.config.js scriptPhases); Release DEBUG_INFORMATION_FORMAT=dwarf-with-dsym. Running Release sim build -> scratchpad/release-build.log to see the phase run
- running: supabase start (build stack 5432x), functions serve pid 87582 (scratchpad stub.env), Metro 8081 pid 88838; iPhone 17e UDID 7393B9C5-0F3A-432C-B2F5-26C4090F1C6F (iPhone 17 = demo, never touch)
- tsc OK, lint OK, stats.test 13 pass with db
- 1 DONE shot: f114-shots/side-01-welcome.png (app scrolls: disclaimer below fold, as before f114; safe area + gaps)
- 2 DONE: phone en, user f114-deniz (tr) signed in -> widgets tr (f114-shots/widget-signed-in-tr.png); signed out -> "See your day here / Sign in" en (widget-signed-out-en.png)
- helper: scratchpad/launch.sh (relaunch dev client); user f114-deniz@example.com (reference fixture; code: deno run -A --config supabase/functions/deno.json supabase/tests/fixtures/reference.ts --email=...)
- 4 PROVEN with vars: Release sim build (scratchpad/release-build.log): phase "[CP-User] [RNFB] Crashlytics Configuration" ran: "info: Exec FirebaseCrashlytics upload-symbols from SPM / Successfully submitted symbols x86_64+arm64 (DilimAI.app.dSYM) / Successfully uploaded Crashlytics symbols". No code change needed (autolinked from RNFB's react-native.config.js when vars set)
- 5 shots: weigh-in-pregnancy.png (f114-preg, female, pregnancy, keep plan, kg=90.4), weigh-in-eating.png (f114-ed, ED history, keep plan, weigh-in 19 Dec set 93.0, kg=89.0)
- NOW: prebuild ios WITHOUT vars (phase must be absent)
- 4 DONE: without vars 0 RNFB/Crashlytics lines in pbxproj; evidence build-state/f114-shots/dsym-phase.txt
- 5 191 shot pace-one-plan-bmi.png (SecureStore dilim.onboarding: male 1996 170cm 72->66 kg); exercise-day-limit.png (f114-deniz, 340 min today by SQL, +30 -> "Bir güne en fazla 6 saat...")
- FIX found: exercise.tsx selected duration/tempo chip text was onAccent (#111412) on colors.text fill = invisible; now colors.card (as reminders/search segments)
- sides: side-188-189.png, side-191-52.png
- NOW: widget taps (maestro on home screen), then en/de widgets
- 5 widget taps DONE (maestro pressKey home + tapOn point; scratchpad/tap-widget.sh): tap-small-widget.png (Profil -> home -> Today), tap-medium-widget.png (-> Today), tap-medium-camera.png (-> scan camera "Öğle yemeği, Bütçe 800 kcal")
- 5 widgets en/de DONE: widgets-tr-en-de.png, side-66-widgets.png (profile.language by SQL, relaunch)
- iOS walk DONE. NOW: Android
- emulator Dilim_AI_Pixel pid 7464
- 6 f110 Android DONE: android-today-renewal (Koç tab + renewal card, f114-android yearly expires now+20d), android-coach, android-paywall (terms block), android-legal-signed-out; sides side-android-f110.png, side-android-coach.png; pink wipe: android-pink-wipe-frames.png + .mp4, side-159-android.png
- 6 DONE: f111 android-weigh-in-rapid.png + android-pace-one-plan.png (side-android-f111.png); f105 pink wipe (frames+mp4, side-159-android), Yılbaşı icon in launcher drawer (android-launcher-icon-yilbasi.png, alias MainActivityYilbasi enabled; reset to Default after), Galeriden seç -> system photo picker (android-photo-picker.png) -> picked -> "Listen okunuyor" (android-photo-picked.png)
- NOW: stop emulator/Metro/serve/sim, then check.sh --db
- stopped: emulator (emu kill), Metro 8081, functions serve (by PID), iPhone 17e shut down; scratchpad dd-release removed. Supabase stack left running (AGENTS.md: never stop the local db). Demo untouched (iPhone 17 booted as found)
- gate: bash scripts/check.sh --db -> all checks passed (190 boards 0 problems; rules reproduced, 144658; 305 foods; _shared 185; evals 48; mobile 256; db 58/431 steps). DB reset by the gate: f114 test users gone
- python3 design/build.py: 190 boards, 0 problems
## Files changed
- mobile/app/index.tsx, mobile/src/i18n/{tr,en,de}/welcome.json (1)
- mobile/src/lib/session.tsx (2)
- supabase/functions/_shared/stats.ts, stats.test.ts (3)
- mobile/app.config.ts (4, comment only)
- mobile/app/exercise.tsx (walk fix: selected chip text)
## Not verified
- iOS lock-screen widgets (simulator), dSYM upload from a device archive (only a Release simulator build), framework dSYMs (only the app's dSYM is uploaded by the phase)
- welcome screen on iPhone 17e scrolls: disclaimer below the fold (was so before f114)
