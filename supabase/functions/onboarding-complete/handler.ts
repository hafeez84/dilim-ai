// POST onboarding-complete (contracts/api.md): the answers of sign-up become the profile, the
// consents, the first weigh-in and the plan, written in one transaction by the SQL function
// onboarding_complete (0001_core.sql). Every number is recomputed here with rules.ts; nothing the
// phone computed is stored. A second call returns the plan of the first (D23).

import { z } from "zod";
import { config } from "../_shared/config.ts";
import { admin, handle, HttpError, json } from "../_shared/guard.ts";
import {
  addDays,
  daysBetween,
  energyNeed,
  macros,
  type Pace,
  paceOptions,
  type Profile,
} from "../_shared/rules.ts";
import { Exclusion, HealthCondition, Obstacle, Sex, Workouts } from "../_shared/schemas.ts";

const Kg = z.number().min(30).max(300); // the range of plans and weigh_ins
const Time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/);

function knownTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const Answers = {
  display_name: z.string().min(1).max(40).optional(), // D17
  sex: Sex,
  birth_date: z.iso.date(),
  height_cm: z.int().min(120).max(230),
  workouts: Workouts,
  weight_kg: Kg,
  health_conditions: z.array(HealthCondition),
  // Asked later in context (D22); the profile's defaults apply when absent.
  obstacles: z.array(Obstacle).optional(),
  exclusions: z.array(Exclusion).optional(),
  meal_times: z.object({ breakfast: Time, lunch: Time, snack: Time, dinner: Time }).optional(),
  add_burned: z.boolean().optional(), // board 150 (D89)
  // Boards 141, 142, 144, 147 (D142): kept for statistics, never read by a prompt builder.
  onboarding_answers: z.strictObject({
    source: z.enum([
      "instagram",
      "tiktok",
      "youtube",
      "google",
      "app_store",
      "friends",
      "tv",
      "other",
    ])
      .optional(),
    other_apps: z.boolean().optional(),
    expert: z.boolean().optional(),
    accomplish: z.enum(["balanced", "energy", "routine", "feel_better"]).optional(),
  }).optional(),
  // The values are what the phone showed; the rows record the server's text versions.
  consents: z.object({
    terms: z.string().min(1),
    health_data: z.string().min(1),
    marketing: z.union([z.string().min(1), z.boolean()]).optional(),
  }),
  // D87: a friend-invite link's code. Invalid/unknown/self is ignored; never blocks sign-up.
  invite_code: z.string().optional(),
  local_date: z.iso.date(),
  timezone: z.string().refine(knownTimeZone, "unknown time zone"),
  language: z.enum(["tr", "en", "de"]),
};

const Body = z.discriminatedUnion("goal", [
  z.object({ ...Answers, goal: z.literal("keep") }),
  z.object({
    ...Answers,
    goal: z.enum(["lose", "gain"]),
    target_weight_kg: Kg,
    pace: z.enum(["fast", "balanced", "slow", "keep"] satisfies Pace[]),
  }),
]);

const INVITE_CODE = /^[0-9A-Z]{8}$/;

/** D87: upper-cased, trimmed 8-char 0-9/A-Z code, or null. */
function normaliseInviteCode(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return INVITE_CODE.test(code) ? code : null;
}

export const handler = handle({ auth: "user", body: Body }, async ({ body, userId, localDate }) => {
  // The phone's date is taken so the story day can be replayed; a date after the server's (one
  // day of slack for time zones east of Istanbul) would make a minor an adult.
  if (body.local_date > addDays(localDate, 1)) {
    throw new HttpError("invalid", "local_date is after today");
  }
  const profile: Profile = {
    sex: body.sex,
    birthDate: body.birth_date,
    heightCm: body.height_cm,
    workouts: body.workouts,
    goal: body.goal,
    healthConditions: body.health_conditions,
  };
  const weightKg10 = Math.round(body.weight_kg * 10);
  const targetKg10 = body.goal === "keep" ? null : Math.round(body.target_weight_kg * 10);
  const options = paceOptions(profile, weightKg10, targetKg10, body.local_date);
  if (options.length === 0) {
    throw new HttpError("invalid", "no plan: under 18 or target weight below the minimum");
  }
  const pace = body.goal === "keep" ? "keep" : body.pace;
  const chosen = options.find((o) => o.pace === pace);
  if (!chosen) {
    throw new HttpError("invalid", `pace ${pace} not offered: ${options.map((o) => o.pace)}`);
  }
  const keeping = chosen.deficitKcal === 0;
  const targetKg = targetKg10 === null ? null : targetKg10 / 10;
  // The reference weight of macros: the target, or the current weight when keeping; heart or
  // kidney disease lowers protein (D54).
  const grams = macros(
    chosen.kcal,
    keeping || targetKg === null ? weightKg10 / 10 : targetKg,
    body.health_conditions,
  );

  const versions = config.consentTextVersions;
  const consents = [
    { kind: "terms", granted: true, text_version: versions.terms },
    { kind: "health_data", granted: true, text_version: versions.health_data },
    ...(body.consents.marketing
      ? [{ kind: "marketing", granted: true, text_version: versions.marketing }]
      : []),
  ];

  const { data: plan, error } = await admin().rpc("onboarding_complete", {
    p_user_id: userId,
    p_profile: {
      display_name: body.display_name,
      sex: body.sex,
      birth_date: body.birth_date,
      height_cm: body.height_cm,
      workouts: body.workouts,
      goal: body.goal,
      target_weight_kg: targetKg,
      health_conditions: body.health_conditions,
      obstacles: body.obstacles,
      exclusions: body.exclusions,
      meal_times: body.meal_times,
      add_burned: body.add_burned,
      onboarding_answers: body.onboarding_answers,
      language: body.language,
      timezone: body.timezone,
    },
    p_consents: consents,
    p_plan: {
      start_date: body.local_date,
      start_weight_kg: weightKg10 / 10,
      target_weight_kg: keeping ? null : targetKg,
      energy_need_kcal: energyNeed(profile, weightKg10, body.local_date),
      deficit_kcal: chosen.deficitKcal,
      target_kcal: chosen.kcal,
      protein_g: grams.protein,
      carbs_g: grams.carbs,
      fat_g: grams.fat,
      target_date: chosen.targetDate,
    },
  });
  if (error) throw error;

  // D87: link inviter after the plan is written. Never blocks sign-up: malformed/unknown/self
  // is ignored. Only sets invited_by when it is still null (never overwritten).
  let invited = false;
  const inviteCode = normaliseInviteCode(body.invite_code);
  if (inviteCode !== null) {
    const inviter = await admin().from("profiles").select("id").eq("invite_code", inviteCode)
      .maybeSingle();
    if (!inviter.error && inviter.data && inviter.data.id !== userId) {
      const linked = await admin().from("profiles").update({ invited_by: inviter.data.id }).eq(
        "id",
        userId,
      ).is("invited_by", null).select("id").maybeSingle();
      if (!linked.error && linked.data) invited = true;
    }
  }

  // Read back from the stored plan, so that a repeated call answers with the first plan.
  return json({
    plan: {
      target_kcal: plan.target_kcal,
      protein_g: plan.protein_g,
      carbs_g: plan.carbs_g,
      fat_g: plan.fat_g,
      deficit_kcal: plan.deficit_kcal,
      target_date: plan.target_date,
      days: plan.target_date === null ? null : daysBetween(plan.start_date, plan.target_date),
    },
    menu_status: "none", // D22: no menu before story 4
    invited,
  });
});
