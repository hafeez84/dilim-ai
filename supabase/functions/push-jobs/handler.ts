// POST push-jobs (contracts/api.md, Scheduled jobs): called every day at 07:00 UTC by the cron job
// `push` with the secret; the body is ignored. Each job decides who gets a push today, records it
// and sends it. Job 1 is the inactivity nudge of FR-047; story 7 adds the trial-ending reminder
// (T122) as the next job in the handler.

import { z } from "zod";
import { admin, handle, json, localDateOf } from "../_shared/guard.ts";
import { type PushSender, pushSender } from "../_shared/push.ts";
import { daysBetween } from "../_shared/rules.ts";
import { type Language, nudgeMessage } from "../_shared/templates.ts";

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
 * there is no switch of its own for the nudge). The nudge is written to the chat first, where it
 * shows also without notifications (FR-041) and where it is the record that limits the next one;
 * then it is pushed to those with a push token. A token the service reports as invalid is
 * cleared, unless the phone has registered a new one meanwhile.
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

  const withToken = due.filter((d) => d.token);
  const results = await send(withToken.map((d) => ({ to: d.token!, body: d.text })));
  const invalid = withToken.filter((_, i) => results[i] === "invalid_token");
  for (const d of invalid) {
    const { error } = await db.from("profiles").update({ expo_push_token: null })
      .eq("id", d.id).eq("expo_push_token", d.token!);
    throwIf(error);
  }
  return {
    nudged: due.length,
    pushed: results.filter((r) => r === "ok").length,
    cleared: invalid.length,
  };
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
    const nudges = await nudge(send, now(), only);
    // Story 7 (T122): the trial-ending reminder goes here, as the next job.
    return json({ nudges });
  });
}

export const handler = createHandler();
