// POST review (contracts/api.md): the weekly review of one user's week, called by cron with the
// secret for each user who is due (`{ user_id, week_start }`), or by a user for their own last
// week. Story 3 builds the notes part (FR-044, FR-045): the statistics sheet is computed in code
// (stats.ts), the review route (WeekReview) chooses and words the notes, and every note is
// checked against the sheet before it is written (reviewNotes.ts). Story 5 (T095) adds
// weekly_reviews from the same reply.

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
  DELETED_DAYS,
  type NotePlan,
  planNotes,
  sheetForModel,
} from "../_shared/reviewNotes.ts";
import { addDays } from "../_shared/rules.ts";
import { WeekReview } from "../_shared/schemas.ts";
import { loadStats, type StatsSheet } from "../_shared/stats.ts";
import { fakeClient, stubCase } from "../_shared/stub.ts";

const Body = z.object({
  user_id: z.uuid().optional(),
  week_start: z.iso.date().optional(), // a Monday
}).nullable(); // a user may send no body: their last week

/** The Monday of the week of `date` (the week starts on Monday, Constitution VII). */
function mondayOf(date: string): string {
  return addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));
}

function throwIf(error: unknown) {
  if (error) throw error;
}

/** True when a review call of this user succeeded since `monday`: the user's own call is then
 * answered without a second model call (the review has no daily cap; config.ts). */
async function reviewedSince(userId: string, monday: string): Promise<boolean> {
  const { count, error } = await admin().from("ai_calls").select("id", {
    count: "exact",
    head: true,
  }).eq("user_id", userId).eq("route", "review").eq("ok", true).gte("local_date", monday);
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

/** The canned reply of a stub run (decisions.md D29): board 26's dinner pattern and action. */
const STUB_REVIEW: WeekReview = {
  went_well: ["Kahvaltı ve öğle yemeğini her gün kaydettin."],
  struggled: ["Akşam yemeklerinde porsiyon büyüdü."],
  goal: "Akşam yemeğinden önce tabağını çekip önerdiğim kadarını ye.",
  notes: [
    {
      key: "dinner_over_budget",
      kind: "pattern",
      text: "Akşam yemeklerinde porsiyonu aşmaya yatkınsın.",
      effect: null,
    },
    {
      key: "dinner_over_budget",
      kind: "action",
      text: "Akşam yemeğinden 15 dakika önce hatırlatıyorum.",
      effect: null,
    },
  ],
};

/** The stub client in a stub run (AI_STUB=1 without a key), otherwise the real one. */
function reviewClient(req: Request): Client | undefined {
  return stubCase(req) === null ? undefined : fakeClient(() => STUB_REVIEW);
}

/** The function with the model client of `clientFor` and the statistics of `sheetOf` (the
 * user's sheet of the 28 days up to a date); tests pass their own. */
export function createHandler(
  { clientFor = reviewClient, sheetOf = loadStats }: {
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
        if (await reviewedSince(caller, thisWeek)) return json({ status: "ready" });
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

      // Both are seen from the Monday after the week, when the weekly job runs: the sheet counts
      // up to that day (board 26: 12 days from 17 to 28 December), and the context's
      // last_7_days is the week reviewed.
      const weekEnd = addDays(weekStart, 6);
      const monday = addDays(weekStart, 7);
      const start = await planStart(userId);
      // A week that ended before the plan began holds nothing to review.
      if (start === null || weekEnd < start) return json({ status: "ready" });
      const [sheet, { active, deleted }, context] = await Promise.all([
        sheetOf(userId, monday),
        notesOf(userId),
        buildUserContext(userId, `${monday}T09:00:00`),
      ]);
      const review = await structured({
        userId,
        localDate,
        route: "review",
        system: { shared: SYSTEM, route: REVIEW_TASK },
        messages: [
          reviewMessage(context, sheetForModel(sheet, deleted), { start: weekStart, end: weekEnd }),
        ],
        schema: WeekReview,
      }, clientFor(req));
      await write(userId, planNotes(sheet, deleted, active, review.notes));
      return json({ status: "ready" });
    },
  );
}

export const handler = createHandler();
