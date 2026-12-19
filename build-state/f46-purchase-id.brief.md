You are a builder in the Dilim AI build harness. Project root: this folder. Read `AGENTS.md` first and follow it. Keep notes in `build-state/f46-purchase-id.md` from the first minute.

## Your work package: no client can claim another user's subscription (decision D107)

The security review (`build-state/r2-security-review.md`, finding 9, first suspicion) and D104: the app configures RevenueCat with the Supabase user id as `appUserID` (`mobile/src/lib/purchases.ts`, about lines 90 to 95), and `supabase/functions/store-webhook/handler.ts` (about line 75) writes the subscription of whatever user id the event's `app_user_id` or `aliases` name. User ids are not secret: group members see each other's (posts carry `user_id`). A client that configures RevenueCat with another user's id could make its own purchase events (purchase, cancellation, expiration) land on that user's subscription row.

1. Read RevenueCat's current documentation on App User IDs, `logIn`, aliases and webhooks (the web; quote what you find, with links, in your notes): what it says about guessable ids and about trusting `app_user_id` in webhooks.
2. Make the id a store sees a secret of the user: a random `purchase_id` per user kept by the server (a column the user can read for themselves only, never shown to others; a new migration `supabase/migrations/0015_purchase_id.sql`, default for existing and new users), the app configures and logs in RevenueCat with it, and the webhook maps it back to the user (and refuses an event whose id matches no user, as it now refuses one without a UUID). Follow whatever RevenueCat's documentation recommends if it differs, and say so. The development purchases path (`DEV_PURCHASES`, D66) must keep working.
3. Tests first: the webhook test (`supabase/tests/functions/store-webhook.test.ts` or wherever its tests are) gets an event with a victim's plain user id and asserts the victim's subscription is untouched; see it fail, then pass. A database test that one user cannot read another's `purchase_id`.

### Files you own
`supabase/migrations/0015_purchase_id.sql`, `supabase/functions/store-webhook/`, its tests, `supabase/tests/`, `mobile/src/lib/purchases.ts`, `specs/001-ai-dietitian-app/data-model.md` and `contracts/api.md` (only the lines about this), your notes.

### Checks
Apply the migration with `supabase migration up`; do not reset the database and do not restart the stack. `bash scripts/check.sh` ends with "all checks passed"; the architect runs `--db` afterwards. On "iPhone 17e" (shared with other builders: do not reinstall or erase) the development purchase path still works: open the trial screen and start the trial as `e2e/README.md` or the US7 notes describe, if it can be done without disturbing the others; otherwise say so.

### Report
Notes end with: what RevenueCat's documentation says (quoted, linked), the design, the tests (failed before, pass now), the files, the check's summary lines, and what stays unverified until a real RevenueCat account exists.
