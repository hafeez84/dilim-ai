You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f41-android-keyboard-camera.md` from the first minute.

## Your work package: two Android-only defects (decision D102)

Read D97, D98 and D102 in `specs/001-ai-dietitian-app/decisions.md` and `build-state/f38-android-native.md` (the walk that found them, with screenshots `/tmp/f38-kb-*.png`, `/tmp/f38-regrant.png` if still there, and every emulator command).

1. **The keyboard covers the text field and the send button on Android** in `mobile/app/groups/[id].tsx`, `mobile/app/(tabs)/dietitian.tsx`, `mobile/app/groups/comments.tsx` and `mobile/src/components/Sheet.tsx` (the voice typing sheet uses it): each gives `KeyboardAvoidingView` no `behavior` on Android, and the app runs edge to edge, so the window does not resize. `mobile/src/components/Screen.tsx` uses `'height'` on Android and works (manual entry, a new group): follow it. Look up React Native's current `KeyboardAvoidingView` documentation for the version in `mobile/package.json` first. iOS must not change: check each screen on "iPhone 17e" with the keyboard open too.
2. **The refused camera screen (board 133) stays after the user allows the camera in Settings** (`mobile/app/scan/index.tsx`, the permission hook near line 64): read the permission again when the app returns to the front (`AppState`), following expo-camera's current documentation for SDK 58.

### Files you own
The five files above, flows under `e2e/android/` with their README rows, your notes.

### Checks
`bash scripts/check.sh` ends with "all checks passed". On the Android emulator (start `Dilim_AI_Pixel` as `build-state/f36-android-first.md` says if it is not running; forward the ports): the keyboard open on each of the four screens with the field and the send button visible (screenshots, look at them); the camera refused, then allowed in Settings, then back to the app: the camera preview shows. On "iPhone 17e": the four screens with the keyboard open, unchanged.
