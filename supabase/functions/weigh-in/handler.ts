// POST weigh-in (contracts/api.md; FR-060 to FR-062, FR-066, FR-067): the weekly weigh-in and the
// user's choice of pace. The options are recomputed here with rules.ts weighInOptions from the
// stored plan, the profile, the weight, the date and the earlier weigh-ins; a choice that is not
// offered is `invalid`. The weight of the day (a second one that day replaces the first) and, when
// a number of the plan changes, the new plan are written in one transaction by the SQL function
// weigh_in (0005_progress.sql). A weight at or past the target switches the plan to keeping the
// weight (`target_reached`, board 93). A changed daily target rebuilds the menu; the first
// weigh-in of a week starts the review of the week before. Without health-data consent nothing is
// stored (403 `consent_required`, US8 scenario 7).

import { z } from "zod";
import { env } from "../_shared/config.ts";
import {
  admin,
  checkConsent,
  checkSubscription,
  handle,
  HttpError,
  json,
} from "../_shared/guard.ts";
import {
  addDays,
  daysBetween,
  energyNeed,
  macros,
  mondayOf,
  type Plan,
  type Profile,
  weighInOptions,
} from "../_shared/rules.ts";

const Body = z.object({
  weight_kg: z.number().min(30).max(300), // the range of weigh_ins
  local_date: z.iso.date(),
  choice: z.enum(["same", "faster", "slower"]),
});

interface PlanRow {
  start_date: string;
  start_weight_kg: number;
  target_weight_kg: number | null;
  energy_need_kcal: number;
  deficit_kcal: number;
  target_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  target_date: string | null;
}

const PLAN_COLUMNS = "start_date, start_weight_kg, target_weight_kg, energy_need_kcal, " +
  "deficit_kcal, target_kcal, protein_g, carbs_g, fat_g, target_date";

/** Starts another function the way cron does (the project URL and the cron secret) and returns
 * the HTTP status of its answer. */
export type Call = (name: "menu" | "review", body: Record<string, unknown>) => Promise<number>;

const callFunction: Call = async (name, body) => {
  const res = await fetch(`${env("SUPABASE_URL")}/functions/v1/${name}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env("CRON_SECRET")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  await res.body?.cancel();
  return res.status;
};

/** A call's answer as a failure to log; `quiet` statuses are expected answers. */
const answered = (name: string, quiet: readonly number[] = []) => (status: number) => {
  if ((status < 200 || status > 299) && !quiet.includes(status)) {
    throw new Error(`${name}: HTTP ${status}`);
  }
};

/** Lets `task` finish after the response is sent (the edge runtime's waitUntil; elsewhere it
 * simply runs). A failure is logged: the weigh-in is stored either way. */
function inBackground(task: Promise<void>) {
  const logged = task.catch((err) => console.error(err));
  (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime
    ?.waitUntil(logged);
}

/** Whether the review may call the model for this user (api.md, the checks before an AI call;
 * consent is checked before anything else, and the review has no daily cap). */
async function mayReview(userId: string): Promise<boolean> {
  try {
    await checkSubscription(userId);
    return true;
  } catch (err) {
    if (err instanceof HttpError) return false;
    throw err;
  }
}

const kg10Of = (kg: number) => Math.round(Number(kg) * 10);

/** The numbers of a plan the user eats by; a new plan row is written only when one changes. */
const numbersOf = (p: PlanRow) =>
  JSON.stringify([
    p.target_weight_kg === null ? null : Number(p.target_weight_kg),
    p.energy_need_kcal,
    p.deficit_kcal,
    p.target_kcal,
    p.protein_g,
    p.carbs_g,
    p.fat_g,
    p.target_date,
  ]);

function throwIf(error: unknown) {
  if (error) throw error;
}

/** The function with `call` starting the other functions; tests pass their own. */
export function createHandler(
  { call = callFunction, now = () => new Date() }: { call?: Call; now?: () => Date } = {},
) {
  return handle({ auth: "user", body: Body }, async ({ body, userId }) => {
    await checkConsent(userId); // US8 scenario 7: no health data is processed after withdrawal
    const db = admin();
    const date = body.local_date; // the phone's date, so the story day can be replayed
    // Not later than tomorrow by the server's clock (a phone in a zone ahead): a date in the
    // future would start reviews of weeks that have not happened (D101).
    if (date > addDays(now().toISOString().slice(0, 10), 1)) {
      throw new HttpError("invalid", "local_date is in the future");
    }
    const [profileQ, planQ, firstQ, weighInsQ] = await Promise.all([
      db.from("profiles").select("sex, birth_date, height_cm, workouts, goal, health_conditions")
        .eq("id", userId).maybeSingle<{
        sex: Profile["sex"];
        birth_date: string;
        height_cm: number;
        workouts: Profile["workouts"];
        goal: Profile["goal"];
        health_conditions: Profile["healthConditions"];
      }>(),
      db.from("plans").select(PLAN_COLUMNS).eq("user_id", userId).eq("active", true)
        .maybeSingle<PlanRow>(),
      db.from("plans").select("start_date").eq("user_id", userId).order("start_date").limit(1)
        .maybeSingle<{ start_date: string }>(),
      db.from("weigh_ins").select("local_date, weight_kg").eq("user_id", userId)
        .overrideTypes<{ local_date: string; weight_kg: number }[], { merge: false }>(),
    ]);
    for (const q of [profileQ, planQ, firstQ, weighInsQ]) throwIf(q.error);
    const row = profileQ.data;
    const active = planQ.data;
    if (!row || !active || !firstQ.data) throw new HttpError("invalid", "sign-up not finished");
    if (date < active.start_date) throw new HttpError("invalid", "date before the plan began");

    const profile: Profile = {
      sex: row.sex,
      birthDate: row.birth_date,
      heightCm: row.height_cm,
      workouts: row.workouts,
      goal: row.goal,
      healthConditions: row.health_conditions,
    };
    const plan: Plan = {
      startDate: active.start_date,
      startWeightKg10: kg10Of(active.start_weight_kg),
      targetWeightKg10: active.target_weight_kg === null ? null : kg10Of(active.target_weight_kg),
      deficitKcal: active.deficit_kcal,
    };
    const weightKg10 = kg10Of(body.weight_kg);
    const weighIns = weighInsQ.data!;
    const history = weighIns.filter((w) => w.local_date < date)
      .map((w) => ({ date: w.local_date, weightKg10: kg10Of(w.weight_kg) }));
    const chosen = weighInOptions(plan, profile, weightKg10, date, history)[body.choice];
    if (!chosen) throw new HttpError("invalid", `${body.choice} is not offered`);

    const target = plan.targetWeightKg10;
    const targetReached = target !== null && plan.deficitKcal !== 0 &&
      (plan.deficitKcal > 0 ? weightKg10 <= target : weightKg10 >= target);
    const keeping = chosen.deficitKcal === 0;
    // The reference weight of macros: the target, or the current weight when keeping.
    const grams = macros(
      chosen.kcal,
      (keeping || target === null ? weightKg10 : target) / 10,
      profile.healthConditions, // heart or kidney disease lowers protein (D54)
    );
    // The same pace continues the plan line (rules.md planLine) from where it began; another
    // pace, or a plan that began today, starts at this weigh-in.
    const continues = chosen.deficitKcal === active.deficit_kcal && active.start_date < date;
    const next: PlanRow = {
      start_date: continues ? active.start_date : date,
      start_weight_kg: continues ? Number(active.start_weight_kg) : weightKg10 / 10,
      target_weight_kg: keeping || target === null ? null : target / 10,
      energy_need_kcal: energyNeed(profile, weightKg10, date),
      deficit_kcal: chosen.deficitKcal,
      target_kcal: chosen.kcal,
      protein_g: grams.protein,
      carbs_g: grams.carbs,
      fat_g: grams.fat,
      target_date: chosen.targetDate,
    };

    const { data: stored, error } = await db.rpc("weigh_in", {
      p_user_id: userId,
      p_local_date: date,
      p_weight_kg: weightKg10 / 10,
      p_plan: numbersOf(next) === numbersOf(active) ? null : next,
    }).single<PlanRow>();
    throwIf(error);

    if (stored!.target_kcal !== active.target_kcal) {
      // 400: the user has no menu this week, so there is nothing to rebuild
      inBackground(
        call("menu", { action: "rebuild", user_id: userId }).then(answered("menu", [400])),
      );
    }
    // The first weigh-in of the week (no other day of this week has one) starts the review of
    // the week before, once the plan had begun by its end. ponytail: a second weigh-in the same
    // day while that review is still running calls the model again; the review keeps the first.
    const monday = mondayOf(date);
    const lastWeek = addDays(monday, -7);
    const firstOfWeek = !weighIns.some((w) =>
      w.local_date !== date && w.local_date >= monday && w.local_date <= addDays(monday, 6)
    );
    const reviewing = firstOfWeek && addDays(lastWeek, 6) >= firstQ.data.start_date &&
      await mayReview(userId);
    if (reviewing) {
      inBackground(
        call("review", { user_id: userId, week_start: lastWeek }).then(answered("review")),
      );
    }

    return json({
      plan: {
        target_kcal: stored!.target_kcal,
        protein_g: stored!.protein_g,
        carbs_g: stored!.carbs_g,
        fat_g: stored!.fat_g,
        deficit_kcal: stored!.deficit_kcal,
        target_date: stored!.target_date,
        days: stored!.target_date === null ? null : daysBetween(date, stored!.target_date),
      },
      review_status: reviewing ? "preparing" : "none",
      target_reached: targetReached,
    });
  });
}

export const handler = createHandler();
