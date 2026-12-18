// POST review (contracts/api.md): the weekly review of one user's week, called by cron with the
// secret for each user who is due (`{ user_id, week_start }`), or by a user for their own last
// week. Story 3 builds the notes part (FR-044, FR-045): the statistics sheet is computed in code
// (stats.ts), the review route (WeekReview) chooses and words the notes, and every note is
// checked against the sheet before it is written (reviewNotes.ts). Story 5 adds the review itself
// (FR-063): its figures are computed in code (the weight change here, the average calories and the
// adherence by rules.ts in the context's last seven days), the model words what went well, what was hard and one goal (checked by usableReview), and both
// are written to weekly_reviews, once per user and week.

import { z } from "zod";
import { type Client, structured } from "../_shared/claude.ts";
import { buildUserContext } from "../_shared/context.ts";
import {
  admin,
  checkConsent,
  checkSubscription,
  handle,
  HttpError,
  json,
  localDateOf,
} from "../_shared/guard.ts";
import { REVIEW_TASK, reviewMessage } from "../_shared/prompts/review.ts";
import { SYSTEM } from "../_shared/prompts/system.ts";
import {
  type ActiveNote,
  allowedNumbers,
  DELETED_DAYS,
  type NotePlan,
  planNotes,
  sheetForModel,
  usableReview,
  type WeekFigures,
} from "../_shared/reviewNotes.ts";
import { addDays, mondayOf } from "../_shared/rules.ts";
import { WeekReview } from "../_shared/schemas.ts";
import { loadStats, type StatsSheet } from "../_shared/stats.ts";
import { reviewStubFor } from "../_shared/stub.ts";

const Body = z.object({
  user_id: z.uuid().optional(),
  week_start: z.iso.date().optional(), // a Monday
}).nullable(); // a user may send no body: their last week

function throwIf(error: unknown) {
  if (error) throw error;
}

/** True when the week's review is written: it is then answered without a model call (one review
 * per user and week; the review has no daily cap, config.ts). */
async function reviewed(userId: string, weekStart: string): Promise<boolean> {
  const { count, error } = await admin().from("weekly_reviews").select("id", {
    count: "exact",
    head: true,
  }).eq("user_id", userId).eq("week_start", weekStart);
  throwIf(error);
  return (count ?? 0) > 0;
}

/** The first day of the user's first plan, or null before sign-up has finished. */
async function planStart(userId: string): Promise<string | null> {
  const { data, error } = await admin().from("plans").select("start_date").eq("user_id", userId)
    .order("start_date").limit(1).maybeSingle<{ start_date: string }>();
  throwIf(error);
  return data?.start_date ?? null;
}

const kg10Of = (w: { weight_kg: number }) => Math.round(Number(w.weight_kg) * 10);

/** The weight change of the week from `start` (a Monday): from the last weigh-in up to its Monday
 * to the last one up to the Monday after (board 36: 91.5 kg on 21 December, 90.9 kg on 28
 * December, −0.6 kg); null without two. */
async function weightChange(userId: string, start: string): Promise<number | null> {
  const { data, error } = await admin().from("weigh_ins").select("local_date, weight_kg")
    .eq("user_id", userId).lte("local_date", addDays(start, 7)).order("local_date")
    .overrideTypes<{ local_date: string; weight_kg: number }[], { merge: false }>();
  throwIf(error);
  const lastBy = (date: string) => data!.findLast((w) => w.local_date <= date);
  const [before, after] = [lastBy(start), lastBy(addDays(start, 7))];
  return before && after && before.local_date !== after.local_date
    ? (kg10Of(after) - kg10Of(before)) / 10
    : null;
}

/** The user's active notes, and the keys of the notes they deleted in the last 30 days. */
async function notesOf(userId: string, now = new Date()) {
  const since = new Date(now.getTime() - DELETED_DAYS * 86_400_000).toISOString();
  const { data, error } = await admin().from("dietitian_notes")
    .select("id, kind, key, created_at, deleted_at").eq("user_id", userId)
    .or(`deleted_at.is.null,deleted_at.gte.${since}`)
    .overrideTypes<(ActiveNote & { deleted_at: string | null })[], { merge: false }>();
  throwIf(error);
  const active = data!.filter((n) => n.deleted_at === null);
  const deleted = new Set(data!.flatMap((n) => n.deleted_at !== null && n.key ? [n.key] : []));
  return { active, deleted };
}

/** Writes what planNotes decided: retired notes are removed (a deleted note keeps its row, which
 * is what blocks its key for 30 days), then the changes, then the new notes. */
async function write(userId: string, plan: NotePlan) {
  const notes = () => admin().from("dietitian_notes");
  if (plan.retire.length > 0) {
    throwIf((await notes().delete().eq("user_id", userId).in("id", plan.retire)).error);
  }
  for (const { id, fields } of plan.update) {
    throwIf((await notes().update(fields).eq("user_id", userId).eq("id", id)).error);
  }
  for (const note of plan.insert) {
    const { error } = await notes().insert({ user_id: userId, ...note });
    // 23514: the user deleted this key in the last 30 days after it was read; it stays deleted.
    if (error && error.code !== "23514") throw error;
  }
}

/** The function with the model client of `clientFor` (the D29 stub, or the real one when it
 * returns undefined) and the statistics of `sheetOf` (the user's sheet of the 28 days up to a
 * date); tests pass their own. */
export function createHandler(
  { clientFor = reviewStubFor, sheetOf = loadStats }: {
    clientFor?: (req: Request) => Client | undefined;
    sheetOf?: (userId: string, to: string) => Promise<StatsSheet>;
  } = {},
) {
  return handle(
    { auth: "user_or_cron", body: Body, ai: "review" },
    async ({ req, body, userId: caller, localDate: callerDate }) => {
      let userId: string, localDate: string, weekStart: string;
      if (caller !== null && callerDate !== null) {
        // A user: their own last week, once a week (handle ran the checks of api.md).
        const thisWeek = mondayOf(callerDate);
        if (body?.user_id !== undefined && body.user_id !== caller) {
          throw new HttpError("invalid", "a user can review only their own week");
        }
        if (body?.week_start !== undefined && body.week_start !== addDays(thisWeek, -7)) {
          throw new HttpError("invalid", "a user can review only their last week");
        }
        [userId, localDate, weekStart] = [caller, callerDate, addDays(thisWeek, -7)];
      } else {
        // Cron names the user and the week; the checks before an AI call are made here.
        if (!body?.user_id || !body.week_start) {
          throw new HttpError("invalid", "cron names user_id and week_start");
        }
        if (mondayOf(body.week_start) !== body.week_start) {
          throw new HttpError("invalid", "week_start is not a Monday");
        }
        [userId, weekStart] = [body.user_id, body.week_start];
        await checkConsent(userId);
        await checkSubscription(userId);
        localDate = await localDateOf(userId);
      }

      const weekEnd = addDays(weekStart, 6);
      const [done, start] = await Promise.all([reviewed(userId, weekStart), planStart(userId)]);
      // A week reviewed already, or one that ended before the plan began: nothing to do.
      if (done || start === null || weekEnd < start) return json({ status: "ready" });

      // Both are seen from the Monday after the week, when the weekly job runs: the sheet counts
      // up to that day (board 26: 12 days from 17 to 28 December), and the context's
      // last_7_days is the week reviewed.
      const monday = addDays(weekStart, 7);
      const [sheet, { active, deleted }, context, change] = await Promise.all([
        sheetOf(userId, monday),
        notesOf(userId),
        buildUserContext(userId, `${monday}T09:00:00`),
        weightChange(userId, weekStart),
      ]);
      const days = context.last_7_days;
      const week: WeekFigures = {
        start: weekStart,
        end: weekEnd,
        weight_change_kg: change,
        avg_kcal: days.avg_kcal,
        meals_on_plan: days.on_plan,
        meals_planned: days.planned,
        logged_days: days.logged_days,
        over_budget_by_slot: days.over_budget_by_slot,
      };
      const shown = sheetForModel(sheet, deleted);
      const allowed = allowedNumbers(week, shown);
      const review = await structured({
        userId,
        localDate,
        route: "review",
        system: { shared: SYSTEM, route: REVIEW_TASK },
        messages: [reviewMessage(context, shown, week)],
        // A text the screen may not show makes the reply invalid, like a reply outside the
        // schema: ai_unavailable, and nothing is written.
        schema: WeekReview.refine((r) => usableReview(r, allowed), "review text not usable"),
      }, clientFor(req));

      // The review first: a review of this week written meanwhile (the weigh-in and cron at
      // once) is kept, with its notes.
      const { data: written, error } = await admin().from("weekly_reviews").upsert({
        user_id: userId,
        week_start: weekStart,
        weight_change_kg: week.weight_change_kg,
        avg_kcal: week.avg_kcal, // null for a week without a logged day (D50)
        meals_on_plan: week.meals_on_plan,
        meals_planned: week.meals_planned,
        went_well: review.went_well.map((t) => t.trim()),
        struggled: review.struggled.map((t) => t.trim()),
        goal: review.goal.trim(),
      }, { onConflict: "user_id,week_start", ignoreDuplicates: true }).select("id");
      throwIf(error);
      if (written!.length > 0) await write(userId, planNotes(sheet, deleted, active, review.notes));
      return json({ status: "ready" });
    },
  );
}

export const handler = createHandler();
