# Camera flow (US2: T053, T054, T055, T056, T057, T059, screen of T048) — builder state

Updated: 2026-12-17 22:55

## Done
- Screens: mobile/app/scan/{_layout,index,tips,analysing,failed,limit,question,advice,fix,over-target}.tsx
- Root: mobile/app/_layout.tsx (scan fullScreenModal, add transparentModal, meal/[id]; offline gate overlay; dev ?now=)
- Libs: mobile/src/lib/scan.ts (pure types+rows; scan.test.ts 7 tests), scanFlow.ts (state, resize, send, log, recovery), offlineQueue.ts (queue, probe, gate), api.ts (+headers param, mealAdvice)
- Components: RoundButton.tsx, Notice.tsx, OfflineScreen.tsx (new); Icon.tsx (+6 icons); Screen.tsx (back.icon 'close')
- i18n: src/i18n/{tr,en,de}/{scan,offline}.json
- Dev samples: mobile/assets/dev/{reference,dark,question}.jpg (absent from production export: checked)
- Board comparisons done: 22, 23, 24, 40, 41, 42, 43, 75 (Turkish system dialog), 83, 90, 100
- End-to-end walk done (stub): A as advised (1.865/185), B ate all -> 43 -> day_adjustments -80 on 12-29 (1.970), C dark -> 41, D question -> 100 -> advice, E correction -> 680 plate -> logged, own food "Urfa kebap" recognised_as "Adana kebap", F same photo twice (one ai_calls row, identical screen), G offline -> 83 -> Today -> back online -> advice in 16 s, queue empty
- Checks: tsc clean, expo lint clean, deno test mobile/src (scan + keys + format) pass; production export has no jpg, no x-stub-case, no preset data, no dev styles

## Now
- Done; report sent to coordinator

## Left
- Nothing in the brief. German and English screens checked (verify/us2-scan/grid-de-en.png)
- Final checks 22:50: tsc exit 0, expo lint exit 0 (no output), deno test mobile/src 19 passed
- Cold-start toast = native RN warning "Sending `onAnimatedValueUpdate` with no listeners registered" (Metro log), intermittent, present at 19:08 before these files; not from root layout or scan screens
- advice.tsx re-renders on focus with useIsFocused (not useFocusEffect)
- Serve process for the stub left running (pid of `supabase functions serve meal-advice`, started by this builder)

## Decisions where the documents were silent
- Per-item advised kcal = item.kcal x advised_fraction (scan.ts advisedItemKcal); response has no per-item advised kcal
- Board 22 frame: no live recognition chips; hint text only "Tabağın tamamı kadrajda olsun"
- Board 23 progress follows time (8 s to 90 %), step 1 text without count in real use
- Board 41 copy used for not_food, unreadable, ai_unavailable (board has one text); internal/invalid/unknown -> 41 too
- consent_required, unauthorized, subscription_required (D31) -> Today
- Camera refused: Notice with board 75 purpose text, "Ayarları aç" (Linking.openSettings), "Yemeği yazarak ekle" inert (T109); title "Kamera izni kapalı" (no board)
- First "İzin Ver" opens tips (board 75 link)
- Question title "Bir şeyden emin olamadım" for one question (board shows two)
- Fix: name editable inline (tap name); amount in half portions 0..3; 0 removes; amount label from portion_label's leading count, else grams; renamed item loses food_id
- Own food saved for every renamed or re-amounted item; earlier own food with same recognised_as replaced
- meals.title = names of eaten items joined (cut 80); eaten_at = photo time
- Logging again from the same advice (back from 43) deletes the meal logged before
- Over target only checked after "Hepsini yedim"; recovery target = tomorrow's plan_kcal; multi-day reduction copy "Önümüzdeki N gün biraz az ye"
- Board 90 number: PLATE_SCANS_PER_DAY = 30 in scanFlow.ts (copy of server dailyCaps.plate; should move to src/lib/config.ts)
- Offline: no netinfo installed -> server probe every 15 s while a photo waits, on foreground, on "Tekrar dene"; dev switch devOffline (simulator cannot go offline: loopback)
- Expired session offline: gate shown instead of welcome when getSession fails with AuthRetryableFetchError
- 30 s timeout -> 41 (ai_unavailable)
- Dev clock ?now= on any route; camera clock uses +03:00

## Commands
- Serve stub: from project root `supabase functions serve meal-advice --env-file /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/stub.env` (check `pgrep -fl "functions serve"`)
- Reset + sign in user deniz-b@example.com: scratchpad/reset-b.sh
- Rows of the user: `deno run -A --config supabase/functions/deno.json scratchpad/rows-b.ts`
- Screens (prefix DILIM_SIM="iPhone 17e B" python3 scripts/shot.py ROUTE out.png): `/?now=2026-12-28T19:34` (Today, sets dev clock), `/scan?preset=board`, `/scan?preset=denied`, `/scan/tips`, `/scan/analysing?preset=board`, `/scan/failed?code=unreadable`, `/scan/limit`, `/scan/question?preset=board`, `/scan/advice?preset=board`, `/scan/fix?preset=board`, `/scan/over-target?meal=none&date=2026-12-28&plate=850&total=2130&over=80`
- Board 83: scratchpad/ev.sh 'Promise.resolve((mod("src/lib/offlineQueue.ts").showOffline(true), 1))'
- Offline walk: ev.sh 'Promise.resolve((mod("src/lib/offlineQueue.ts").devOffline.on = true, 1))'
- Maestro flows: scratchpad/*.yaml, run with scratchpad/mae.sh FLOW -e K=V
- Pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us2-scan/ (cmp-*.png side by side)
- Simulator B language set to Turkish (defaults AppleLanguages tr-TR)
