# s3-chat-screens (T074 chat, T076 notes)

## Done
- chatStream.ts (pure SSE parser + readAnswer) + chatStream.test.ts: 14 pass
- api.ts: errorOf() + apiCode() (callFunction uses errorOf)
- chat.ts: syncChat, loadMessages (tie-break on equal created_at), sendMessage (expo/fetch stream), setStubCase
- i18n dietitian.json tr/en/de; Icon: chevronRight, send
- dietitian.tsx (board 25) with ?preset=board, ?stub=, ?now=; compared: matches (bubble maxWidth fixed to CSS content box)
- dietitian-notes.tsx (board 26) with ?preset=board; compared; delete walked with Maestro: gone, stays gone (DB deleted_at set, text emptied)

## Now
- keyboard/composer check, error path while chat function not served

## Left
- walk with stub once architect says chat is served: sync once, plain stream, tool -> camera, refuse -> error keeps text, relaunch history
- final tsc/lint/deno test; report

## Decided
- pure part split as chatStream.ts (+test), chat.ts does I/O (scan.ts/scanFlow.ts pattern)
- pill "Bugün N öğün" placed after today's morning message, else before today's first message
- chat errors (no board): dietitian-style bubble; limit text with server's limit; unavailable/offline with "Tekrar dene"; typed text restored to input
- subscription/consent/unauthorized -> router.navigate('/') (D31)
- open_menu (T088), open_weigh_in (T096), Sağlık durumu row (T130) inert (D33)
- every pattern shows its evidence ("Son N günde M kez oldu.") appended to text; board shows it on one only (DB requires evidence)
- action notes have no delete X (board) although FR-045 says any note
- route registration needed in _layout: <Stack.Screen name="dietitian-notes" /> in the planSaved guard (not my file)

## Commands
- simulator: DILIM_SIM="iPhone 17e B"; user deniz-b@example.com (fixture command in STATE.md)
- notes for the user: deno run -A --config supabase/functions/deno.json <scratch>/scripts/notes.ts
- routes: /dietitian?preset=board, /dietitian-notes?preset=board, /dietitian?stub=tool&now=2026-12-28T19:34
- maestro: ~/.maestro/bin/maestro --device 2AF2873A-BC9B-4297-8C52-4ADBE803889E test <scratch>/us3/delete-note.yaml
- pictures: /private/tmp/claude-501/-Users-hafizullahqasemi-apps/cd3ec607-a5d6-4d52-8301-cfae602bc923/scratchpad/verify/us3-chat/
- deno test -A mobile/src/ ; cd mobile && npx tsc --noEmit && npx expo lint
