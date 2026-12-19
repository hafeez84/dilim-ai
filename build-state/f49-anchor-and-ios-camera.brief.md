You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f49-anchor-and-ios-camera.md` from the first minute.

## Your work package: two small things on iOS (decision D110)

1. **The deprecated key** (`build-state/r4-dev-warnings.md`, item 1): `mobile/app/(auth)/_layout.tsx` sets `unstable_settings.initialRouteName = 'sign-up'` (f47, `build-state/f47-no-plan-blank.md`); expo-router logs that it is deprecated in favour of `unstable_settings.anchor`. Read expo-router's current documentation for the version in `mobile/package.json` (Context7 or the web) on `anchor`, change the key, and walk f47's case 1 again on "iPhone 17e": a user signed in without a plan (made as f47's notes describe; delete it after), **cold** relaunch, the first question shows (not a blank screen), and Metro no longer logs the deprecation (Metro's log: `/private/tmp/claude-501/-Users-hafizullahqasemi-apps-dilim-ai/965c6adc-78f2-4d1c-b0ee-4fc83a5756f8/tasks/bowo9kjdu.output`, new lines only).
2. **The camera's tips on iOS after f44** (`build-state/f44-camera-preview.md`; f44's change to `mobile/app/scan/index.tsx` is in the working tree, not committed: keep it): the tips now open from `CameraView`'s `onCameraReady` after the first grant. On "iPhone 17e" (the simulator has no camera): reset the permission (`xcrun simctl privacy "iPhone 17e" reset camera com.dilimai.app`), open `/scan` signed in, allow, and see whether the tips (board 40) open. If `onCameraReady` never fires on the simulator, read expo-camera's documentation and source for SDK 58 to say whether it fires on a real iPhone (it should: a real camera starts) and whether the simulator ever fired it before f44 (was the shutter ever usable there? check how the earlier notes walked the camera on the simulator: presets). If the tips can be lost on a real device whose camera never starts (in use by another app, restricted), say so; the tips are optional, so that is acceptable, but write it down.

### Files you own
`mobile/app/(auth)/_layout.tsx`, `mobile/app/scan/index.tsx` (only if point 2 shows a real defect), your notes.

### Checks
`bash scripts/check.sh` ends with "all checks passed" (do not reset, stop or restart the stack or Metro). Never touch "iPhone 17". The Android emulator is running with f44's state: leave it.

### Report
Notes end with both points: what the documentation says (linked), what you saw (screenshots), the check's summary lines.
