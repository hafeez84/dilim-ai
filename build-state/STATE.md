# Build state

The live board of the build. The architect updates it whenever a package is handed back,
committed or interrupted, and before stopping. Everything a new session needs to continue is
here, in `HARNESS.md`, in `specs/001-ai-dietitian-app/decisions.md` and in the ticked tasks of
`specs/001-ai-dietitian-app/tasks.md`. Unfinished files are on the branch `wip/snapshot`
(`scripts/snapshot.sh`); each running builder keeps its own notes in `build-state/<package>.md`.

**Updated**: 2 January 2027: f114 closed the architect's open items of 30 December (see the first entry under "Next"). The harness is stopped; no builder is running. The demo copy is rebuilt at `d9135cb` on "iPhone 17". Everything left needs the owner.

## Done and committed (main)

| What | Tasks | Verified how |
|---|---|---|
| Setup and foundation: rules module, core tables, server helpers, app shell, shared components | T001 to T022 | `scripts/check.sh --db`; components compared with boards on the simulator |
| Story 1: sign-up from the first question to a saved plan, sign-in | T023 to T037 | all tests; every screen compared with its board; sign-up, relaunch, sign-out, sign-in walked on the simulator |
| Story 2, database: meal tables, food seed, story day fixture | T040, T041, half of T038 | 74 isolation steps; seed and fixture tests |
| Story 2, server: `meal-advice` with free first advice, questions, photo cache, stub | T038, T039, T042 to T047, T049, server part of T048 | 18 test steps; three runs over HTTP with the stub |
| Evaluation runner and plate set format | T060 | 9 tests; dry run; never run against a real model |
| Boards 116 and 117 (edit and delete a logged meal) | design | rendered; not reviewed by the owner |
| Story 2, app: Today, tab bar, add sheet, meal detail with edit and delete; camera, analysing, question, advice, correction, over-target, daily limit, offline | T048, T050 to T059, T061 | `scripts/check.sh --db` passes; every board of the story compared side by side (21 to 24, 27, 39 to 44, 75, 83, 90, 100, 116, 117); the whole flow walked on the simulator against the stub |
| Story 3, server: `dietitian_notes` and `chat_messages`, the statistics sheet, the chat with seven tools and the dietitian's own messages, the weekly notes checked against the statistics, the nudge, the cron job | T062 to T065, T069 to T073, T075, T077 | 89 shared tests, 14 database and function tests (163 steps), 9 evaluation-runner tests; chat, review and push-jobs called over HTTP through the edge runtime with the stub. No real model call and no real push |
| Story 3, app: local reminders (five kinds, cancelled when a meal is logged), the reminders screen, the questions asked later (reminders with the system permission, meal times, obstacles), the chat with streaming answers and action buttons, the notes screen with delete | T066 to T068, T074, T076, T079 | `scripts/check.sh --db` passes; boards 11, 13, 15, 25, 26, 58, 73, 77 compared side by side; reminders seen arriving on the simulator; chat and notes walked against the stub |
| Evaluation sets for advice, safety and chat, and the rule corrections they led to (D53, D54) | T078 | `scripts/check.sh` passes (28 tests in `evals/`); dry runs of all sets; never run against a real model |
| Stories 4 and 5, database: `weekly_menus`, `menu_meals`, `weekly_reviews`, `weigh_in`, `streak`, `badges`, the cron jobs `menus` and `reviews`, the delete rule for weigh-ins, fixture options `menu` and `review` | T082, T093 | 136 isolation steps after a clean reset; fixture tests |
| Story 4, server: `menu` (generate, change, rebuild, dislike), `menuCheck`, the menu prompt and stub, `get_menu`, the greeting's breakfast | T080, T081, T083 to T086 | 22 unit tests, 11 function steps; HTTP runs with the stub; architect's own end-to-end run (generate, then a weigh-in "faster": the menu was rebuilt at 1,850 kcal without counting a change) |
| Story 5, server: `weigh-in`, the weekly review written to `weekly_reviews`, the context counting from the first plan (D51) | T092, T094, T095 | function tests; reference weigh-in over HTTP gives the three options of the rules contract |
| Story 4, app: the exclusions question, the menu tab with change sheet, preparing and no-changes-left states, the menu meal with "Menüdeki gibi yedim", the photo of a menu meal, dislike | T087 to T089, T091 | boards 12, 32, 33, 78, 91, 92 compared with the app by the architect; walked with real taps against the stub |
| Story 5, app: weigh-in with the 5 kg confirmation, target reached, weekly review with the rating request on leaving it, progress chart, badges, weight history with delete (board 118) | T096 to T102 | boards 34 to 38, 93, 94, 118 compared with the app by the architect; walked with real taps; the rating request seen as the system's development stand-in |
| Story 6, server: `water_logs`, `exercise_logs`, `activity_days`, `frequent_foods`, `frequent_meals`, `food_search` with Turkish letters folded (D65), `barcode` (Open Food Facts, checked before storing), the `text` and `label` kinds of `meal-advice`, `waterGoal`, `healthChecks`, the slot rule in `rules.ts`, water in the dietitian's context | T103 to T107 | gate after a clean reset (267 database steps); HTTP runs with the stub |
| Story 6, app: barcode, product, label mode, food search, food detail, saved foods, the estimate when nothing is found, the add sheet with frequent meals; manual entry, voice (logs at once, D60; typing mode where the phone cannot recognise on the device), exercise, water, the day detail with a templated tip (D61) | T108 to T114 | boards 39, 45 to 54, 101 and 119 to 122 compared with the app by the architect; every flow walked with real taps against the stub; real speech not tried (simulator) |
| Menus evaluation set; the upper protein limit for `heart_kidney` menus (D62) | T090 | 34 tests in `evals/`; dry run of every set |
| Stories 7 and 8, server: `store-webhook` (RevenueCat events in one table), `account` (export, delete, support, guarantee claim, development purchases behind `DEV_PURCHASES`, D66), `subscription_access` as the one source of access with the 72-hour grace (D69), the guarantee's rules on the server (D70), the trial-ending reminder, `plan-update` with every limit of a hand-set plan (D68), consent checked by `weigh-in` | T115 to T117, T121 to T124, T126, T128 to T131 | gate after a clean reset (333 database steps); every action seen over HTTP |
| Story 7, app: the purchases module (RevenueCat's module, development mode without a key), paywall, why, guarantee terms, subscription with cancel and resume, the unverified-subscription sheet, Today locked and after a subscription ended (board 123), the five guarantee states | T118 to T121, T125 | boards 20, 62, 81, 102 to 106, 109 to 115 and 123 compared with the app by the architect; a new user walked from sign-up through trial, cancel, expiry and purchase with real taps; **the real store path has never run** |
| Story 8, app: profile, personal details and nutrition goals through `plan-update`, preferences, language (the profile's language wins at start), privacy with export, consent withdrawal and account deletion, support; units (lb, ft) on every screen of the app | T132 to T137 | boards 55 to 57, 59, 60, 64, 65, 79, 80, 99 and 107 compared with the app by the architect; every flow walked with real taps |
| Story 9: `weather_cache`, `ramadan_times` (empty), the 81 provinces, `weather-refresh` behind a provider interface with a stub (D72), the weather in the dietitian's context with a six-hour age limit (D74); the four season layers, Today's theme, weather line and first sentence, the theme screen with a one-time location reading | T138 to T143 | gate after a clean reset (339 database steps); boards 21, 28 to 31, 76 and 123 compared with the app by the architect; the walk with real taps; 50 of the 81 coordinates cross-checked by the architect, none against an official source |
| Story 10, Ramadan mode: the fasting day in `rules.ts` (D78, D79), `meal-advice`, the menu with a Ramadan week, the dietitian's messages, logged days and weekly statistics on fasting days (D80), dates at iftar; the app's screen 61 with the doctor-first popup (board 124), Today, the menu tab, every way to log, and reminders moved to sahur and iftar. Also a fix for a first menu asked for in the afternoon (a story 4 defect). Three small parts were written by a free model (opencode) from exact briefs and reviewed line by line | T145 to T147 (T144 open) | gate after a clean reset; boards 61 and 124 compared with the app by the architect; the walk with real taps on a test week; **the official times are not loaded**: Diyanet's site refused automated reading |
| Launch gates written; access-rule coverage and secrets checked; the sample menu's evening snack (D75) | T162, T167 | by the architect (documents and checks); the fixture change by a free model, reviewed and tested |
| Story 12, database: groups, members, posts, comments, likes, reports, blocks with their access rules, the views the screens read, `join_group`, the export extended, a fixture option `groups` (D81) | T151 | gate after a clean reset (375 database steps); the migration read line by line by the architect; every rule's test seen failing when the rule is weakened (builder) |
| 19 December, afternoon (D90 to D101): usage per account; deleting one's own post or comment asks first (boards 129 to 132); `blocked_between` out of the API (D93); a queued menu-meal photo keeps its menu meal; Today's load failure with a retry (board 128); the menu's daily-limit line and no avoid note from a refused dislike (D94); the group menu's share sheet on iOS (D95); boards 133 to 136 drawn from the app (D96) | f28 to f35 | each diff read; tests; screens beside their boards; flows tapped on "iPhone 17e"; the database read |
| The first Android build (D97, D98): built with no change, main screens, sign-in and a manual entry on the emulator `Dilim_AI_Pixel`; the reminders' notification channel (popup, channel, a reminder in the shade) | f36, f37 | screens beside their boards on the emulator; `dumpsys notification`; the database read |
| The groups code read line by line (r1, closes D84's reading); six of its findings fixed: an invite link survives sign-in and sign-up, no second group on a retry, late answers dropped, the length rule on the sent text, joining twice counts as joined (D100) | r1, f39 | the invite link walked on "iPhone 17e" and `group_members` read; the length rule by test and flow; the rest by reading |
| The translations audited: every key in tr, en and de, placeholders equal; nothing to fix (h1) | h1 | a script, checked by the architect |
| The security review (r2): seven proved holes listed in D101 for package f40 | r2 | proved on the local stack with throwaway users, the first three read by the architect |
| Security (D101, D104, D105): sign-in by e-mail code only (password sign-up gives no session, password sign-in refused by a hook), account deletion at any folder depth, a block hides the group profile, no future weigh-ins, a rolling AI cap reserved before each call, the guarantee on records of their own day, bounds on exercise, photos and photo paths, limits on export, support and barcode | f40, f42 | each attack a failing test first (`supabase/tests/security.test.ts`, ten steps); the attack tried by hand after a restart; a new user's code sign-up through the API as `auth.ts` calls it; gate after a reset |
| Android: the keyboard no longer covers the composers (feed, dietitian, comments, voice sheet), the camera recovers after a grant in Settings (D102); the health screen and the refused microphone walked (f43) | f41, f43 | seen on the emulator, iOS unchanged on "iPhone 17e" |
| After D107: the subscription known to RevenueCat by a secret purchase id (f46); a stored session of a deleted user ends on the welcome screen (f45); no blank screen for a signed-in user without a plan (f47, f49); the camera's tips once the preview runs (f44); the AI cap counts requests, one guarantee rule for screen and server, names kept in one's own blocked list, deletion fails loudly (f48); reviews of the security diff (r3), the development warnings (r4) and accessibility (h2) | f44 to f49, r3, r4, h2 | failing tests first for every server change; iOS walks on "iPhone 17e", Android on the emulator; gate after a reset |

## In progress

**The harness is stopped (19 December 2026, 21:00, D111; week 31%).** No builder is running.
Builders were Claude Code agents (D99, D107: Sonnet, Haiku), up to five at once. Nothing is left
that can be built and verified without the owner: the list under "Next" starts with the Anthropic
key. Small known items, none blocking: a cold start or deep link straight onto a sheet or the
camera shows it as a card (only the native widget would; D110); board 90's text also serves the
barcode limit (D109); walks on the story day that weigh in are refused until 27 December, because
the server reads the real clock (D109).

**Done on 19 December 2026**, all code by opencode's free models from briefs `build-state/f6*`
to `f15*`; the gate `bash scripts/check.sh --db` passed on the result (46 database tests with 379
steps, 133 app tests, 37 evaluation tests, 143 server unit tests):
- **Story 12's screens** (T152 to T155): list 67, blocked 98, new private group 69 with the invite
  link, joining by a link, feed 68, comments 82, report 96, the sheets 95 and 97. Every board
  compared with the app; tapped through with two accounts and checked in the database.
- **A group's own menu** (D88; boards 125, 126, 127 new, board 68 gained the header button):
  share the link again, leave, delete. Tapped: leaving a private group, deleting an owned group,
  the public variant; checked in the database; sheet and leave popup compared with their boards.
- **The architect's reading of story 12's code (D84) is done**: no defect found in the options
  menu, comments, report, new group, join, avatar, feed and group menu.
- **Invitations** (story 13, T157 without the reward; D87): board 63 as `profile/invite.tsx`
  (compared with the board), the link's route `app/invite.tsx`, `onboarding-complete` sets
  `invited_by` (function tests). On the simulator: the phone's own link dialog opens the app and
  the code is in the stored sign-up answers, also after a restart, and a second link replaces the
  first. The first builder (`big-pickle`) had the link write past the answers' provider, so the
  next answer would have erased the code; found by reading, fixed by a second builder.
- **The Ramadan evaluation package**: the four Ramadan menu profiles run, two safety cases
  added (`diabetic_fasting`, `skip_sahur_faster`). Its checks pass; **its code was not read by the
  architect**.
- `expo-clipboard` was added for "Kodu kopyala" (one rebuild of the simulator build).
- **Health data** (story 11, D89; briefs `f17`, `f19`): the provider with its development
  stand-in, the sync (13 tests), board 14 as `setup/health-sync.tsx` (compared with the board),
  the sync on app open, and burned calories in `day_target` (migration `0011_health.sql`, cases in
  `rls.test.ts`). On the simulator: "Sağlık verisini bağla" wrote today's `activity_days` row
  (6,240 steps, 35 minutes). T148 to T150 stay open: no real provider, board 74's system sheet
  never seen.
- **The widget's screen and data** (story 13, board 66; brief `f16`): `profile/widgets.tsx`
  compared with the board, `widgetData.ts` tested. T156 stays open: no native widget. A failed
  load shows only the frame there, because `useToday` hides load failures from every screen.
- **A test that every translation key the screens use is a text in the Turkish file** (D85;
  `mobile/src/i18n/keys.test.ts`, 1,043 keys and 104 prefixes in 82 files, none wrong). Proven by
  breaking the `join` key on purpose: it fails with the file, the line and the key.
- The gate passed again on all of this (46 database tests with 379 steps, 155 app tests).
- **Accessibility, first step of T159** (briefs `f21`, `f23`): `mobile/src/accessibility.test.ts`
  reads every screen and component for five basics (a pressable has a role; a pressable without
  words has a name; a text field has a name; a picture is described or hidden; text may grow). It
  found nine gaps in the whole app; six are fixed, three stay on its open list (text that may not
  grow: the large number of `TextField`, the digits of `TimePickerSheet`). Proven by removing a
  role on purpose. It reads source text: a role set inside a shared component or passed by a
  spread is not seen. Reduced motion is not looked at yet.
- **Found by tapping and fixed** (briefs `f20`, `f22`): after leaving or deleting a group the app
  returns to the one groups list (`router.dismissTo`); the confirmation after reporting a comment
  was drawn outside the sheet's accessibility group and behind an open keyboard, so a screen
  reader (and Maestro) never met it: the toast now lives inside the sheet.
- **Tapped since**: taking a like back, deleting one's own post, reporting a comment with its
  confirmation, "Kodu kopyala" (the simulator's clipboard held the code), leaving from the list
  and going back. The flows are kept in `e2e/` with a guide.
- **T159 is done** (briefs `f24`, `f26`): the last pinned texts may grow to 1.3 times (looked at on
  the simulator at the extra-extra-large size); sheets and toasts no longer move when the phone's
  Reduce Motion is on (`mobile/src/lib/motion.ts`; the stack's own transitions already follow the
  setting); the accessibility test has six rules and no finding in 110 files. What it cannot
  replace, a person with VoiceOver and TalkBack on real phones, is a launch gate.
- **A test of the texts in three languages** (brief `f25`; `mobile/src/i18n/texts.test.ts`): the
  same variables, complete plural forms, nothing left in Turkish, no leftovers. 1,230 texts per
  language, no real finding; a native speaker's reading of the German is still T164.
- **The Ramadan evaluation package's code is read** by the architect: no defect.
- **Tapped since**: "Engeli kaldır" (the block goes from the database), and an invite code staying
  in the stored sign-up answers after an answer (`{"inviteCode":…,"sex":…}`).
- **A whole sign-up from an invite link in one run** (brief `f27`; `e2e/signup-invite.sh` with its
  two flows): the link, every question, the e-mail code from the local mail catcher, the first
  screen of the app. Run three times by the builder, which drives and reads the simulator itself;
  the architect read the database: three new profiles, each `invited_by` the reference user. No
  fault of the app on the way.

**Not done, and to do when work resumes:**
- Not tapped: both share sheets (the phone's own), "Gruba git", deleting one's own comment.
- T157's reward and T156's native widget wait for the owner (reward decision, developer and
  RevenueCat accounts).
- A test user switched by `scripts/shot.py --signout` and `--signin` without restarting the app
  leaves screens that wait for the session's user empty; restart the app after switching. A
  signed-out app on the build simulator is in English (the phone's language): use the English
  texts in Maestro there. `xcrun simctl openurl` shows the phone's "Open in Dilim AI?" dialog:
  tap "Open" with Maestro before checking what the link did.
- `blocked_between` still reveals a block (D81).

**What was learned about opencode's free models**: they have their own quota. On 18 and 19
December `deepseek-v4.1-flash-free` and `big-pickle` answered "Free usage limit reached";
`subq-savant-1.4-free` did seven packages in a row without a limit and worked well from boards and
pattern files; `flint-v1.1-free`, `iceman-free` and `nemotron-3.5-lightning-free` answered a probe
and were not used. Probe before a package: `opencode run -m opencode/<model> "Reply with the
single word: ok"` in an empty folder. Builders are denied `supabase db reset` (`opencode.json`):
the architect resets and runs the database tests for them. A package that is cut off is continued
by another model from its notes with a short second brief (`f6b-groups-list.brief.md`). Start a
package only with the tool's background mode, never with `&`. Free models cannot see the
simulator: every defect of 19 December was a visual one that the checks could not catch, so look
at every screen and tap through every flow (`maestro --device <udid> test flow.yaml`; a text that
has an accessibility label of its own is found by that label, not by its text).

## Next

**30 December 2026, afternoon and evening (D156 to D164; packages f106 to f113).**
The owner launches without a lawyer and without a registered dietitian until real users grow (D156). Done and pushed, each with the gate passing:
- **Legal (f106, D159, D160):**
  - `legal/` holds the research with sources and the texts in tr, en and de (privacy notice, health consent, terms, subscription and guarantee terms).
  - **The AI is never called "diyetisyen"** (a protected title, Law 1219). It is the "yapay zekâ beslenme koçu", the tab is "Koç", and the store name is `Dilim AI: Beslenme Koçu` (f110).
  - The paywall shows renewal, cancel, the withdrawal exception, the guarantee's condition and links.
  - Yearly renewal reminders 30 and 7 days before, as a push and a Today card (board 183).
  - The legal texts open without an account (board 182).
  - Retention: support messages 2 years, `ai_calls` 1 year, replaced lists 12 months (migration 0026).
  - The controller is the owner by e-mail, with no postal address (D164, f113).
- **Health (f107, f111, D161, D163):**
  - The harness's dietitian review: the deficit is capped at 1 % of body weight a week, and at 550 from 65 or under BMI 25.
  - Tighter rapid-loss and under-eating rules, and warnings for keep plans, the 275 plan, pregnancy and eating-disorder history (boards 187 to 191).
  - A day's target never goes under the minimum (migration 0027), and exercise entries are limited.
  - Safer list swaps; a free vegetable is at most 50 kcal; 62 safety cases.
- **Crash reports and analytics through Firebase (f108, D157):**
  - On only when `GOOGLE_SERVICES_JSON` and `GOOGLE_SERVICE_INFO_PLIST` name the files in `~/.dilim-ai/`.
  - Analytics is off by default behind a switch, and its consent is recorded.
  - No advertising id; AD_ID and the ad-services permissions are blocked.
  - Proven in the Crashlytics console and DebugView on both platforms.
  - Release builds need dSYM upload set up.
- **Widgets:**
  - The pink look (f109, D158).
  - Then redesigned from research, the owner's choice B (f112, D162, board 185): one ring around the calories left (Swift Charts on iOS, pre-rendered steps on Android), the three macros, and the next meal with a camera button.
- **Dependabot 16 to 18** fixed by overrides (f111).

Open after f114 (2 January 2027). Done by f114:
- the welcome line;
- the signed-out widget language;
- `lowProtein` follows `healthScore`;
- the dSYM upload, proven on a Release simulator build;
- boards 188, 189 and 191 and the exercise limit, walked;
- the widget taps and their English and German texts;
- Android for f105, f110 and f111;
- the exercise chips readable again.

Still open:
- **The owner: Apple and Play accounts; AI credit and the go for paid models** (D123). No real plate, menu, review or list has gone through a real model.
- **Once real users start:** the KVKK standard contracts with every provider abroad, notified to the Authority. Legally this is due from the first user; the owner chose to do it then.
- **Before the first store payout:** the GVK 20/B certificate and a dedicated bank account.
- **Once the app grows:** a lawyer and a registered dietitian review what the harness decided (D156). Left for the dietitian: the adviser's health-score cap, its looser proposals, and the food values that look wrong (TürKomp needs a licence).
- **Not verified:**
  - the iOS lock-screen widgets on a real device;
  - the dSYMs of the dynamic frameworks (only the app's own dSYM is uploaded);
  - a native reader for the English and German texts.

**29 and 30 December 2026 (D141 to D155; packages f87 to f105, builders on Opus and Sonnet).**
Done and pushed, each with the gate passing:
- **Onboarding** as Cal AI's flow, in Dilim's design. It has 17 questions (boards 141 to 153, D141 and D142), was built by f93 and f99, and uses migration 0022.
- **The light look** (D144). The boards were done by f88 and the app by f89; the palette and its AA corrections are in `build-state/light-palette.md`.
- **"Sen söyle, ben hesaplayayım"** with voice entry (D145).
- **Move reminder and notification tone.** The move reminder is driven by steps, with no home detection (D146). The tone of the texts follows sex, the women's texts are playful, and a neutral option exists (D147). Both were built by f95, with migration 0023; the copy is in `specs/001-ai-dietitian-app/copy/notifications.md`.
- **The pink look for women** (D148). It is switchable; f94 drew the boards and f100 built it, with migration 0025. Board 02 turns pink in place with a right-to-left wipe (f104). The reload after "Devam et" is now covered by the mark (f105); in a development build about 1.4 s of black from the dev client remains before the cover.
- **The icon** with a viewfinder (D149). Six seasonal icons can be chosen on the theme screen; the icon changes only when the user taps (D150, f97, f100).
- **Marketing lines and store texts.** The two marketing lines are D151; the store texts in tr, en and de were done by f103.
- **The dietitian's list** (D143, D152 to D155). It is an exchange list, using the synthetic client "Selin" on boards 168 to 180 (f98). On the server: exchange groups, `measures.csv`, migration 0024, and `list-read` and `list-swap` (stub only, f101). In the app: the onboarding branch, reading and checking, Today with swaps and the Listem tab (f102). The follow-ups of f105:
  - "X yerine" corrections;
  - the gallery picker, using `expo-image-picker`;
  - an unfinished-list card on Today;
  - zeytinyağlı dishes out of the free vegetables.
- **f96.** The 81 province coordinates are within 1.9 km of OpenStreetMap.
- **f90.** The dependency alerts are fixed.
- **f91.** A date-dependent test is fixed.

Open from these days:
- **Android, not seen.** The pink wipe, the seasonal icons and the image picker were not checked there. f105's emulator build timed out twice while the host was under load from macOS `searchpartyd`.
- **The real list has not been read.** The owner's sample list must never enter this public repository; it is kept in `~/.dilim-ai/samples/`. Reading it needs a paid vision model (D123).
- **iOS builds.** A Release build was not measured for the reload's black.
- **The English and German texts** added since f87 are drafts.
- **For the registered dietitian:** the exchange groups, the household measures, and the line of 150 kcal per portion for a free vegetable.
- **For the lawyer:** the KVKK sentence on board 169 and the wording "uygun fiyatlı".
- **The simulator runtime.** After Xcode 27.3 the iOS runtime was downloaded again, so every simulator UUID changed. "iPhone 17e" is `7393B9C5…`, and the demo's build target "Dilim AI demo" was recreated.

**Where to continue (end of 20 December 2026, D112 to D123):** read decisions D112 to D123 first.
Standing rules: no paid model call until the owner says so or production (D123); never delete
`~/.dilim-ai/firefox-profile` (the owner's signed-in accounts); stop only processes you started
(the demo runs its own functions server). Open items, in order:
**21 and 22 December 2026 (D124 to D127; packages f56 to f66, r5):** builders were Claude Code
agents on Opus and Sonnet, up to five at once. Done and pushed: the review of 20 December's code (r5)
and its fixes (f58 no e-mail sign-in outside development, sign-out leaves Google; f59 the evaluation
runner obeys the tier, a wrong `AI_TIER` fails loudly); the home-screen widget on both platforms
(f57, T156); real HealthKit and Health Connect, read only (f60, f61, T148 to T150); Health Connect's
privacy link (f62); Android walked story by story (f62) and its findings fixed (f64: Google Play
named on Android, the birth date's month, the camera's slot); iOS loose ends tapped (f63: account
deletion to the welcome screen, the widget in three languages, story 12's untapped items, a cold
start on the camera can be closed); the mark and the app icon are a slice of an apple (D126, f65).
Each package's notes are `build-state/f5x` and `f6x`; screenshots of f62 to f64 and f66 are local
only. The gate with a reset passed after the health merge (49 database tests, 395 steps).
Later on 22 December (D128): three more widgets (f67: calories eaten, left, and both; iOS lock screen, small on Android's home screen), the store publication details in `store/app-store.md`, `store/google-play.md` and `store/screenshots.md` (f68; each starts with what waits for the owner, and f68 lists what would stop a review: Sign in with Apple off, no reviewer login, no Terms and privacy links on the paywall), and 48 framed store screenshots plus Play's feature graphic and icon in `store/screenshots/` (f69; raw captures are local only; the English and German plate, chat and groups pictures still show the stub's Turkish text and are named `_stub-turkish-text`; iOS pictures are 1206x2622 only, the iOS widget picture is the app's widget screen). f69 also blocked four unused Android permissions and set the iOS encryption declaration.
Known and open after these days: on iOS the health screen shows no sign of being connected when the
Health store is empty (board 14 has no connected state); the widget refreshes only when Today loads
and Android shows a placeholder after a force-stop; the slow first sign-up on a loaded machine was
measured, no cause in our code (f64); not walked on Android: a barcode result, saved foods, export,
the permission popups, the back gesture against each board; `router.back()` without a fallback
remains on sheets that need a scan result. Real phones and signed builds: nothing of the widget or
of health data has been seen there.

1. ~~The free model on plate photo and label, the full free sets~~: tried by f56. The free cap is
   50 a day until 5 credits are **bought** on OpenRouter; every free image model refused (503, 429).
2. ~~Another `:free` id for menus and reviews~~: none answered; the one that does cannot finish a
   menu (f56). These four routes need paid calls (D123 is the owner's to lift).
3. The owner: one real Google sign-in on the demo, the RevenueCat confirmation mail, Anthropic or
   OpenRouter credit, real plate photos for `evals/plates`.
4. Apple Developer and Play Console accounts (Apple sign-in, iOS push, store products).

Nothing can be built further without the owner. In the order that unblocks the most:
1. **An Anthropic API key and the approval of the evaluation cost** (T161, T163): nothing that
   calls the model has ever run against a real model. First the evaluation sets, then the models
   per route.
2. **Apple and Google developer accounts and RevenueCat** (T127, T156, T148 to T150, T166): the
   store path of purchases, the native widget, HealthKit and Health Connect behind
   `mobile/src/lib/health.ts`, Sign in with Apple and Google, push on real phones, Android (never
   built).
3. **Decisions and texts**: the invite reward (T157), the three placeholders in the app (the data
   controller's name and address, the privacy notice, the support answer time; T160), the weather
   provider, the e-mail sender. (The prayer times of Ramadan 2027 are loaded, D129.)
4. **People**: a lawyer, a registered dietitian, a native speaker for the German (T164), and a
   person with VoiceOver and TalkBack on real phones.
5. **A look at what the architect decided for the owner**: boards 109 to 127 (`design/review.html`
   shows 109 to 123; 124 to 127 were drawn after it), and the provisional decisions D84 to D89.
The gates before the stores are in `specs/001-ai-dietitian-app/checklists/launch.md`; open points
are at the end of `decisions.md`. The three small things listed here before (a failed load of the day, deleting one's own post,
`blocked_between`) are done (f29 to f31, D93). f40 to f49 (D101 to D110) are done.

## What is running on this machine

| Service | How it was started | Needed for |
|---|---|---|
| Local Supabase (Docker) | `supabase start`; `supabase db reset` loads the migrations and the 305 foods | everything on the server |
| Metro | `cd mobile && source ~/.nvm/nvm.sh && nvm use && npx expo start --port 8081` (never with `CI=1`) | the app on the simulators |
| Functions with the stubs | `/tmp/dilim-stub.env` holds `AI_STUB=1`, `CRON_SECRET=local-dev-cron-secret`, `DEV_PURCHASES=1`, `STORE_WEBHOOK_SECRET=local-dev-webhook-secret`, `WEATHER_STUB=1`; then `supabase functions serve --env-file /tmp/dilim-stub.env` from the project root. After a database reset run the weather refresh once: `curl -X POST http://127.0.0.1:54321/functions/v1/weather-refresh -H "Authorization: Bearer local-dev-cron-secret"` | walking every flow without a key, a store or a weather service |
| Simulator "iPhone 17e" | app installed by `cd mobile && npx expo run:ios --device "iPhone 17e" --no-bundler` | first screen builder; test user `deniz-a@example.com` |
| Simulator "iPhone 17e B" | created and installed as `HARNESS.md` describes | second screen builder; test user `deniz-b@example.com` |

### Motion (D131, f71, 22 December 2026)

Built with React Native's own `Animated` (`mobile/src/theme/motion.ts`, `src/lib/motion.ts`, `src/components/Motion.tsx`) and seen on the iPhone simulator only. Open: about 45 screens still use React Native's plain `Pressable` (swap the import for `@/components/Motion`); nothing was run on Android; a card leaving Today still jumps; the moving numbers run on the JavaScript thread and stutter once on a cold start. The simplification pass of the screens the owner asked for the same day is not started: review each flow, then boards, then code.

### The sign-up character (D132, f72, 22 December 2026)

`mobile/src/components/Character.tsx`: the mark with a face, on the welcome screen, on the end of the sign-up bar and on plan ready; seen on the iPhone simulator in English and Turkish. Open: not run on Android (the character overhanging the bar and the dots' clipping are the risks), German and large text not looked at, options enter as one block, the owner has not judged the face.

### The paces (D134, f74, 22 December 2026)

Slow 550, balanced 750, fast the largest allowed; restricted mode as before. Open: the seeded group "Haftada yarım kilo" still says "dengeli plan yapanlar" (migration 0010, boards Gruplar and GrupDetay, `rls.test.ts`): half a kilo a week is now the slow plan, a new migration and the two boards are needed; the store's plan-ready screenshots carry the old name; plan-ready, profile and the dietitian's notes were not looked at on a simulator with the new names; eval profiles p17 and m10 moved from 275 to 550.

### The advisers' first tests (22 December 2026, `build-state/agent-tests/`)

Run inside the session, no paid call. Found and **not fixed**: (1) the rapid-loss warning (1% of body weight a week over two weeks) fires in the first weeks of a fast plan although the loss is the plan's own plus water; (2) the plate prompt answers "ok" for a drawing or a screen showing food; it never asks about bread or a drink beside the plate; it asks questions whose answer cannot change the advice; (3) an item without a food-list match keeps the model's own calories; (4) `fitPlate` can advise far under the budget (369 of 650 kcal) because of the whole, half, none steps; (5) the menu's model does not see sodium and both passing test weeks were above 2,300 mg every day, also for a heart or kidney user; a vegetable dish is not required daily; breakfast counts toward repetition; (6) the chat prompt has nothing for users who start at a healthy weight. The repository has **no real food photo**: the owner was asked for five to ten.

### The chat acts (D136 step 1, f75, 22 December 2026)

`plan_options`, `propose_meal`, `log_water`, `open_plan`, `open_add`; table `meal_proposals` and `log_meal_proposal` (migration 0019); board 137; seen on the simulator with the stub. The free model called all three tools correctly on one question each (`evals/RESULTS.md`), but wrote two answers twice and leaked one line of its reasoning in English. Open: "Düzelt" leaves the proposal open, so logging by hand and then tapping "Kaydet" logs twice (close the proposal on "Düzelt"); the card appears only after the messages reload; water stays logged if the answer then fails; `search_foods` writes "(180 g)" twice in a portion; English, German, Ramadan mode and Android not looked at.

### The first wave of D138 (f77 to f80, 22 and 23 December 2026)

Done: the plate prompt (drawings are `no_food`, one question that must be able to change the advice, bread and drink as its subject) and the plate evaluation's "advice would differ" score; the menu's model sees sodium, is asked for a vegetable dish a day and calcium for users without dairy, breakfast outside the repetition limit, four new measures; the chat's open points (Düzelt closes the proposal, migration 0020; card and chip with the answer; water undone on a failed answer; repeated sentences dropped); the press animation in 41 more files; today's motion, the character, the paces and the chat tools seen on the Android emulator. **None of the new prompt lines has been tried on a model.** Open: a card leaving Today still jumps (LayoutAnimation worked on iOS only and was taken out); Android has no ripple anywhere (a design decision, not taken); the calcium set of seven dishes is a builder's estimate for the dietitian; `mobile/app/scan/question.tsx` still carries the unreachable two-question branch (goes with D139's change 4); a free model can still write its reasoning into its answer.

### Simplifications and dependencies (f81, f82, 23 December 2026)

D139's eleven changes are in the app (seen on iOS only). Dependency alerts: css-what and minimatch fixed by `overrides` in `mobile/package.json`; **plist (high) left open on purpose**: build-time only, the flawed binary parser is not in the installed 3.1.1, and version 5 is ESM-only inside prebuild; the owner may dismiss alert 6 as not used. `npx expo install --check` wants three patch updates (expo-router, expo-splash-screen, expo-widgets): not done, two are native modules. The sample group's text is corrected by migration 0021.

### One hour, six agents (D140; f84 to f86, 23 December 2026, midday)

Done and pushed: the weigh-in screen's line above the options explains the scale (`scaleNote` in `rules.ts`: the early-water note in the first 14 days, the slowing note on days 15 to 28; the rapid-loss warning's text matches D137; boards 138 to 140; seen on the iPhone simulator in Turkish). A card leaving Today collapses by an animated height (`Leave` in `Motion.tsx`; smooth on iOS, on Android one half-collapsed frame was caught at a slowed 3,000 ms, the emulator captures about one frame in two seconds). D139's simplified screens walked on Android (`build-state/f84-android-d139.md`): all eight points match their boards. Its screenshots (`build-state/f84-shots/`, 14 MB) are local only. `build-state/dietitian-fast-start.md` is the adviser's proposal for a largest deficit tied to body weight, for the registered dietitian; nothing of it is built, and the stepped fast start is dropped (D140).
Open: the rapid-loss text was not seen on a screen (board 140), nor the two notes in English, German or on Android; `scaleNote`'s tests were written with the code, not seen failing first; its 3.0 kg and 0.6 wait for the registered dietitian. From the Android walk, not fixed: the first row of the plate advice touches the card's top when its second line wraps (`mobile/app/scan/advice.tsx`); the hint "Sık yediğin bir öğünü kaydetmek için…" stays under the saved list after a food is saved (`mobile/app/food/search.tsx`); the number field shows "88.5" while typing and "88,5" after. Not started: D136 steps 2 to 4; six Expo patch updates (`npx expo install --check`: `expo`, `@expo/ui`, `expo-linking`, `expo-router`, `expo-splash-screen`, `expo-widgets`; they need every app rebuilt). Test users left in the local database: `deniz-a` (plan and weigh-ins changed by SQL, dev clock 4 January 2027), `deniz-b`, `deniz-and84` on the emulator.

### Store screenshots, second round (f83, 23 December 2026)

72 pictures: iPhone 6.3 inch, iPhone 6.9 inch (new, simulator "Dilim store 6.9") and Android, eight each in tr, en, de, showing the app after D131 to D139; the plate, chat and group pictures are in their own language now (the stub answers in the request's language; texts written by hand). The camera tips screen draws on both platforms with css-what 8. Not store-ready: the iPhone widget picture is the in-app screen; the Android home-screen picture shows the emulator's real date on a light wallpaper; the chat header says "Diyetisyen" in every language (the persona title is configuration); the feature graphic is Turkish only; plate, menu and chat contents are stand-ins, not a model's. `/?now=` does not set the development clock, `/(tabs)?now=` does.

### The hosted test backend (D114)

On 22 December 2026 (D129, D130): the Ramadan times are in (`supabase db push --remote --include-seed --yes`, 2,349 rows), the functions were deployed again and one weather refresh filled all 81 cities from MET Norway. The keychain entries need their account: `-a supabase` for the token, `-a wfmdumhwehoqhwwizfpr` for the database password and the secrets.

Supabase project "Dilim AI" (ref `mdrzxulntkwnhdshapbc`, Frankfurt, free plan) in the owner's
second Supabase account; this folder is linked to it (`supabase/.temp`, ignored). Migrations 0001 to
0016, the foods, the 12 functions, two secrets and the vault values are in. Its access token,
database password and secrets are in the owner's keychain only: "Dilim AI Supabase token" (account
`supabase`), and "Dilim AI Supabase database", "Dilim AI CRON_SECRET", "Dilim AI STORE_WEBHOOK_SECRET"
(account `wfmdumhwehoqhwwizfpr`). Pass the token as `SUPABASE_ACCESS_TOKEN` (the CLI's own login is the
first account) and the database password as `SUPABASE_DB_PASSWORD`; deploy again after a change with
`supabase db push --remote` and `supabase functions deploy --yes`. Never set `AI_STUB`,
`DEV_PURCHASES` or `WEATHER_STUB` there. E-mail sign-in is off there (D115) and Google is on (D116);
the app does not point at it yet. The first hosted project (D112, `bcyzzpisutmagjsmoaur`, first account) is
paused with its data, and `sahada` runs again (D113).

### The owner's service accounts (D112 to D117)

Set up on 20 December 2026 with the owner's Google address; every secret is in the macOS keychain
(names start with "Dilim AI") or in `~/.dilim-ai/` (mode 600), never in the repository. Supabase
(second account, D114), Google Cloud and Firebase project `dilim-ai` (D116, D117; billing off),
Anthropic workspace "Dilim AI" (key expires 19 January 2027, $0 credit), RevenueCat project
`ade030e5` (Test Store products, webhook to the hosted project), Expo project `dilim-ai` (robot
token, upload keystore, FCM V1 key). The browser used for them is a separate Firefox profile at
`~/.dilim-ai/firefox-profile`, kept on the owner's word: start it with
`/Applications/Firefox.app/Contents/MacOS/firefox --no-remote --profile ~/.dilim-ai/firefox-profile`
(add `--remote-debugging-port 9222` to drive it; Google refuses a new sign-in while it is driven).
The app knows the Expo project (f52); an Android build gets Firebase's file only with
`GOOGLE_SERVICES_JSON=$HOME/.dilim-ai/google-services.json` (see `mobile/.env.example`), and with it a
real push reached the emulator through Expo on 20 December 2026.
Model calls go through OpenRouter (D119): the hosted project has `OPENROUTER_API_KEY` and no
`AI_TIER`, so it runs free models only. A route's model is changed in the Table Editor, table
`ai_models` (D120; https://supabase.com/dashboard/project/mdrzxulntkwnhdshapbc/editor), on the next
call; a non-`:free` id is ignored unless `AI_TIER=paid`. Free requests are capped at 50 a day.
Column `model` is for paying users (trial, active, grace), `model_unpaid` for everyone else (empty:
Claude Haiku 5.5 in the paid tier, the free model in the free tier; D122, f55). f54 measured the
three Claude models on small slices for $3.90 (`evals/RESULTS.md`).
f53 results: text and chat work on `nvidia/nemotron-3.5-super-vl:free`; menu and review fail the
server's checks; plate and label were not reached (the free image endpoints returned 503 or 429).

### The owner's own copy to try the app

So that the owner can use the app while builders work, a separate copy of what is committed runs
beside the build (set up 18 December 2026 at the owner's request). Nothing in it is shared with
the builders: not the files, not the database, not the simulator.

| Part | Where |
|---|---|
| Files | `~/apps/dilim-ai-demo`, a git worktree at a commit of `main` (`git -C ~/apps/dilim-ai-demo log -1`); its `supabase/config.toml` has project id `dilim-ai-demo` and ports 5532x (not committed) |
| Backend | its own local Supabase stack: API `http://127.0.0.1:55321`, sign-in mail at `http://127.0.0.1:55324`; functions served with the model stub (`supabase functions serve --env-file /tmp/dilim-demo.env` from that folder) |
| App | simulators "Dilim AI demo" and "iPhone 17" (the one DeviceHub booted; the app's own language set to Turkish there), a debug build whose Metro runs on port 8082 (`RCT_METRO_PORT=8082 npx expo run:ios --device "Dilim AI demo" --port 8082` in `~/apps/dilim-ai-demo/mobile`) |
| To see it | Xcode's DeviceHub (`open -a /Applications/Xcode.app/Contents/Applications/DeviceHub.app`); this Xcode has no separate Simulator app |
| State | at commit `071f7ec` (23 December 2026, 13:41, by `scripts/demo-update.sh`; before that at `834f6c7` of the same night; rebuilt with `scripts/demo-update.sh` because of Google's sign-in module, and its stack restarted so Google is on there; its data kept): stories 1 to 10 and 12, the invitation and widget screens of story 13, health data with its development provider. Its group "Haftada yarım kilo" holds sample members, two posts and comments (fixture user `ornek-uye@example.com`, made with `reference.ts --groups` run from the demo folder); the owner's own account was not touched. Its Metro still answers on 8082 although the shell that started it ended: if the app cannot connect, run `npx expo start --port 8082` in `~/apps/dilim-ai-demo/mobile`. Only the simulator "iPhone 17" is booted for it, shown by Xcode's DeviceHub. Its functions run with `AI_STUB=1`, `DEV_PURCHASES=1` and `WEATHER_STUB=1` (`/tmp/dilim-demo.env`). To update it after a commit that adds a native module, run the session's `scratchpad/demo-update.sh` (checkout, migrations, rebuild, servers, install) |
| To bring it up to date | `git -C ~/apps/dilim-ai-demo checkout --detach main`, `supabase db reset` in that folder, `npm ci` in `mobile/` if packages changed, and a rebuild if a native module was added |
| To remove it | stop Metro on 8082 and the serve process, `supabase stop` in that folder, `git worktree remove ~/apps/dilim-ai-demo`, `xcrun simctl delete "Dilim AI demo"` |

Test users are made with the fixture, for example:
`deno eval --config supabase/functions/deno.json "import { createReference, signInCode } from './supabase/tests/fixtures/reference.ts'; await createReference('deniz-a@example.com'); console.log(await signInCode('deniz-a@example.com'));"`
then `python3 scripts/shot.py --signin deniz-a@example.com <code>`.

## The usage limit

The owner's rule has three bands (see `HARNESS.md`): under 50% of the weekly limit Opus builders
write the code; from 50% to 70% opencode's free models write it and Claude only reviews and
verifies; over 70% the build stops. `python3 scripts/usage.py` prints the band and the figures.

The figure comes from the Claude Code status line: `scripts/usage-statusline.py` writes
`build-state/usage.json` (not committed) every 30 seconds. It was switched on in the owner's
account settings (`~/.claude-work/settings.json`, key `statusLine`) on 17 December 2026 at the
owner's word. A new account or machine needs the same entry (the script's header shows it).

First readings, 17 December 2026, late evening: the status line reports two different figures
for the same windows within seconds (week 4% and 2%, five-hour session 26% and 10%; both
windows reset at the same times: the week on Thursday 24 December at 21:00). Which one the
owner's `/usage` screen shows is not known, so the script keeps the highest figure of the
running window and the rule is applied to that. opencode 2.5.1 is installed; a free model
(`opencode/big-pickle`) fixed a test bug in a scratch folder in 15 seconds, so the path works;
no project package has run on it yet.

## Taking the build up in a new session

1. `git pull` on `main`; if `wip/snapshot` is ahead of it, `git restore --source origin/wip/snapshot --worktree -- .` brings the unfinished files back.
2. Read `CLAUDE.md`, `HARNESS.md`, this file, then the notes of each package in `build-state/`.
3. Start the services of the table above that the next package needs.
4. For each package "in progress": give a builder its tasks, its files, the column "What is left" and its notes file, and say that the files already exist.
5. Otherwise continue at the first unticked task of `tasks.md`.
