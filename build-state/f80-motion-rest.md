# f80 motion rest
Started. Steps: 1 Pressable swap, 2 welcome Button, 3 LayoutAnimation, 4 iOS check, 5 Android walk.
Done: nothing yet.
Step1 done: 41 files swapped + Sheet close; kept: ConfirmDialog (bg highlight), dev/components, backdrops (comments, Sheet), dietitian.tsx. Motion.tsx keeps resting opacity (disabled). tsc/lint ok
Step2: left Action (Button differs: secondary font 15 vs 16, padding 16 vs 8: 3 knobs for one use)
Step3: LayoutAnimation added in app/(tabs)/index.tsx (useLayoutEffect when nextCard leaves); to verify on iOS+Android
iOS: sim booted, user f80-ios@example.com (reference --history --menu); code 539255
Step3 iOS: LayoutAnimation works (frames build-state/f80-shots/ios-card-leaves.png; update only, no delete fade: delete fade overlapped muddy). DB dinner restored. NEXT iOS tap check via maestro --device 6B3E1ED2-..., then Android
iOS tap run: scratchpad/iosrun.sh; emulator Dilim_AI_Pixel starting (emu.log in scratchpad)
Android: emulator booted (emulator-5554), reverse set; app installed; launching
Android user f80-and@example.com code 616502 (reference --history --menu); sign in via DILIM_SIM='sdk_gphone64_arm64 - 16 - API 36' scripts/shot.py --signin
iOS taps PASS (maestro, regex .*X.*): food/search Elle ekle; groups Engellediklerim + özel grup kur; profile Beslenme hedefleri, Hatırlatmalar, Hız; preferences Tema. Running: water, weight-history, theme tile (scratchpad/iosrun2.sh). Then compare.py 3 screens, then Android.
iOS DONE: 9 screens pressed ok (water, weight-history, theme too); compare ios-compare.png (Profil, Gruplar, Tercihler) ok. NEXT Android
Android seen: welcome sequence plays (and-welcome.png; screenrecord only ~3-5 fps on loaded emulator), q1/q9 character not clipped (and-q1, and-q9), hop+happy face (and-hop), plan ready dots not cut (and-plan-ready, and-plan-dots). NEXT: Today ring (signed in f80-and), pressed button ripple, pace screen, chat, reduce motion, LayoutAnimation on Android
Android: press seen (dim+shrink, no ripple exists in app: no android_ripple anywhere), Today counting seen. NEXT LayoutAnimation on Android, pace done (q9), chat, reduce motion
TEMP: index.tsx LayoutAnimation duration 3000 for android proof; REVERT to motion.enter.duration
Step3 RESULT: LayoutAnimation reverted. iOS glides (7 frames, ~230ms); Android no animation (3000ms test, polled screencaps 275->214 in one step; both a post-commit layout effect and render-phase configureNext). Left as is, documented.
Android chat OK (and-chat.png): water + apple card (ASCII typed: adb cannot type ç/ı). NEXT reduce motion
Android reduce motion OK (and-reduce-motion.png), settings restored (deleted keys). NEXT: gate, cleanup users, report
DONE: gate all checks passed (216 mobile tests); users deleted; emulator+sim shut down. Report sent.
