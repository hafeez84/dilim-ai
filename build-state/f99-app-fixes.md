# f99 notes
Started. Points 1-14 from brief. Done: (none)
- 1 Wheel/Ruler: only finger scrolls are answers (touched ref, onScrollBeginDrag/onMomentumScrollEnd) in Onboarding.tsx (code done, shots left)
- 2 Screen.tsx: ScrollView margin -20 + content padding 20 (code done)
- 4 pace.tsx Paces + NoDeficit progress=1 (FULL_BAR) (code done)
- 3 Hesap board + PNG done
- 6 paywall permissionAnswered; 7 motion.welcome+test removed; 12 layout; 13 forgetDevice move: (code done)
- 8 menu.ts loadWeek asked via onboarding_answers (code done)
- 10 setup/obstacles+exclusions use OptionRow icons (icons exported from onboardingFlow.ts) (code done)
- 11 selected-tint text colors switched in paywall, ramadan, exercise, groups, guarantee, sheet, notes (code done)
- 14 invite TextInput accessible (needs hierarchy check on sim)
- 9 spec.md rows 1017-1019 done
## Now
- code points 1-4,6-14 written, tsc+lint clean; left: run stack/Metro/sim, shots (1,2,4,10,14), e2e flows (5), gate (check.sh)
- stack: started by me? see below. Stop at end: supabase stop (only if I started), Metro by PID, simulator shutdown iPhone 17e
- stack started by ME (supabase start) 20:13; simulator iPhone 17e booted by me
- serve pid in /tmp/f99-serve.pid (supabase functions serve --env-file /tmp/dilim-stub.env), Metro 8081 pid /tmp/f99-metro.pid (both mine)
- shots done: height/birth/rulers/pace 84,87 in build-state/f99-shots/compare-*.png (look right). Next: setup shots (10), e2e (5), 14 hierarchy, gate
- 14 fixed: field was outside a 0-high Enter wrapper (negative margin) -> paddingBottom LIFT*2; maestro hierarchy now lists 'Invite code' + 'Send'. Left: e2e (5) rewrite+run, gate
- 5 e2e: wrote e2e/signup-questions.yaml, signup-plan.yaml; signup-invite.yaml, signup-existing-session.yaml use them; running e2e/signup-invite.sh next (English sim), then existing-session; README + sh comment update left
- e2e: plan-ready has no 'Your plan is ready' text now; fixed to wait on 'Let's start'; rerunning signup-invite.sh (output to /tmp/f99-e2e1.log)
- f101 reset my DB (architect msg); recreating, rerunning e2e
- serve restarted (died when f101 added functions), new pid in /tmp/f99-serve.pid; rerunning e2e
- e2e PASS: signup-invite.sh (PASS, invited_by ok), signup-existing-session.yaml (Today). Next: gate check.sh --db (log /tmp/f99-gate.log)
- gate 'all checks passed' (--db). Stopped metro, serve, sim, supabase. DONE
