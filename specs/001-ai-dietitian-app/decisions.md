# Decisions taken during the build

The owner's instruction of 17 December 2026: "build it with a harness; if anything is blocking,
make the best decision possible; code written by Opus, big decisions taken by Fable; use local
Supabase for now." Every decision the architect takes is recorded here before code depends on
it. **Provisional** means the owner, a lawyer, a dietitian or a measurement can still change it,
and the code keeps it in one place so that the change is small.

| # | Date | Decision | Why | Status |
|---|---|---|---|---|
| D1 | 2026-12-17 | The app is built with Expo (current stable SDK, Expo Router, TypeScript); backend Supabase; Claude called only from Edge Functions | The plan proposed it and the owner asked for the best decision: one codebase for both stores, and nothing else in the plan needs a second stack | Final unless the owner objects |
| D2 | 2026-12-17 | Development runs on the local Supabase stack in Docker. No cloud project is created and nothing is deployed | The owner asked for local first; it costs nothing and no health data leaves the machine | Until launch preparation |
| D3 | 2026-12-17 | Models: `claude-haiku-5-5` for plate, text, label and chat; `claude-sonnet-5-5` for menu and review | At 849.99 TL a year a subscriber brings in about $1.17 a month. This setup is estimated at $0.60; Opus everywhere at $5.80. Quality on photos is unproven | Provisional: the evaluation sets decide |
| D4 | 2026-12-17 | Trial length 7 days | The first weekly weigh-in and review, which is what sets the app apart, then falls inside the trial. The stores' product data is what the user is finally shown | Provisional: owner |
| D5 | 2026-12-17 | The persona is called "Diyetisyen" as on the boards, through one configuration value with "Beslenme koçu" ready as the other value | The boards are the contract; the lawyer's answer then changes one value | Provisional: lawyer |
| D6 | 2026-12-17 | Sign-in by e-mail code works now. Apple and Google sign-in are written but switched off in the local configuration until developer accounts and client IDs exist | They cannot be configured or tested without the accounts | Until the accounts exist |
| D7 | 2026-12-17 | No test, check or build step calls a paid service. The model is stubbed in tests; the evaluation runner exists but is run only with the owner's key and approval | No Anthropic key belongs to the project, and spending is the owner's call | Standing |
| D8 | 2026-12-17 | One test runner, Deno, for server code and for the app's pure modules (rules, formats, translation keys). The app has no UI tests; screens are compared with the boards in the simulator | The plan asks for `deno test` on the server; a second runner for three pure files is not worth it | Final |
| D9 | 2026-12-17 | Translations are one small file per area and language, `mobile/src/i18n/<lang>/<area>.json`, loaded together, instead of one file per language | Builders work in parallel; one shared file per language would be edited by all of them at once. The missing-key test still covers every file | Final |
| D10 | 2026-12-17 | Bundle identifier `com.dilimai.app`, URL scheme `dilimai` | Needed to create the app. It cannot change after the first store upload, so it is set in one place | Provisional until the first upload |
| D11 | 2026-12-17 | The native projects (`mobile/ios`, `mobile/android`) are generated and not committed | Expo regenerates them from `app.config.ts`; committing them doubles what has to be kept right | Final |
| D12 | 2026-12-17 | Work is committed to `main`; no feature branches | One owner, one stream of work, and the standing instruction is to push every finished piece | Final |
| D13 | 2026-12-17 | Screens are verified on the iPhone simulator. Android is built later, before launch preparation | An Android emulator is not set up on this machine; the code is shared, the verification is not | Until launch preparation |
| D14 | 2026-12-17 | `rules.ts` contains every function of contracts/rules.md from the start, including `guarantee` | It is one pure file with one test file; splitting it by story would only split its tests | Final |
