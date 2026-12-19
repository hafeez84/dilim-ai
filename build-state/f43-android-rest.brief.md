You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. **You change no app code**: you walk, look and write down. Keep notes in `build-state/f43-android-rest.md` from the first minute.

## Your work package: what the Android walk did not reach (decision D102)

Read `build-state/f38-android-native.md` (every command, what was walked, the screens' boards) and `build-state/f41-android-keyboard-camera.md`. On the emulator `Dilim_AI_Pixel` (emulator-5554; start it as f36's notes say if it is not running; `adb reverse` both ports after boot and after every app restart; the user `deniz-android@example.com` exists, signed in or sign in again with a code from Mailpit at http://127.0.0.1:54324; the database was reset at 19:00, so if the user is gone, create it again with the fixture command in f36's notes):

1. **The health screen** (`dilimai:///setup/health-sync`, board 14; a development provider stands in, D89): what Android shows, compared with the board; what its buttons do.
2. **The microphone refused** (`dilimai:///food/voice`, boards 120 to 122): refuse the microphone popup ("Don't allow"), then see what the app shows, compared with boards 121 and 122.
3. **The camera's black preview** seen once by f38 right after the first grant and the tips screen: reset the camera permission (`pm revoke` and `pm clear-permission-flags … user-set user-fixed`), open `/scan`, allow, go through the tips, and see whether the preview is black and the shutter dead. Try it three times. If it happens, read `mobile/app/scan/index.tsx` (the tips are pushed while `CameraView` mounts) and write what you think the cause is, with file and line.

For each: screenshot (`adb exec-out screencap -p > /tmp/f43-<name>.png`), look at it, compare with the board (`python3 scripts/compare.py /tmp/f43-cmp-<name>.png <Board>=/tmp/f43-<name>.png`).

### Files you own
Your notes only. Do not touch the iOS simulators or `sahada_pixel7`; do not reset the database; do not stop Metro or the stack. Leave the emulator running.

### Report
Finish your notes with a line per step (as the board / differs / broken, with the screenshot), and every Android-only defect with what you read in the code about its cause.
