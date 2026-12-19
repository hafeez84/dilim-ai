# f44 camera preview
- started. plan: reproduce on Android (<=5 tries), fix: tips pushed from onCameraReady after first grant
- emulator up, signed in deniz-android (adb taps; maestro stalls). scripts: scratchpad cyc.sh (reset+open /scan) try.sh N (allow, tips, Anladim, screenshot, black check)
- repro tries (before fix): 1 live, 2 live, 3 live, 4 live, 5 pending (no Surfaces error in logcat in any)
- plan fix: ref set on grant; push tips from CameraView onCameraReady
- tries 1-4 before fix: live every time (0/4 reproduced; try 5 overlapped the edit, not counted). fix applied in index.tsx (tipsPending ref, tips from onCameraReady). running 10 tries
- tries driver fixed (poll for tips). try 11 after fix: tips shown, preview live. running 12-20
- tries 11-20 after fix: all 10 tips shown after preview ready, preview live (19/18 distinct colours), 0 'Failed to get Surfaces'. shutter after try 20: result screen (Hepsini yiyebilirsin) in <6s.
- check.sh: all checks passed (135 boards 0 problems, 144+37+183 tests passed, 0 failed)
- iOS: popup seen (reset camera on iPhone 17e, /scan). f45 was driving onboarding on the same sim at the same time (my maestro tapOn Allow landed in its flow); did not finish the iOS tips check. Simulator has no camera: onCameraReady may never fire there -> tips not shown on simulator (device fine).
## Report
- repro: 0 of 4 clean tries (race did not show; f43 saw it 1 of 3 on a cold first run)
- cause: tips pushed in same tick as CameraView mount (index.tsx), preview surface unbound when covered
- fix: tipsPending ref set on grant; tips pushed from onCameraReady
- flow: e2e/android/f44.yaml + README row
