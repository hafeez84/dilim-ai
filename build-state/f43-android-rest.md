# f43
- started emulator (bg). next: health, voice, camera
- Metro was NOT running; I started it (log /tmp/f43-metro.log). user created via fixture
- blank splash forever with stale stored session after DB reset (user gone); pm clear fixed it. candidate defect, see code reading below
- app at welcome after pm clear; next: sign in
- signed in (code via mailpit). health shot /tmp/f43-health.png cmp /tmp/f43-cmp-health.png
- health: as the board; Bagla -> returns (Today); Simdi degil -> returns. shots /tmp/f43-health*.png
- health Simdi degil -> back ok. next: voice (mic refuse), camera x3
- voice denied -> typing mode (board 121). shot /tmp/f43-voice.png cmp /tmp/f43-cmp-voice.png
- voice: 3 refusals ok; 3rd has no OS popup, straight to typing (shots /tmp/f43-voice-*.png). board 122 error not reachable. next: camera x3
- camera attempt 1: allow -> tips -> Anladim -> preview BLACK (0,0,0), shutter no-op. logcat: 'Failed to get Surfaces: isActive=true, surfaces=[]'. shots /tmp/f43-cam1-*.png
- camera: reopening /scan with permission granted -> preview OK; '?' tips push/pop on a running camera -> preview OK. so black only when tips are pushed during first mount
- reset gotcha: after my stray 'Don't allow' the OS stops prompting; fixed with pm clear com.google.android.permissioncontroller + force-stop + revoke + clear-permission-flags
- ROOT of 'denied forever': expo-camera keeps shared_prefs/expo.modules.permissions.asked.xml (asked flag); pm revoke does not reset it. reset: adb shell run-as com.dilimai.app rm shared_prefs/expo.modules.permissions.asked.xml (+force-stop,revoke,clear flags,pm clear permissioncontroller)
- camera attempt 2: preview OK (virtual scene). shots /tmp/f43-cam2-*.png
- camera attempt 2: shutter works end to end but took ~47s on emulator (19:14:00 capture -> 19:14:47 result), no visible busy state meanwhile (only disabled+a11y busy). result screen /tmp/f43-cam2-after.png
- attempt 3 next
- attempt 3: preview OK. black 1/3 (attempt 1 only; logcat only there: 'Failed to get Surfaces: isActive=true, surfaces=[]' 3s after open). cause: scan/index.tsx effect pushes /scan/tips in the same tick the grant mounts CameraView

## Result (DONE)
1 health (board 14 Saglik): as the board. Bagla -> granted at once -> back; Simdi degil -> back. /tmp/f43-health.png /tmp/f43-cmp-health.png
2 voice, mic refused (boards 121): as the board (typing mode, text, buttons); 3rd refusal: no OS popup, straight to typing. /tmp/f43-voice.png /tmp/f43-cmp-voice.png /tmp/f43-voice-third.png. Board 122 (error) not reachable.
3 camera x3: black preview + dead shutter 1 of 3 (/tmp/f43-cam1-preview2.png, all pixels 0,0,0); attempts 2,3 live (/tmp/f43-cam2-preview.png /tmp/f43-cam3-preview.png). Shutter end to end OK but ~47 s on emulator.
Defects: see report (camera race scan/index.tsx:83+154-155; stale session blank splash unexplained session.tsx:48-55, _layout.tsx:46,108)
Env left: emulator running; Metro started by me (log /tmp/f43-metro.log); user deniz-android@example.com signed in; app on camera.
