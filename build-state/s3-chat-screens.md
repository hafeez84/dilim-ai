# s3-chat-screens (T074 chat, T076 notes)

## Done (all; reported to architect)
- chatStream.ts (pure SSE parser + readAnswer) + chatStream.test.ts: 14 pass
- api.ts: errorOf() + apiCode() (callFunction uses errorOf)
- chat.ts: syncChat, loadMessages (tie-break on equal created_at), sendMessage (expo/fetch stream), setStubCase
- i18n dietitian.json tr/en/de; Icon: chevronRight, send
- dietitian.tsx (board 25): ?preset=board, ?stub=, ?now=; compared, matches
- dietitian-notes.tsx (board 26): ?preset=board; compared; reloads on focus
- walk with stub: sync once (also after reopen), plain, tool -> camera, refuse -> error keeps text, relaunch -> history, daily_limit (100 rows filled, then cleared), note delete -> gone and stays gone
- D41 applied: limit message has no number
- checks: deno test -A mobile/src/ 40 pass; tsc clean; expo lint clean

## Left (review follow-ups, 17 Dec late)
- D44: deleting a pattern also deletes its action note (key action_<pattern key>); both back on refusal; walk it
- time zone: phone zone (expo-localization) -> profiles.timezone on start/foreground (session.tsx or small module); check on sim B
- replace paceOf copy with paceForDeficit from rules.ts when the server builder exports it
- checks, notes, report only changes

## Decided
- pure part split as chatStream.ts (+test), chat.ts does I/O (scan.ts/scanFlow.ts pattern)
- pill "Bugün N öğün" placed after today's morning message, else before today's first message
- chat errors (no board): dietitian-style bubble; unavailable/offline with "Tekrar dene"; typed text restored to input
- subscription/consent/unauthorized -> router.navigate('/') (D31)
- open_menu (T088), open_weigh_in (T096), Sağlık durumu row (T130) inert (D33)
- every pattern shows its evidence appended to text (DB requires evidence; board shows it on one)
- action notes have no delete X (board) although FR-045 says any note
- empty sections hidden (no board for an empty state)

## Commands
- simulator: DILIM_SIM="iPhone 17e B"; user deniz-b@example.com (fixture command in STATE.md)
- scratch scripts (not in repo): <scratch>/scripts/notes.ts (board notes), shownotes.ts, cap.ts [clear]
- routes: /dietitian?preset=board, /dietitian-notes?preset=board, /dietitian?stub=tool&now=2026-12-28T19:34
- maestro flows: <scratch>/us3/*.yaml, device 2AF2873A-BC9B-4297-8C52-4ADBE803889E
- pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us3-chat/
- deno test -A mobile/src/ ; cd mobile && npx tsc --noEmit && npx expo lint
