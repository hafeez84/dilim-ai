# f102 list app: notes (builder)
## Done
- read brief, decisions, boards, f101 server
- mobile/src/lib/listView.ts (pure) + listView.test.ts (8 pass)
- mobile/src/lib/list.ts (I/O), mobile/src/lib/dietitianList.ts (re-export of server module)
- mobile/tsconfig.json: allowImportingTsExtensions (dietitianList.ts imports ./rules.ts) -- outside my list, report
- onboardingFlow.ts: dietitianList answer, steps list-ask/list-photo after expert, goal skipped for list users
- onboardingStore.tsx: useQuestion accepts list steps (bar = expert's)
- Icon.tsx: added list, star, frame, flat, light, write, swap, guard, moon, document, soup
- screens done (not yet run): (onboarding)/list-ask, list-photo, list-camera; app/list/camera, reading, check; components/list/IconButton, ListCamera, LineSheet; i18n tr/list.json
## Now
- next: Today list view (174/179), SwapSheet (175/176), Listem tab (177/178), pending-photo redirect, en/de i18n, cap, export test
- old plan: (onboarding)/list-ask, list-photo, list-camera; app/list/reading, check (+173 sheet); Today list view; swap sheet; Listem tab; i18n list.json
## Left
- 1 onboarding branch (144 Evet -> 168 -> 169 -> account -> 171 -> 172/173 -> confirm; skip 07/10)
- 2 Today for list user (174/179); 3 swap (175/176); 4 Listem tab (177/178)
- 5 dailyCaps.list=5; export/deletion incl dietitian_lists, list_swaps + test
- 6 gate + emulator walk + shots + db read
## Decisions
## Commands
- 21:xx started by me: `supabase start` (from backup, 0024 applied), `supabase functions serve --env-file /tmp/dilim-stub.env` (bg task); stop both at end
## Decisions (so far)
- list user's plan: goal keep (no target; board 08 has no skip button so target-weight is skipped), pace keep; Today shows no rules target
- 168/169 are steps 'list-ask','list-photo' outside QUESTIONS (bar = expert's), so other boards' % unchanged
- photo: camera -> resized JPEG uri kept in SecureStore 'dilim.listPhoto' (no expo-file-system/image-picker in package.json)
- after account: Today sees the pending photo -> /list/reading (sign-up.tsx untouched)
- export/deletion: export_user is generic over user_id columns and both tables cascade on auth.users: test only
- dailyCaps lives in supabase/functions/_shared/config.ts (not mobile config.ts)
- done: ListToday (174/179), SwapSheet (175/176), ListWeek (177) + leave sheet (178), Today branch + kept-photo redirect, menu tab branch, TabBar 'Listem'
- done: dailyCaps.list=5 in supabase/functions/_shared/config.ts; list-read uses it (LIST_READS_PER_DAY removed)
- done: account.test.ts export/delete covers dietitian_lists + list_swaps (passed at once: export_user is generic, FK cascade)
- now: en/de list.json, lint, Metro + emulator walk
- en/de list.json written (mark for a native reader: all of en/list.json and de/list.json)
- deno test mobile/src: 240 pass, 1 fail = accessibility finding in app/profile/theme.tsx:231 (f100's Image, not mine)
- tsc clean except typed routes /list/* (regenerated when Metro starts); expo lint clean
- onboarding branch verified once with a throwaway test (deno test -A --no-check --sloppy-imports): expert yes -> list-ask -> list-photo -> health-conditions; no goal/target/plan-start/pace; resume ok; "Hayır" -> goal
- walk blocked first: Android dev build lacked f100's expo-alternate-app-icons native module (theme.tsx import crashes the bundle); rebuilding: npx expo run:android --no-bundler --device emulator-5554 (bg)
- started by me also: Metro :8081 (bg), emulator Dilim_AI_Pixel (bg), adb reverse 54321/8081
- gate running in bg: bash scripts/check.sh --db
- gate: design 0 problems, rules ok, 305 foods, deno check/lint/_shared tests ok, evals ok, tsc+lint ok, mobile tests 240/1 (f100 theme.tsx:231 a11y) -> check.sh stops there; db part run by hand: supabase db reset + supabase/tests 55 passed (422 steps)
- android dev build rebuilt (run:android) with expo-alternate-app-icons; now walking
- walk so far (emulator): 144 Evet -> 168 -> 169 -> 170 (camera, emulator scene shot) -> 09 health -> ... -> plan-ready (keep 1.800) -> account (e-mail code via mailpit) -> 171 reading -> 172 check (numbers as board: 348/334/341, 94/97, 2 lines to look at). Shots in scratchpad, to copy to build-state/f102-shots/
- emulator crashed at 173 (host load 30-57: macOS searchpartyd at 1200% CPU, not ours); restarted; very slow
- test user: selin-f102@example.com (code from mailpit http://127.0.0.1:54324)
- 169 fix: title + tips card in one block (card was centred)
- while emulator was starved: ran the app's data calls as selin-f102 with a script (scratchpad flow.ts): list-read line "kivi yerine 2 mandalina olur" -> mandalina ok 80 kcal; confirm via RLS updates ok; list-swap Akşam opt2 line2 -> hindi 215 (-9, in list), palamut 238 (+14) = board 175
- list 82a44aa7... (newest) now confirmed; the older read row stays 'read'
## Done (final, 30 Dec)
- walk finished on Dilim_AI_Pixel: 179 (21:50 real clock), 174 via dilimai://?now=2026-12-29T19:05, Seçenek 2 -> swap tavuk -> palamut (175) -> soup swap (176) -> Yedim 445 -> Listem (177) -> 178 sheet (Vazgeç) -> Yeni liste yükle -> 170 sample -> 171 -> 172 -> 173 correction 80 kcal -> 172 updated (not confirmed)
- shots: build-state/f102-shots/{168..179}.png, 174-swapped, 174-logged, 172-corrected, compare-168-172.png, compare-173-179.png
- db: list 82a44aa7 confirmed (+3 'read' rows), list_swaps (2026-12-29, slot 5, opt 1, item 1, Izgara palamut, 1.0), meal "Akşam · Seçenek 2" dinner 445 kcal (çorba 111, palamut 238, ekmek 71, salata 25); profile goal keep, plan 1800/deficit 0; ai_calls list x4 (stub)
- final: tsc clean, expo lint clean, deno test mobile/src 241 passed 0 failed
- stopped: Metro :8081, emulator. Left running: supabase stack, functions serve (pid 31737) for f100
