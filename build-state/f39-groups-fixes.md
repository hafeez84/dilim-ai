# f39 notes
- plan: 1 token kept in SecureStore (groups.ts keepToken/takeToken), join route moved out of guard, layout effect resumes; 2 new.tsx form shows at once; 3 createGroup remembers inserted id; 4 refresh guards; 5 trimmed length + maxLength + sending ref; 6 joinGroup 23505 ok
- status: started
- code done, check.sh passed; now sim verify point 1
- point1 seen on sim (e2e/artifacts/f39-1-feed.png); join.tsx started per token. next: sim for 4-6, flow, report

## Report (f39)
Files: mobile/app/_layout.tsx, app/groups/{join,new,[id],comments}.tsx, src/lib/groups.ts, src/lib/groupsView.ts + test, e2e/post-length.yaml, e2e/README.md, e2e/artifacts/f39-1-*.png, this file.
Tests: groupsView.test.ts: 2 tests extended (trimmed limits), seen failing then passing; check.sh: all checks passed (deno 182 passed, 0 failed).
1 Token: join route moved outside Stack.Protected; join.tsx keeps token in SecureStore (groups.ts keepToken/takeToken, survives app close) when signed out or no plan, replaces to '/'; _layout effect takes it once planSaved and pushes /groups/join?token. SEEN on iPhone 17e: signed out, openurl join f38 grup, signin deniz-a, feed opened, group_members has deniz-a. Screenshot e2e/artifacts/f39-1-feed.png. No Maestro flow (sign-in is by app-eval script, not drivable). join.tsx reruns per token (review finding 9 only half: an old 'invalid' line stays if a second link reaches the same instance; lint forbids setState in the effect).
2 new.tsx: form shows at once; weight row shows only when the value is known (no board shows unknown state). Reading only.
3 createGroup keeps the inserted id in a module variable; retry only re-reads group_list. Reading only (needs a failing read; not forced).
4 refresh counter guard in [id].tsx and comments.tsx. Like toggled twice on sim (12 -> 11 -> 12), post and delete on sim; races themselves not forced.
5 validPost/validComment trim (tests); canSend = valid; maxLength 500 / 300; sending is a ref. SEEN on sim: e2e/post-length.yaml (500 typed, 499 sent, posted, deleted). maxLength counts the raw text, so 5 leading spaces + 499 chars cannot be typed (504 > 500); one space + 499 can.
6 joinGroup treats 23505 as joined. Reading only.
Not verified: points 2, 3, 6 and the races on a device; the preexisting e2e/groups-feed.yaml fails at "Beğen · 0" on this database (fixture state, not my change: like toggling works); a yellow "Open debugger to view warnings" bar shown in the screenshot (dev warning, content unknown).
Outside my files: none.

## Architect's review (19 December 2026)

Read the whole diff. Accepted. Two known edges, left as they are: `createGroup`'s module-level
`insertedId` survives a name change or a sign-out after a failed read-back (the next create then
reads the earlier group, or fails for another account until the app restarts); this needs a
failed read right after a successful insert first. The send button no longer looks busy while a
post is on its way (the ref still stops a second post).
