# f38 notes
- [ ] AVD Dilim_AI_Pixel_2 created; starting emulator (step 0)
- SERIAL emulator-5556 (Dilim_AI_Pixel_2), apk installed, reverse set, user deniz-android2@example.com code 073570 (fixture)
- signed in as deniz-android2 (done). helper /tmp/f38.sh (a, tap, shot, link)
- step1 partial: add sheet back=closes (ok). /water (sheet) back=closes (ok). left: pushed screen, popup, Today exits.
- step1: pushed /groups back->Today ok; Today back->launcher, app stays alive ok. keyboard back closes keyboard first (create-group form: button visible above kb).
- my private group "f38 grup" created in app (token f0922ebcbaf4484db131c45c6e2d7c30). next: post in it, delete popup, share (step5)
- step7 group feed: BROKEN: kb covers field+send (/tmp/f38-kb-feed.png). cause: app/groups/[id].tsx:125 KeyboardAvoidingView behavior undefined on Android; edgeToEdgeEnabled=true (android/gradle.properties:53) so adjustResize does not resize. Same pattern: (tabs)/dietitian.tsx:113, groups/comments.tsx:94, components/Sheet.tsx:112. Screen.tsx:65 uses 'height' on Android and works (create-group form).
- step7 dietitian: BROKEN same (/tmp/f38-kb-diet.png)
- step7 manual entry (/food/manual): ok, button above kb (Screen.tsx 'height'); /tmp/f38-kb-manual.png
- step2: perm popup = Android "Allow Dilim AI to take pictures and record video?" (While using the app / Only this time / Don't allow), appears directly on /scan (no 3-step like iOS board 75). Grant -> /scan/tips pushed. AFTER first grant, back on /scan: preview BLACK + shutter inert (ready false) until /scan is reopened (reopen: preview works: pixel-art virtual scene). suspect scan/index.tsx:76-80 push tips right after grant while CameraView (146-148) mounts. Needs repro (will revoke again).
- chips reference/dark/question on viewfinder = dev samples (D30), not a defect.
- sys location popup sample: /tmp/f38-sys-location-popup.png (Android: Precise/Approximate + While using/Only this time/Don't allow)
- step2 shutter: stub answer (board 24 Oneri2 as board; analysing screen ok), logged. Needs dismissing the dev "Open debugger" toast first (covers shutter). DB (/tmp/f38-db-step2.txt): dinner meal verdict eat_part; Adana kebap 380 adv 1.0; Ayran 75 1.0; Bulgur pilavı 190 0.5; Közlenmiş 35 1.0; Lavaş 170 0.0. Today 185 kcal left / 1.865 eaten.
- step2 deny: after pm revoke the app process is KILLED (Android), cold start ~40s, dev clock lost. /scan then shows KameraKapali directly (no popup: expo status 'denied' since asked once). cmp /tmp/f38-cmp-denied.png
- step2 refused: KameraKapali = board 133 (as board); 'Ayarları aç' opens Android App info (ok). DEFECT: grant in Settings then return -> still KameraKapali (scan/index.tsx:64 useCameraPermissions not refreshed on resume; iOS restarts app on change, Android does not) /tmp/f38-regrant.png
- step3: label (EtiketModu 134) and barcode (Barkod 45) open as boards; frame shows virtual camera scene instead of drawing; dev chips; cmp /tmp/f38-cmp-label.png /tmp/f38-cmp-barcode.png. Dev toast "GO_BACK was not handled" when X pressed on a screen opened by deep link with empty stack (X does nothing; not Android-specific).
- step2 black preview seen ONCE right after first grant+tips (not reproduced; later grants show preview after ~8 s). unproven cause.
- step4 voice: mic popup = single "Allow Dilim AI to record audio?" (While using/Only this time/Don't allow); no separate speech popup. Recognition fails on emulator (logcat SodaSpeechRecognizer: "Failed to get language pack of required locale: error 13", tr-TR) -> app falls back to typing mode (board 121 SesliYaz) w/ text "Bu telefonda sesli kayıt kullanılamıyor". Keyboard hides the sheet's field + buttons (Sheet.tsx:112 KAV undefined on Android) /tmp/f38-voice2.png. cmp /tmp/f38-cmp-voicetype.png
- step4 typed 'iki yumurta ve bir dilim ekmek' -> logged 'Mercimek çorbası, Yarım ekmek' 481 kcal, source voice (supabase/functions/_shared/stub.ts fixed stub answer; app path OK)
- step4 typed 'iki yumurta ve bir dilim ekmek' -> logged 'Mercimek çorbası, Yarım ekmek' 481 kcal, source voice (supabase/functions/_shared/stub.ts fixed stub answer; app path OK)
- step5 group menu share: Android share sheet 'Sharing text' with dilimai://groups/join?token=f0922ebc... (Quick Share, Chrome, Drive, Messages); modal closes first (D95); BACK closes sheet (screens /tmp/f38-share1.png). menu cmp /tmp/f38-cmp-grpmenu.png
- step1 popup: own post '...' menu (board 129 GonderiMenu) BACK closes; Sil popup (131 GonderiSil) BACK closes it, post kept. cmp /tmp/f38-cmp-postmenu.png /tmp/f38-cmp-delpop.png
- step5 invite (/profile/invite, board 63 Davet; NB /invite is the inbound link route, redirects to Today): share sheet "Dilim AI'a katıl: dilimai://invite?code=55A9807A"; BACK closes; cmp /tmp/f38-cmp-invite.png, /tmp/f38-share2.png

- step6 location: /profile/theme "Konumumu kullan" -> Android popup "Allow Dilim AI to access this device's location?" with Precise/Approximate + While using the app / Only this time / Don't allow (board 76 draws iOS one). /tmp/f38-loc.png, cmp /tmp/f38-cmp-theme.png

# REPORT (f38, stopped at the pause line; emulator-5556 Dilim_AI_Pixel_2 left running, signed in as deniz-android2@example.com)

| Step | Board | Result |
|---|---|---|
| 1 back: add sheet / /water sheet | 39 | closes the sheet (as expected) |
| 1 back: pushed /groups | 67 | goes back to Today |
| 1 back: post menu and "Sil" popup | 129, 131 | each BACK closes it; post kept |
| 1 back: Today | 21 | leaves to launcher, process stays alive |
| 2 camera popup | 75 | differs: Android "Allow Dilim AI to take pictures and record video?", 3 buttons (While using / Only this time / Don't allow); shown at once on /scan, then tips screen |
| 2 preview, shutter, analysing, advice, log | 22, 23, 24 | as board (virtual camera shows a pixel-art scene); advice = board 24 numbers; logged. BROKEN once: black preview and inert shutter after first grant + tips (not reproduced) |
| 2 refused | 133 | as board; "Ayarları aç" opens Android App info. BROKEN: grant in Settings then return keeps the denied screen |
| 3 label / barcode | 134, 45 | as board (virtual scene in frame) |
| 4 voice | 120, 121, 122 | mic popup "Allow Dilim AI to record audio?" (no separate speech popup). Recognition fails on emulator (no tr-TR pack) -> app falls back to typing (121), as board; text logged via stub |
| 4 typing mode with keyboard | 121 | BROKEN: keyboard covers field and buttons |
| 5 group share | 125 | Android share sheet "Sharing text" with dilimai://groups/join?token=...; opens at once, as D95 |
| 5 /profile/invite share | 63 | as board; share sheet with "Dilim AI'a katıl: dilimai://invite?code=..." |
| 6 location popup | 76 | differs: Android Precise/Approximate popup |
| 6 health screen /setup/health-sync | 14 | not walked |
| 7 keyboard: manual entry | 50 | OK (button above keyboard) |
| 7 keyboard: group feed, dietitian | 68, 25 | BROKEN: field and send hidden behind keyboard |
| 8 system bars | 21, 39 | status icons light, gesture bar does not cover tab bar; time text in status bar looks clipped at its bottom in screenshots (unverified, may be screenshot/cutout) |

Database, step 2 (dinner meal, verdict eat_part): Adana kebap 380 kcal advised 1.0; Ayran 75 1.0; Bulgur pilavı 190 0.5; Közlenmiş domates, biber 35 1.0; Lavaş 170 0.0. Today then 1.865 eaten, 185 left. Voice meal: "Mercimek çorbası, Yarım ekmek" 481 kcal source voice (stub answer, not my typed text).

Android-only defects
1. Keyboard covers inputs. edgeToEdgeEnabled=true (mobile/android/gradle.properties:53, generated) makes adjustResize inert, and KeyboardAvoidingView gets behavior undefined on Android at: mobile/app/groups/[id].tsx:125, mobile/app/(tabs)/dietitian.tsx:113, mobile/app/groups/comments.tsx:94, mobile/src/components/Sheet.tsx:112 (voice typing mode, other sheets). mobile/src/components/Screen.tsx:65 uses 'height' on Android and works. Screens: /tmp/f38-kb-feed.png, /tmp/f38-kb-diet.png, /tmp/f38-voice2.png.
2. Denied camera screen stays after granting in Settings and returning: mobile/app/scan/index.tsx:64 (useCameraPermissions not refreshed on resume; iOS restarts the app on a permission change, Android does not). /tmp/f38-regrant.png.
3. Black preview / inert shutter after first grant + tips (index.tsx:76-80 pushes tips while CameraView at 146-148 mounts); seen once, cause unproven. take() at ~line 108 returns silently when not ready.
Not defects: viewfinder chips reference/dark/question are dev samples (D30); "Open debugger" toast covers the shutter in dev builds; X on a deep-linked screen with empty stack shows GO_BACK unhandled (not Android-specific); revoking a permission with pm kills the app and loses the dev clock.

Screenshots: /tmp/f38-*.png (start, add, add-back, water, groups, newgrp, kb-grp, kb-feed, kb-diet, kb-manual, scan1-9, an1, adv, logged, deny2, regrant, label, barcode, voice1-5, menu, share1, posted, postmenu, delpop, invite2, share2, theme, loc); side-by-sides /tmp/f38-cmp-*.png.

Not walked: step 6 health screen (board 14), step 8 in a second sheet beyond the add sheet, Maestro run of the new flow (written, not run), denied-microphone path (boards 119, 122), group feed share with another user.
