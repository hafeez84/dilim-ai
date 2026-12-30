// POST push-jobs (contracts/api.md, Scheduled jobs): called every day at 07:00 UTC by the cron job
// `push` with the secret; the body is ignored. Each job decides who gets a message today, records
// it in the chat and pushes it: the inactivity nudge of FR-047, the trial-ending reminder of
// FR-083 and the yearly renewal reminder of D160 (1). Another job removes export files past their
// days (contracts/api.md, account).

import { z } from "zod";
import { config, type ProductId } from "../_shared/config.ts";
import { admin, checkConsent, handle, HttpError, json, localDateOf } from "../_shared/guard.ts";
import { type PushSender, pushSender } from "../_shared/push.ts";
import { daysBetween } from "../_shared/rules.ts";
import {
  type Language,
  nudgeMessage,
  renewalMessage,
  trialEndingMessage,
} from "../_shared/templates.ts";

/** FR-047: a nudge after two days without a logged meal, at most one every two days, and one a
 * week after three unanswered nudges (sent since the last meal). */
const SILENT_DAYS = 2;
const EVERY_DAYS = 2;
const UNANSWERED = 3;
const WEEKLY_DAYS = 7;

/**
 * Whether a nudge is due on `today`: `since` is the date of the last logged meal (or of sign-up
 * when there is none) and `nudged` the dates of the nudges after it, which are unanswered. Due
 * when the two days after `since` passed without a meal, and the last unanswered nudge is two
 * days old, or seven once three are unanswered.
 */
export function nudgeDue(today: string, since: string, nudged: readonly string[]): boolean {
  if (daysBetween(since, today) <= SILENT_DAYS) return false;
  if (nudged.length === 0) return true;
  const last = nudged.reduce((a, b) => (a > b ? a : b));
  return daysBetween(last, today) >= (nudged.length >= UNANSWERED ? WEEKLY_DAYS : EVERY_DAYS);
}

interface Profile {
  id: string;
  display_name: string | null;
  language: Language;
  expo_push_token: string | null;
  created_at: string;
}

function throwIf(error: unknown) {
  if (error) throw error;
}

/**
 * FR-047 for every user whose missed-meal reminder is on (the reminder about meals not logged;
 * there is no switch of its own for the nudge) and whose health-data consent stands. The nudge is
 * written to the chat first, where it shows also without notifications (FR-041) and where it is
 * the record that limits the next one; then it is pushed to those with a push token.
 */
// ponytail: three queries per user, one after the other; one SQL function when the number of
// users makes the daily run slow.
async function nudge(send: PushSender, now: Date, only?: readonly string[]) {
  const db = admin();
  let query = db.from("profiles").select("id, display_name, language, expo_push_token, created_at")
    .eq("reminders->>missed_meal", "true");
  if (only) query = query.in("id", only);
  const profiles = await query.overrideTypes<Profile[], { merge: false }>();
  throwIf(profiles.error);

  const due: { id: string; token: string | null; today: string; text: string }[] = [];
  for (const profile of profiles.data!) {
    if (!(await consentGranted(profile.id))) continue; // no health data after withdrawal
    const today = await localDateOf(profile.id, now);
    const meal = await db.from("meals").select("local_date").eq("user_id", profile.id)
      .order("local_date", { ascending: false }).limit(1).maybeSingle<{ local_date: string }>();
    throwIf(meal.error);
    const since = meal.data?.local_date ?? profile.created_at.slice(0, 10);
    const sent = await db.from("chat_messages").select("local_date").eq("user_id", profile.id)
      .eq("template", "nudge").gt("local_date", since)
      .overrideTypes<{ local_date: string }[], { merge: false }>();
    throwIf(sent.error);
    if (nudgeDue(today, since, sent.data!.map((m) => m.local_date))) {
      const text = nudgeMessage(profile.language, profile.display_name);
      due.push({ id: profile.id, token: profile.expo_push_token, today, text });
    }
  }
  if (due.length === 0) return { nudged: 0, pushed: 0, cleared: 0 };

  const { error } = await db.from("chat_messages").insert(due.map((d) => ({
    user_id: d.id,
    role: "assistant",
    content: d.text,
    template: "nudge",
    local_date: d.today,
    action: "open_scan",
  })));
  throwIf(error);
  return { nudged: due.length, ...await deliver(send, due) };
}

/** True while the user's newest health-data consent is granted (guard.ts checkConsent). */
function consentGranted(userId: string): Promise<boolean> {
  return checkConsent(userId).then(() => true, (err) => {
    if (err instanceof HttpError) return false;
    throw err;
  });
}

/** Pushes each message to its user's token, if any. A token the service reports as invalid is
 * cleared, unless the phone has registered a new one meanwhile. */
async function deliver(
  send: PushSender,
  due: readonly { id: string; token: string | null; text: string }[],
) {
  const withToken = due.filter((d) => d.token);
  const results = await send(withToken.map((d) => ({ to: d.token!, body: d.text })));
  const invalid = withToken.filter((_, i) => results[i] === "invalid_token");
  for (const d of invalid) {
    const { error } = await admin().from("profiles").update({ expo_push_token: null })
      .eq("id", d.id).eq("expo_push_token", d.token!);
    throwIf(error);
  }
  return { pushed: results.filter((r) => r === "ok").length, cleared: invalid.length };
}

/** Board 20 promises the reminder two days before the trial ends. */
const TRIAL_REMINDER_DAYS = 2;

/**
 * FR-083: one reminder before the first charge, for each running trial whose renewal is on and
 * that ends (in the user's time zone) within two days, today included: the date and the amount of
 * the product (config.products). It is written to the chat once per account (no earlier
 * trial_ending message: one trial per account), so a missed run sends it the next day, and is
 * pushed to a phone with a token. Not held back after a consent withdrawal: it is about money,
 * not health data.
 */
async function trialReminders(send: PushSender, now: Date, only?: readonly string[]) {
  const db = admin();
  let query = db.from("subscriptions").select("user_id, product, expires_at")
    .eq("status", "trial").eq("cancelled", false).gt("expires_at", now.toISOString())
    .lte(
      "expires_at",
      new Date(now.getTime() + (TRIAL_REMINDER_DAYS + 1) * 86_400_000).toISOString(),
    );
  if (only) query = query.in("user_id", only);
  const trials = await query.overrideTypes<
    { user_id: string; product: string | null; expires_at: string }[],
    { merge: false }
  >();
  throwIf(trials.error);
  const ids = trials.data!.map((s) => s.user_id);
  if (ids.length === 0) return { reminded: 0, pushed: 0, cleared: 0 };
  const [profiles, sent] = await Promise.all([
    db.from("profiles").select("id, language, expo_push_token").in("id", ids)
      .overrideTypes<{ id: string; language: Language; expo_push_token: string | null }[]>(),
    db.from("chat_messages").select("user_id").in("user_id", ids).eq("template", "trial_ending"),
  ]);
  throwIf(profiles.error ?? sent.error);
  const reminded = new Set(sent.data!.map((m) => m.user_id));

  const due: { id: string; token: string | null; today: string; text: string }[] = [];
  for (const trial of trials.data!) {
    const profile = profiles.data!.find((p) => p.id === trial.user_id);
    if (!profile || reminded.has(trial.user_id)) continue;
    const product = config.products[trial.product as ProductId];
    if (!product) {
      console.error(`trial of an unknown product ${trial.product}: no reminder`);
      continue;
    }
    const today = await localDateOf(trial.user_id, now);
    const endsOn = await localDateOf(trial.user_id, new Date(trial.expires_at));
    if (daysBetween(today, endsOn) > TRIAL_REMINDER_DAYS) continue;
    const text = trialEndingMessage(profile.language, {
      endsOn,
      amount: product.amount,
      currency: config.currency,
    });
    due.push({ id: trial.user_id, token: profile.expo_push_token, today, text });
  }
  if (due.length === 0) return { reminded: 0, pushed: 0, cleared: 0 };
  const { error } = await db.from("chat_messages").insert(due.map((d) => ({
    user_id: d.id,
    role: "assistant",
    content: d.text,
    template: "trial_ending",
    local_date: d.today,
  })));
  throwIf(error);
  return { reminded: due.length, ...await deliver(send, due) };
}

/**
 * Whether a renewal reminder is due on `today` for a renewal on `renewsOn` (D160 (1)): one when
 * 30 days or fewer are left, another when 7 or fewer are left, each once (`sent`: the local dates
 * of the renewal reminders already written; those of an earlier year are too old to count). A
 * missed run sends it the next day; on the renewal day itself it is still sent, after it never.
 */
export function renewalDue(today: string, renewsOn: string, sent: readonly string[]): boolean {
  const left = daysBetween(today, renewsOn);
  const stage = [...config.renewalReminderDays].sort((a, b) => a - b).find((d) => left <= d);
  if (left < 0 || stage === undefined) return false;
  return !sent.some((d) => daysBetween(d, renewsOn) <= stage);
}

/**
 * D160 (1), legal/tr/subscription-terms.md 4: each paid yearly subscription whose renewal is on
 * is reminded 30 and 7 days before it renews (expires_at, the user's local date), with the date,
 * the amount and the refund of a renewal not confirmed. Written to the chat and pushed as the
 * trial reminder is, and like it not held back after a consent withdrawal (it is about money).
 * E-mail follows once a sender exists.
 */
async function renewalReminders(send: PushSender, now: Date, only?: readonly string[]) {
  const db = admin();
  const first = Math.max(...config.renewalReminderDays);
  let query = db.from("subscriptions").select("user_id, product, expires_at")
    .eq("status", "active").eq("cancelled", false).eq("product", "dilim_ai_yearly")
    .gt("expires_at", now.toISOString())
    .lte("expires_at", new Date(now.getTime() + (first + 1) * 86_400_000).toISOString());
  if (only) query = query.in("user_id", only);
  const subs = await query.overrideTypes<
    { user_id: string; product: ProductId; expires_at: string }[],
    { merge: false }
  >();
  throwIf(subs.error);
  const ids = subs.data!.map((s) => s.user_id);
  if (ids.length === 0) return { reminded: 0, pushed: 0, cleared: 0 };
  const [profiles, sent] = await Promise.all([
    db.from("profiles").select("id, language, expo_push_token").in("id", ids)
      .overrideTypes<{ id: string; language: Language; expo_push_token: string | null }[]>(),
    db.from("chat_messages").select("user_id, local_date").in("user_id", ids)
      .eq("template", "renewal")
      .overrideTypes<{ user_id: string; local_date: string }[], { merge: false }>(),
  ]);
  throwIf(profiles.error ?? sent.error);

  const due: { id: string; token: string | null; today: string; text: string }[] = [];
  for (const sub of subs.data!) {
    const profile = profiles.data!.find((p) => p.id === sub.user_id);
    if (!profile) continue;
    const today = await localDateOf(sub.user_id, now);
    const renewsOn = await localDateOf(sub.user_id, new Date(sub.expires_at));
    const dates = sent.data!.filter((m) => m.user_id === sub.user_id).map((m) => m.local_date);
    if (!renewalDue(today, renewsOn, dates)) continue;
    const text = renewalMessage(profile.language, {
      renewsOn,
      amount: config.products[sub.product].amount,
      currency: config.currency,
      refundDays: config.renewalRefundDays,
    });
    due.push({ id: sub.user_id, token: profile.expo_push_token, today, text });
  }
  if (due.length === 0) return { reminded: 0, pushed: 0, cleared: 0 };
  const { error } = await db.from("chat_messages").insert(due.map((d) => ({
    user_id: d.id,
    role: "assistant",
    content: d.text,
    template: "renewal",
    local_date: d.today,
  })));
  throwIf(error);
  return { reminded: due.length, ...await deliver(send, due) };
}

/** Removes export files older than config.exportDays (their links have expired); with `only`,
 * those in the folders of these users. */
async function removeOldExports(now: Date, only?: readonly string[]) {
  const before = new Date(now.getTime() - config.exportDays * 86_400_000).toISOString();
  const { data, error } = await admin().rpc("expired_exports", { p_before: before });
  throwIf(error);
  const names = (data as string[]).filter((name) =>
    !only || only.some((id) => name.startsWith(`${id}/`))
  );
  if (names.length) throwIf((await admin().storage.from("exports").remove(names)).error);
  return names.length;
}

/** The function with a push sender, a clock and, for tests only, the users it may touch (the
 * local database is shared with other tests and the simulators). */
export function createHandler(
  { send = pushSender(), now = () => new Date(), only }: {
    send?: PushSender;
    now?: () => Date;
    only?: readonly string[];
  } = {},
) {
  return handle({ auth: "cron", body: z.unknown() }, async () => {
    const at = now();
    const nudges = await nudge(send, at, only);
    const trial_reminders = await trialReminders(send, at, only);
    const renewal_reminders = await renewalReminders(send, at, only);
    const exports_removed = await removeOldExports(at, only);
    return json({ nudges, trial_reminders, renewal_reminders, exports_removed });
  });
}

export const handler = createHandler();
