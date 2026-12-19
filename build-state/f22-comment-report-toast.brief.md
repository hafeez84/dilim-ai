You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f22-comment-report-toast.md`.

Another builder is writing the test file `mobile/src/accessibility.test.ts` at the same time and edits nothing else.

## Your work package: one defect found by tapping through the app (story 12)

**After a comment is reported, no confirmation appears.** Steps on the simulator: open a group's feed (`mobile/app/groups/[id].tsx`), tap "Yorum · 3" (the comments sheet, `mobile/app/groups/comments.tsx`, registered in `mobile/app/_layout.tsx` with the `sheet` options: a transparent modal), tap the three dots of someone else's comment, "Yorumu şikâyet et" (the report screen `mobile/app/groups/report.tsx` opens above the sheet), choose a reason, "Şikâyeti gönder". Result: the report is saved in the database and the app is back on the comments sheet, but the toast "Şikâyetin gönderildi" never shows (watched for six seconds). Reporting a **post** from the feed does show the toast on the feed, through the same `toastOnReturn` and `useReturnToast` of `mobile/src/lib/profile.ts`.

Find the real cause before changing anything: read `toastOnReturn` and `useReturnToast` completely (what makes the waiting toast appear: a focus event, a mount, a subscription?), how `[id].tsx` and `comments.tsx` use them, where `comments.tsx` renders its `<Toast>` (inside which container, with which z-order, inside or outside the sheet's own view and the `KeyboardAvoidingView`), and what happens to a screen presented as a transparent modal when another screen is pushed above it and popped again (does it lose and regain focus? does the feed underneath take the waiting toast first?). Note that the feed under the sheet also calls `useReturnToast`: if both screens listen, say which one takes the message and why.

Fix the cause with the smallest change, so that after reporting a comment the toast shows on the comments sheet, above the sheet's content, and after reporting a post it still shows on the feed, once each.

Files you own: `mobile/app/groups/comments.tsx`, `mobile/app/groups/[id].tsx`, `mobile/src/lib/profile.ts` (only `toastOnReturn` / `useReturnToast`, and only if the cause is there: every other screen that uses them must keep working, list them in your notes), `mobile/app/_layout.tsx` (only the options of `groups/report` or `groups/comments`, and only if the cause is the presentation). No commits, install nothing, strict TypeScript without casts.

Checks (paste the real last lines into your notes): from `mobile/` with Node 24 (`source ~/.nvm/nvm.sh && nvm use`): `npx tsc --noEmit` and `npx expo lint`; from the project root: `deno test -A --quiet mobile/src/`.

Report: the cause with the lines that prove it, the change, and what you could not verify without a simulator.
