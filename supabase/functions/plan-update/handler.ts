// POST plan-update (contracts/api.md; FR-090, FR-091, FR-056; data-model.md, State changes: plan
// change): every change of the plan and of the profile fields a user session may not write (D17).
// Two kinds of request:
//
//   fields    any of height_cm, workouts, sex, birth_date, goal, target_weight_kg,
//             health_conditions, exclusions, ramadan_mode, and `pace` (the pace screen)
//   override  { "override": { target_kcal, protein_g, carbs_g, fat_g } } (board 57), or
//             { "override": null } ("Diyetisyenin önerisine dön")
//
// Every number is recomputed with rules.ts from the stored profile, the latest weigh-in and the
// user's date (the server's clock); nothing the phone computed is stored. The new plan:
//
//   - a new goal or target, a pace, or a recalculation of a plan that keeps the weight while the
//     goal is to lose or gain: the paces of sign-up (paceOptions) for today; the pace sent, else
//     the plan's own pace when it is offered, else the recommended one
//   - another input of the energy need, or the health conditions: the plan's pace kept within the
//     safety limits (weighInOptions `same`), so restricted mode caps it
//   - an override: its calories become the deficit under the energy need, refused outside the
//     safety limits; its macros are the user's, refused when one is worth more than the day's
//     calories or, with heart or kidney disease, when protein is above the plan's (D54)
//   - the plan's pace is that of the latest calculated plan, so a recalculation, and override
//     null, end an override
//
// The profile and a new plan are written in one transaction by the SQL function plan_update; when
// no number of the plan changes no plan row is written. A changed daily target or protein, or
// changed exclusions or Ramadan mode, rebuilds the menu (FR-056).

import { z } from "zod";
import { env } from "../_shared/config.ts";
import { admin, checkConsent, handle, HttpError, json, localDateOf } from "../_shared/guard.ts";
import {
  daysBetween,
  energyNeed,
  type HealthCondition,
  type Macros,
  macros,
  type Pace,
  paceOptions,
  PARAMS,
  type PlanOption,
  type Profile,
  weighInOptions,
} from "../_shared/rules.ts";
import {
  Exclusion,
  Goal,
  HealthCondition as Condition,
  Sex,
  Workouts,
} from "../_shared/schemas.ts";

const Fields = z.strictObject({
  height_cm: z.int().min(120).max(230),
  workouts: Workouts,
  sex: Sex,
  birth_date: z.iso.date(),
  goal: Goal,
  target_weight_kg: z.number().min(30).max(300),
  health_conditions: z.array(Condition).max(Condition.options.length),
  exclusions: z.array(Exclusion).max(Exclusion.options.length),
  ramadan_mode: z.boolean(),
  pace: z.enum(["fast", "balanced", "slow", "keep"] satisfies Pace[]),
}).partial();

const Grams = z.int().min(0);

const Override = z.strictObject({
  override: z.strictObject({
    target_kcal: z.int().min(0),
    protein_g: Grams,
    carbs_g: Grams,
    fat_g: Grams,
  }).nullable(),
});

const Body = z.union([Override, Fields]);

interface ProfileRow {
  sex: Profile["sex"];
  birth_date: string;
  height_cm: number;
  workouts: Profile["workouts"];
  goal: Profile["goal"];
  target_weight_kg: number | null;
  health_conditions: HealthCondition[];
  exclusions: z.infer<typeof Exclusion>[];
  ramadan_mode: boolean;
}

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
  overridden: boolean;
}

const PROFILE_COLUMNS = "sex, birth_date, height_cm, workouts, goal, target_weight_kg, " +
  "health_conditions, exclusions, ramadan_mode";
const PLAN_COLUMNS = "start_date, start_weight_kg, target_weight_kg, energy_need_kcal, " +
  "deficit_kcal, target_kcal, protein_g, carbs_g, fat_g, target_date, overridden";

/** Asks `menu` to rebuild the week's meals still to come, the way cron does (the project URL and
 * the cron secret), and returns the HTTP status of its answer. */
export type Call = (body: { action: "rebuild"; user_id: string }) => Promise<number>;

const callMenu: Call = async (body) => {
  const res = await fetch(`${env("SUPABASE_URL")}/functions/v1/menu`, {
    method: "POST",
    headers: { Authorization: `Bearer ${env("CRON_SECRET")}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  await res.body?.cancel();
  return res.status;
};

/** Starts the rebuild and lets it finish after the response (the edge runtime's waitUntil;
 * elsewhere it simply runs). 400 is menu's "nothing to rebuild" (no menu this week); any other
 * failure is logged: the plan is stored either way. */
function rebuildMenu(call: Call, userId: string) {
  const task = call({ action: "rebuild", user_id: userId }).then((status) => {
    if ((status < 200 || status > 299) && status !== 400) throw new Error(`menu: HTTP ${status}`);
  }).catch((err) => console.error(err));
  (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime
    ?.waitUntil(task);
}

/** The largest daily deficit rules.ts allows this profile at this weight (its private maxDeficit:
 * the minimum intake, 1,000 kcal, 550 in restricted mode, none with pregnancy or an eating
 * disorder), read from weighInOptions, whose `same` caps a plan's deficit at it.
 * ponytail: a detour around a private function; export maxDeficit from rules.ts and call it. */
function largestDeficit(profile: Profile, weightKg10: number, date: string): number {
  const plan = {
    startDate: date,
    startWeightKg10: weightKg10,
    targetWeightKg10: 0,
    deficitKcal: PARAMS.maxDeficitKcal,
  };
  return weighInOptions(plan, profile, weightKg10, date).same.deficitKcal;
}

const kg10Of = (kg: number) => Math.round(Number(kg) * 10);
const unique = <T>(values: readonly T[]) => [...new Set(values)];
const sameSet = (a: readonly string[], b: readonly string[]) =>
  new Set(a).size === new Set(b).size && a.every((x) => b.includes(x));

/** The numbers of a plan; a new plan row is written only when one changes. */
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
    p.overridden,
  ]);

function throwIf(error: unknown) {
  if (error) throw error;
}

const invalid = (message: string) => new HttpError("invalid", message);

/** The function with `call` asking menu to rebuild and `now` the clock; tests pass their own. */
export function createHandler(
  { call = callMenu, now = () => new Date() }: { call?: Call; now?: () => Date } = {},
) {
  return handle({ auth: "user", body: Body }, async ({ body, userId }) => {
    await checkConsent(userId); // US8 scenario 7: no health data is processed after withdrawal
    const db = admin();
    const date = await localDateOf(userId, now());
    const [profileQ, activeQ, calculatedQ, weightQ] = await Promise.all([
      db.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle<ProfileRow>(),
      db.from("plans").select(PLAN_COLUMNS).eq("user_id", userId).eq("active", true)
        .maybeSingle<PlanRow>(),
      db.from("plans").select("deficit_kcal").eq("user_id", userId).eq("overridden", false)
        .order("created_at", { ascending: false }).limit(1).maybeSingle<{ deficit_kcal: number }>(),
      db.from("weigh_ins").select("weight_kg").eq("user_id", userId).lte("local_date", date)
        .order("local_date", { ascending: false }).limit(1).maybeSingle<{ weight_kg: number }>(),
    ]);
    for (const q of [profileQ, activeQ, calculatedQ, weightQ]) throwIf(q.error);
    const row = profileQ.data;
    const current = activeQ.data;
    if (!row || !current || !calculatedQ.data) throw invalid("sign-up not finished");
    const calculated = calculatedQ.data.deficit_kcal; // the pace of the latest calculated plan
    const weightKg10 = kg10Of(weightQ.data?.weight_kg ?? current.start_weight_kg);

    // The profile after this request.
    const fields: z.infer<typeof Fields> = "override" in body ? {} : body;
    const profile: Profile = {
      sex: fields.sex ?? row.sex,
      birthDate: fields.birth_date ?? row.birth_date,
      heightCm: fields.height_cm ?? row.height_cm,
      workouts: fields.workouts ?? row.workouts,
      goal: fields.goal ?? row.goal,
      healthConditions: unique(fields.health_conditions ?? row.health_conditions),
    };
    const storedTarget = row.target_weight_kg === null ? null : kg10Of(row.target_weight_kg);
    if (profile.goal === "keep" && fields.target_weight_kg !== undefined) {
      throw invalid("a target weight needs the goal lose or gain");
    }
    const targetKg10 = profile.goal === "keep"
      ? null
      : fields.target_weight_kg === undefined
      ? storedTarget
      : kg10Of(fields.target_weight_kg);
    if (profile.goal !== "keep" && targetKg10 === null) {
      throw invalid("losing or gaining needs a target weight");
    }
    const exclusions = unique(fields.exclusions ?? row.exclusions);
    const ramadan = fields.ramadan_mode ?? row.ramadan_mode;

    const newNeed = profile.sex !== row.sex || profile.birthDate !== row.birth_date ||
      profile.heightCm !== row.height_cm || profile.workouts !== row.workouts ||
      !sameSet(profile.healthConditions, row.health_conditions);
    // A pace is chosen anew for a new goal or target, when one is sent, and when the plan keeps
    // the weight while the goal is to lose or gain (a condition that allowed no deficit is gone).
    const choosePace = profile.goal !== row.goal || targetKg10 !== storedTarget ||
      fields.pace !== undefined || (newNeed && calculated === 0 && profile.goal !== "keep");

    const need = energyNeed(profile, weightKg10, date);
    // The reference weight of macros: the target, or the current weight when keeping.
    const referenceKg = (deficit: number) =>
      (deficit === 0 || targetKg10 === null ? weightKg10 : targetKg10) / 10;
    /** The plan's deficit for this profile within the safety limits, towards the target. */
    const same = (deficit: number) =>
      weighInOptions(
        {
          startDate: current.start_date,
          startWeightKg10: kg10Of(current.start_weight_kg),
          targetWeightKg10: targetKg10,
          deficitKcal: deficit,
        },
        profile,
        weightKg10,
        date,
      ).same;
    const planOf = (
      chosen: Pick<PlanOption, "deficitKcal" | "kcal" | "targetDate">,
      grams: Macros = macros(
        chosen.kcal,
        referenceKg(chosen.deficitKcal),
        profile.healthConditions,
      ),
      overridden = false,
    ): PlanRow => {
      // The same pace continues the plan line (rules.md planLine) from where it began; another
      // pace starts it today, never before the active plan's start.
      const continues = chosen.deficitKcal === current.deficit_kcal && current.start_date < date;
      return {
        start_date: continues || date < current.start_date ? current.start_date : date,
        start_weight_kg: continues ? Number(current.start_weight_kg) : weightKg10 / 10,
        target_weight_kg: chosen.targetDate === null ? null : targetKg10! / 10,
        energy_need_kcal: need,
        deficit_kcal: chosen.deficitKcal,
        target_kcal: chosen.kcal,
        protein_g: grams.protein,
        carbs_g: grams.carbs,
        fat_g: grams.fat,
        target_date: chosen.targetDate,
        overridden,
      };
    };

    let next: PlanRow | null = null;
    if ("override" in body && body.override) {
      const o = body.override;
      const deficit = need - o.target_kcal;
      if (deficit > largestDeficit(profile, weightKg10, date)) {
        throw invalid("under the minimum intake or past the largest deficit");
      }
      if (deficit < -PARAMS.gainPaceKcal.balanced) {
        throw invalid("more than 550 kcal over the need");
      }
      if (Math.max(4 * o.protein_g, 4 * o.carbs_g, 9 * o.fat_g) > o.target_kcal) {
        throw invalid("a macro is worth more than the day's calories");
      }
      if (
        profile.healthConditions.includes("heart_kidney") &&
        o.protein_g > macros(o.target_kcal, referenceKg(deficit), profile.healthConditions).protein
      ) {
        throw invalid("protein above the plan's with heart or kidney disease (D54)");
      }
      // A target date when this deficit leads to the target as the rules count it.
      const option = same(deficit);
      next = planOf(
        {
          deficitKcal: deficit,
          kcal: o.target_kcal,
          targetDate: option.deficitKcal === deficit ? option.targetDate : null,
        },
        { protein: o.protein_g, carbs: o.carbs_g, fat: o.fat_g },
        true,
      );
    } else if ("override" in body) {
      next = planOf(same(calculated));
    } else if (choosePace || newNeed) {
      const options = paceOptions(profile, weightKg10, targetKg10, date);
      if (options.length === 0) {
        throw invalid("no plan: under 18 or target weight below the minimum");
      }
      if (choosePace) {
        const chosen = fields.pace
          ? options.find((o) => o.pace === fields.pace)
          : options.find((o) => o.deficitKcal === calculated) ?? options.find((o) => o.recommended);
        if (!chosen) {
          throw invalid(`pace ${fields.pace} not offered: ${options.map((o) => o.pace)}`);
        }
        next = planOf(chosen);
      } else {
        next = planOf(same(calculated));
      }
    }

    const { data: stored, error } = await db.rpc("plan_update", {
      p_user_id: userId,
      p_profile: {
        sex: profile.sex,
        birth_date: profile.birthDate,
        height_cm: profile.heightCm,
        workouts: profile.workouts,
        goal: profile.goal,
        target_weight_kg: targetKg10 === null ? null : targetKg10 / 10,
        health_conditions: profile.healthConditions,
        exclusions,
        ramadan_mode: ramadan,
      },
      p_plan: next && numbersOf(next) !== numbersOf(current) ? next : null,
    }).single<PlanRow>();
    throwIf(error);

    if (
      stored!.target_kcal !== current.target_kcal || stored!.protein_g !== current.protein_g ||
      !sameSet(exclusions, row.exclusions) || ramadan !== row.ramadan_mode
    ) {
      rebuildMenu(call, userId);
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
        overridden: stored!.overridden,
      },
    });
  });
}

export const handler = createHandler();
