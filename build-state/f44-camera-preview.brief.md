You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f44-camera-preview.md` from the first minute.

## Your work package: the camera's black preview after the first grant (decision D106, first defect)

Read D106 in `specs/001-ai-dietitian-app/decisions.md` and `build-state/f43-android-rest.md` (step 3: how it was reproduced, 1 of 3 tries, the logcat line `CXCP: Failed to get Surfaces: isActive=true, surfaces=[]`, and the reset script `/tmp/f43-cycle.sh` if it is still there: expo-camera keeps its own "asked" flag). The reading so far: `mobile/app/scan/index.tsx` pushes the tips screen (`router.push('/scan/tips')`, near line 83) in the same moment the grant mounts `CameraView` (near lines 154-155), so the preview surface is never bound and `ready` stays false.

1. Reproduce it first on the Android emulator `Dilim_AI_Pixel` (start it as `build-state/f36-android-first.md` says; forward the ports; sign in `deniz-android@example.com`, recreating it with the fixture if the reset removed it). Try up to five times; write each try in your notes.
2. Look up expo-camera's current documentation for SDK 58 (`CameraView`, `onCameraReady`, mounting while another screen covers it). Fix it the simplest way that is sound: e.g. the tips open only once the camera is ready, or the camera mounts again when the tips close. No timers as the fix.
3. Then try ten times on the emulator: the preview is live after the tips every time, and the shutter works. On "iPhone 17e" the first visit (permission reset with `xcrun simctl privacy "iPhone 17e" reset camera com.dilimai.app`) still shows the popup, the tips and a live preview.

### Files you own
`mobile/app/scan/index.tsx`, `mobile/app/scan/tips.tsx` if needed, a flow under `e2e/android/` with its README row, your notes.

### Checks
`bash scripts/check.sh` ends with "all checks passed" (do not reset the database; do not stop or restart the stack or Metro). Other builders use the stack and "iPhone 17e" at the same time: on iOS take turns politely (do not uninstall or reset the app there).

### Report
Notes end with: the reproduction tries, the cause as found, the fix and why, the ten tries after it, the iOS check, the check's summary lines.
