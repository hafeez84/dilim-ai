# Android flows

Maestro flows for the Android emulator of this project (`Dilim_AI_Pixel`).
They are written to be run from the project root, with the emulator booted and the app
installed and signed in (flows do not sign in unless their name says so).

```sh
export ANDROID_HOME=~/Library/Android/sdk
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
export JAVA_HOME=/Library/Java/JavaVirtualMachines/temurin-17.jdk/Contents/Home

# start the emulator (background)
emulator -avd Dilim_AI_Pixel -no-snapshot-save -no-boot-anim -no-audio &
adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 1; done

# forward the local stack and Metro into the emulator
adb reverse tcp:54321 tcp:54321
adb reverse tcp:8081 tcp:8081

# install the build again (after a build)
cd mobile && npx expo run:android --no-bundler

# run a flow
maestro --device emulator-5554 test e2e/android/<flow>.yaml
```

On this Mac's emulator Maestro 2.11 taps work but `inputText` stalls (gRPC deadline after
120 s) and `adb shell input tap` is sometimes swallowed right after a screen change. For text
entry use adb instead: `adb shell input text "someone@example.com"` (`%s` for a space) after
tapping the field; the first character can be lost if the field was just focused.
`sign-in.yaml` is the intended flow; run it when Maestro's text entry works, otherwise tap
through it and type with adb.

Screenshots: `adb exec-out screencap -p > /tmp/f36-<name>.png`.
Compare with a board: `python3 scripts/compare.py /tmp/f36-cmp-<name>.png <Board>=/tmp/f36-<name>.png`
(board names in `design/screens/`, without `.html`).

## Flows

| Flow | What it does |
|---|---|
| `sign-in.yaml` | Signs in through the e-mail and code screens |
| `reminders.yaml` | Board 15, then the Android notification popup: Allow, lands on board 13 (revoke the permission first, see the file) |
| `f38-native.yaml` | `/profile/invite` (board 63), Android share sheet opens, back closes it, back leaves the screen |
| `f41.yaml` | Keyboard open on the dietitian chat, the group feed and the comments sheet: field and send button visible (camera re-read is by hand, see the file) |
| `f44.yaml` | First camera grant: popup, tips open once the preview runs, preview live after "Anladım" (reset steps in the file; the black preview was a race, D106) |
