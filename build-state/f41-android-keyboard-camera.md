# f41
- done: behavior 'height' on Android in 4 files; AppState re-read in scan/index.tsx
- left: emulator walk (kb on 4 screens, camera allow in Settings), iOS 17e check, check.sh
- shots: /tmp/f41-*.png
- feed fixed + verified on Android (needs keyboardVerticalOffset=insets.bottom on Android in [id].tsx because outer paddingBottom). shots /tmp/f41-a-feed.png /tmp/f41-a-dietitian.png. emulator: adb shell settings put secure show_ime_with_hard_keyboard 1 to see kb. next: comments, voice sheet, camera, iOS
- kb verified Android: dietitian, feed, comments, voice sheet (shots /tmp/f41-a-*.png). next: camera, iOS, check.sh, e2e flow
- camera verified Android (refused -> pm grant -> back -> preview). next: iOS 17e, check.sh, e2e/android/f41.yaml+README row
- iOS feed ok (/tmp/f41-i-feed.png). left: iOS dietitian/comments/voice, check.sh (log /tmp/f41-check.log), e2e/android/f41.yaml+README
- iOS 4 screens ok (/tmp/f41-i-*.png), check.sh all passed, e2e/android/f41.yaml + README row done. f36 notes diff is not mine (someone else's env notes). DONE: report
