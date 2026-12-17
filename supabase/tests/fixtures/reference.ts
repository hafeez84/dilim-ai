// The reference user of spec.md ("Reference profile"): Deniz, male, born 14 March 1996, 178 cm,
// 92.0 kg to 80.0 kg, 0-2 workouts, the balanced plan started on 17 December 2026, the six
// weigh-ins of board 38 up to the story day (90.9 kg on 28 December 2026), terms and health-data
// consent, a running trial (D31) and, unless asked not to, the story day before dinner: the three
// meals of board 21. Written into the local stack with the service role; every plan number and meal
// budget comes from rules.ts.
//
//   deno run -A supabase/tests/fixtures/reference.ts     # prints an e-mail address and a code
//
// Tests import createReference and removeUser.
//
// Reads SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY, or `supabase status` when
// they are not set, and sets them in the environment so the server code under test finds them.

import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { config } from "../../functions/_shared/config.ts";
import {
  energyNeed,
  type FoodCategory,
  macros,
  mealBudget,
  type MealSlot,
  paceOptions,
  type Profile,
} from "../../functions/_shared/rules.ts";

const NEEDED = ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
if (NEEDED.some((name) => !Deno.env.get(name))) {
  const out = new Deno.Command("supabase", {
    args: ["status", "-o", "json"],
    cwd: new URL(".", import.meta.url).pathname,
    stderr: "null",
  }).outputSync();
  if (!out.success) throw new Error("local stack not running: run `supabase start`");
  const status = JSON.parse(new TextDecoder().decode(out.stdout));
  Deno.env.set("SUPABASE_URL", status.API_URL);
  Deno.env.set("SUPABASE_ANON_KEY", status.ANON_KEY);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", status.SERVICE_ROLE_KEY);
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };
const url = Deno.env.get("SUPABASE_URL")!;

/** The service-role client: bypasses row-level security. */
export const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, options);

export const REFERENCE = {
  email: "deniz@example.com",
  profile: {
    display_name: "Deniz",
    sex: "male",
    birth_date: "1996-03-14",
    height_cm: 178,
    workouts: "0-2",
    goal: "lose",
    target_weight_kg: 80.0,
    obstacles: ["portions"],
    exclusions: ["seafood"],
  },
  startDate: "2026-12-17",
  pace: "balanced",
  /** Board 38 (Kilo geçmişi); the first is the start weight. */
  weighIns: [
    { local_date: "2026-12-17", weight_kg: 92.0 },
    { local_date: "2026-12-19", weight_kg: 91.9 },
    { local_date: "2026-12-21", weight_kg: 91.5 },
    { local_date: "2026-12-24", weight_kg: 91.4 },
    { local_date: "2026-12-26", weight_kg: 91.0 },
    { local_date: "2026-12-28", weight_kg: 90.9 },
  ],
} as const;

/** An item as the plate analysis estimates it; nutrients are the full portion. */
const item = (
  name: string,
  portion_label: string | null,
  grams: number,
  category: FoodCategory,
  kcal: number,
  protein_g: number,
  carbs_g: number,
  fat_g: number,
  fiber_g: number,
  sugar_g: number,
  sodium_mg: number,
) => ({
  name,
  portion_label,
  grams,
  category,
  kcal,
  protein_g,
  carbs_g,
  fat_g,
  fiber_g,
  sugar_g,
  sodium_mg,
});

/** The story day before dinner. Titles, times and meal calories are board 21's, the breakfast
 * items board 44's, the lunch items those of the menu (board 32). The items carry the boards'
 * values as the model's estimates, without a match in the food list (D32); the boards give no
 * per-item macros, so these are chosen to add up to board 21 (protein 78, carbohydrate 150,
 * fat 41 g) and board 54 (fibre 18 g, sugar 32 g, sodium 1,450 mg). Each meal was eaten as advised
 * and its budget is `mealBudget` at the time. */
export const STORY_DAY = {
  date: "2026-12-28",
  meals: [
    {
      slot: "breakfast",
      eaten_at: "2026-12-28T08:20:00+03:00",
      title: "Menemen, peynir, ekmek",
      items: [
        item("Menemen", "1 porsiyon", 220, "protein", 280, 16, 18, 16, 2, 7, 300),
        item("Beyaz peynir", "30 g", 30, "dairy", 90, 5, 1, 7, 0, 0.5, 250),
        item("Tam buğday ekmeği", "1 dilim", 30, "bread", 70, 3, 13, 1, 2, 1.5, 120),
        item("Domates, salatalık", null, 150, "vegetable", 40, 2, 8, 0, 1.5, 5, 10),
      ],
    },
    {
      slot: "lunch",
      eaten_at: "2026-12-28T13:20:00+03:00",
      title: "Mercimek çorbası, ızgara tavuk",
      items: [
        item("Mercimek çorbası", "1 kase", 250, "mixed", 150, 8, 26, 1.5, 4, 3, 330),
        item("Izgara tavuk", "1 porsiyon", 120, "protein", 190, 33, 2, 5, 0, 0, 240),
        item("Bulgur pilavı", "1 porsiyon", 200, "grain", 280, 4, 67, 1.5, 7.5, 2.5, 150),
      ],
    },
    {
      slot: "snack",
      eaten_at: "2026-12-28T16:40:00+03:00",
      title: "Yoğurt, ceviz",
      items: [
        item("Yoğurt", "1 kase", 150, "dairy", 125, 6, 13, 4.5, 0, 12, 50),
        item("Ceviz", "2 tam", 8, "fat", 55, 1, 2, 4.5, 1, 0.5, 0),
      ],
    },
  ],
} as const;

/** The slots of the day plan in order; a meal's budget is shared over its slot and the later ones. */
const DAY_SLOTS: readonly MealSlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];

/** The reference plan as a `plans` row, computed by rules.ts. */
export function referencePlan() {
  const p = REFERENCE.profile;
  const profile: Profile = {
    sex: p.sex,
    birthDate: p.birth_date,
    heightCm: p.height_cm,
    workouts: p.workouts,
    goal: p.goal,
    healthConditions: [],
  };
  const weightKg10 = Math.round(REFERENCE.weighIns[0].weight_kg * 10);
  const targetKg10 = Math.round(p.target_weight_kg * 10);
  const start = REFERENCE.startDate;
  const option = paceOptions(profile, weightKg10, targetKg10, start)
    .find((o) => o.pace === REFERENCE.pace);
  if (!option) throw new Error(`rules.ts offers no ${REFERENCE.pace} pace for the reference user`);
  const grams = macros(option.kcal, targetKg10 / 10);
  return {
    start_date: start,
    start_weight_kg: weightKg10 / 10,
    target_weight_kg: targetKg10 / 10,
    energy_need_kcal: energyNeed(profile, weightKg10, start),
    deficit_kcal: option.deficitKcal,
    target_kcal: option.kcal,
    protein_g: grams.protein,
    carbs_g: grams.carbs,
    fat_g: grams.fat,
    target_date: option.targetDate,
  };
}

async function insert(table: string, rows: object | object[]) {
  const { error } = await admin.from(table).insert(rows);
  if (error) throw error;
}

/** Deletes the user of this e-mail address, if there is one, and with it all of their rows. */
export async function removeUser(email: string): Promise<void> {
  // The admin API has no lookup by e-mail; generateLink returns the address's user, creating an
  // unconfirmed one when there is none.
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  const { error } = await admin.auth.admin.deleteUser(link.data.user.id);
  if (error) throw error;
}

/** Writes the meals of the story day, each eaten as advised within the budget rules.ts gives it. */
async function insertStoryDay(userId: string, targetKcal: number) {
  let eaten = 0;
  for (const meal of STORY_DAY.meals) {
    const kcal = meal.items.reduce((sum, i) => sum + i.kcal, 0);
    const open = DAY_SLOTS.slice(DAY_SLOTS.indexOf(meal.slot));
    const { data, error } = await admin.from("meals").insert({
      user_id: userId,
      local_date: STORY_DAY.date,
      eaten_at: meal.eaten_at,
      slot: meal.slot,
      source: "photo",
      title: meal.title,
      budget_kcal: mealBudget(targetKcal, eaten, open, meal.slot),
      advised_kcal: kcal,
      verdict: "eat_all",
      ate_as_advised: true,
    }).select("id").single();
    if (error) throw error;
    await insert(
      "meal_items",
      meal.items.map((i) => ({
        user_id: userId,
        meal_id: data.id,
        ...i,
        advised_fraction: 1,
        eaten_fraction: 1,
        estimated: true,
      })),
    );
    eaten += kcal;
  }
}

export interface ReferenceOptions {
  /** The three meals of the story day (default true); false for a user who has eaten nothing yet. */
  storyDay?: boolean;
  /** The weigh-in of the story day, 90.9 kg (default true); the weigh-in test enters it itself. */
  storyDayWeighIn?: boolean;
}

/** Creates the reference user under `email`, replacing an earlier one, and returns its id. */
export async function createReference(
  email: string = REFERENCE.email,
  { storyDay = true, storyDayWeighIn = true }: ReferenceOptions = {},
): Promise<string> {
  await removeUser(email);
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await insert("profiles", { id, ...REFERENCE.profile });
  await insert(
    "consents",
    (["terms", "health_data"] as const).map((kind) => ({
      user_id: id,
      kind,
      granted: true,
      text_version: config.consentTextVersions[kind],
    })),
  );
  const plan = referencePlan();
  await insert("plans", { user_id: id, ...plan });
  await insert(
    "weigh_ins",
    REFERENCE.weighIns
      .filter((w) => storyDayWeighIn || w.local_date !== STORY_DAY.date)
      .map((w) => ({ user_id: id, source: "manual", ...w })),
  );
  // D31: a trial that runs by the real clock, which the subscription check reads.
  const expires = new Date(Date.now() + config.trialDays * 86_400_000);
  await insert("subscriptions", {
    user_id: id,
    status: "trial",
    expires_at: expires.toISOString(),
  });
  if (storyDay) await insertStoryDay(id, plan.target_kcal);
  return id;
}

/** A six-digit code that signs `email` in, as the sign-in e-mail carries it. */
export async function signInCode(email: string): Promise<string> {
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (link.error) throw link.error;
  return link.data.properties.email_otp;
}

/** A session token for `email`, signed in with the e-mail code as the app does. */
export async function signIn(email: string): Promise<string> {
  const client = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, options);
  const { data, error } = await client.auth.verifyOtp({
    email,
    token: await signInCode(email),
    type: "email",
  });
  if (error || !data.session) throw error ?? new Error("no session");
  return data.session.access_token;
}

if (import.meta.main) {
  await createReference();
  console.log(`e-mail: ${REFERENCE.email}`);
  console.log(`code:   ${await signInCode(REFERENCE.email)}`);
}
