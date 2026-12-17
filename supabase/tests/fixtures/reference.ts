// The reference user of spec.md ("Reference profile"): Deniz, male, born 14 March 1996, 178 cm,
// 92.0 kg to 80.0 kg, 0-2 workouts, the balanced plan started on 17 December 2026, the six
// weigh-ins of board 38 up to the story day (90.9 kg on 28 December 2026), terms and health-data
// consent, a running trial (D31) and, unless asked not to, the story day before dinner: the three
// meals of board 21. On request (`history`, D39) also the ten logged days before it, 18 to 27
// December, with four dinners over budget: the story day is then the 11th day in a row. Written
// into the local stack with the service role; every plan number and meal budget comes from
// rules.ts.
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
  fitPlate,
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

type Item = ReturnType<typeof item>;
interface Meal {
  slot: MealSlot;
  time: string; // local, Europe/Istanbul
  title: string;
  items: readonly Item[];
}

const fromStory = (m: (typeof STORY_DAY.meals)[number]): Meal => ({
  slot: m.slot,
  time: m.eaten_at.slice(11, 16),
  title: m.title,
  items: m.items,
});
const [MENEMEN, MERCIMEK, YOGURT] = [
  fromStory(STORY_DAY.meals[0]),
  fromStory(STORY_DAY.meals[1]),
  fromStory(STORY_DAY.meals[2]),
];
const meal = (slot: MealSlot, time: string, title: string, ...items: Item[]): Meal => ({
  slot,
  time,
  title,
  items,
});
const day = (date: string, ...meals: Meal[]) => ({ date, meals });
const AYRAN = item("Ayran", "1 bardak, 200 ml", 200, "dairy", 75, 4, 6, 3, 0, 6, 290);
const SALATA = item("Çoban salata", "1 kase", 150, "vegetable", 90, 1.5, 8, 6, 2, 5, 200);
const EKMEK = item("Tam buğday ekmeği", "1 dilim", 30, "bread", 70, 3, 13, 1, 2, 1.5, 120);
const PILAV = item("Pirinç pilavı", "1 porsiyon", 150, "grain", 250, 4.5, 45, 5.5, 0.5, 0, 300);
const LAVAS = item("Lavaş", "1 adet", 60, "bread", 170, 6, 35, 1, 1, 1, 330);

/** The meals of the days before the story day, in the same style: the model's estimates for a
 * 2,050 kcal plan. The last four are dinners that do not fit a dinner budget. */
const H = {
  yumurta: meal(
    "breakfast",
    "08:15",
    "Haşlanmış yumurta, peynir, ekmek",
    item("Haşlanmış yumurta", "2 adet", 100, "protein", 145, 12.5, 1, 10, 0, 1, 140),
    STORY_DAY.meals[0].items[1], // beyaz peynir
    item("Zeytin", "5 adet", 20, "fat", 30, 0.2, 1, 3, 0.7, 0, 300),
    item("Tam buğday ekmeği", "2 dilim", 60, "bread", 140, 6, 26, 2, 4, 3, 240),
    STORY_DAY.meals[0].items[3], // domates, salatalık
  ),
  yulaf: meal(
    "breakfast",
    "08:40",
    "Yulaf, yoğurt, muz",
    item("Yulaf ezmesi", "5 yemek kaşığı", 50, "grain", 190, 6.5, 33, 3.5, 5, 0.5, 2),
    STORY_DAY.meals[2].items[0], // yoğurt
    item("Muz", "1 adet", 120, "fruit", 105, 1.3, 27, 0.4, 3, 14, 1),
    STORY_DAY.meals[2].items[1], // ceviz
  ),
  fasulye: meal(
    "lunch",
    "13:05",
    "Kuru fasulye, pilav, cacık",
    item("Kuru fasulye", "1 kase", 250, "mixed", 260, 15, 36, 6.5, 12, 3, 600),
    PILAV,
    item("Cacık", "1 kase", 150, "dairy", 75, 4.5, 6, 3.5, 0.5, 5, 250),
  ),
  durum: meal(
    "lunch",
    "12:50",
    "Tavuk dürüm, ayran",
    item("Tavuk dürüm", "1 adet", 250, "grain", 480, 30, 48, 17, 3, 3, 1100),
    AYRAN,
  ),
  elma: meal(
    "snack",
    "16:20",
    "Elma, badem",
    item("Elma", "1 adet", 150, "fruit", 80, 0.4, 21, 0.3, 3.6, 16, 2),
    item("Badem", "10 adet", 12, "fat", 70, 2.5, 2.5, 6, 1.5, 0.5, 0),
  ),
  sote: meal(
    "dinner",
    "19:35",
    "Tavuk sote, bulgur pilavı, salata",
    item("Tavuk sote", "1 porsiyon", 200, "protein", 290, 34, 8, 14, 1.5, 4, 520),
    item("Bulgur pilavı", "1 porsiyon", 150, "grain", 210, 3, 50, 1, 5.5, 2, 110),
    SALATA,
  ),
  kofte: meal(
    "dinner",
    "19:45",
    "Izgara köfte, piyaz",
    item("Izgara köfte", "4 adet", 120, "protein", 320, 26, 5, 22, 0.5, 1, 520),
    item("Piyaz", "1 kase", 150, "mixed", 200, 9, 26, 7, 7, 3, 400),
    EKMEK,
  ),
  karniyarik: meal(
    "dinner",
    "19:30",
    "Karnıyarık, pilav, yoğurt",
    item("Karnıyarık", "1 adet", 250, "mixed", 320, 14, 18, 21, 6, 9, 600),
    item("Pirinç pilavı", "yarım porsiyon", 100, "grain", 165, 3, 30, 3.5, 0.3, 0, 200),
    item("Yoğurt", "1 küçük kase", 100, "dairy", 85, 4, 9, 3, 0, 8, 35),
  ),
  sis: meal(
    "dinner",
    "19:40",
    "Tavuk şiş, mercimek çorbası",
    STORY_DAY.meals[1].items[0], // mercimek çorbası
    item("Tavuk şiş", "1 porsiyon", 150, "protein", 270, 36, 3, 12, 0, 1, 500),
    SALATA,
    EKMEK,
  ),
  but: meal(
    "dinner",
    "20:00",
    "Fırında tavuk but, patates, salata",
    item("Fırında tavuk but", "2 adet", 220, "protein", 420, 40, 0, 28, 0, 0, 400),
    item("Fırın patates", "1 porsiyon", 150, "vegetable", 170, 3, 30, 5, 3, 1, 250),
    SALATA,
  ),
  kebap: meal(
    "dinner",
    "20:10",
    "Adana kebap, bulgur, lavaş",
    item("Adana kebap", "1 şiş, yaklaşık 150 g", 150, "protein", 380, 30, 2, 28, 0, 0, 620),
    item("Bulgur pilavı", "150 g", 150, "grain", 190, 6, 42, 2, 6, 1, 420),
    LAVAS,
    AYRAN,
    item(
      "Közlenmiş domates, biber",
      "1 domates, 1 biber",
      140,
      "vegetable",
      35,
      1,
      7,
      0.4,
      2,
      4,
      120,
    ),
  ),
  pide: meal(
    "dinner",
    "19:50",
    "Kıymalı pide, ayran",
    item("Kıymalı pide", "1 adet", 300, "grain", 720, 32, 90, 25, 4, 4, 1300),
    AYRAN,
  ),
  manti: meal(
    "dinner",
    "19:40",
    "Mantı, ayran",
    item("Mantı", "1 porsiyon, yoğurtlu", 300, "grain", 690, 30, 80, 27, 3, 6, 900),
    AYRAN,
  ),
  doner: meal(
    "dinner",
    "20:15",
    "Et döner, pilav, lavaş",
    item("Et döner", "1 porsiyon", 150, "protein", 430, 30, 4, 33, 0, 1, 900),
    PILAV,
    LAVAS,
    AYRAN,
  ),
};

/** The ten days before the story day (D39): every day logged, so that the story day is the 11th
 * day in a row; the weekends without the afternoon snack; four of the ten dinners over budget
 * (19, 22, 24 and 26 December, three of them in the seven days before the story day). */
export const HISTORY: readonly { date: string; meals: readonly Meal[] }[] = [
  day("2026-12-18", H.yumurta, MERCIMEK, YOGURT, H.sote),
  day("2026-12-19", MENEMEN, H.fasulye, H.kebap),
  day("2026-12-20", H.yulaf, H.durum, H.but),
  day("2026-12-21", MENEMEN, MERCIMEK, H.elma, H.kofte),
  day("2026-12-22", H.yumurta, H.fasulye, YOGURT, H.pide),
  day("2026-12-23", H.yulaf, MERCIMEK, YOGURT, H.karniyarik),
  day("2026-12-24", MENEMEN, H.durum, H.elma, H.manti),
  day("2026-12-25", H.yumurta, H.fasulye, YOGURT, H.sis),
  day("2026-12-26", H.yulaf, MERCIMEK, H.doner),
  day("2026-12-27", MENEMEN, H.fasulye, H.sote),
];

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

/** Writes the meals of a day, each with the budget rules.ts gives it at the time. A meal within
 * its budget was eaten as advised; one over it got fitPlate's advice and was eaten whole anyway. */
async function insertDay(userId: string, date: string, meals: readonly Meal[], targetKcal: number) {
  let eaten = 0;
  for (const meal of meals) {
    const kcal = meal.items.reduce((sum, i) => sum + i.kcal, 0);
    const open = DAY_SLOTS.slice(DAY_SLOTS.indexOf(meal.slot));
    const budget = mealBudget(targetKcal, eaten, open, meal.slot);
    const fit = kcal > budget ? fitPlate(meal.items, budget) : null;
    const { data, error } = await admin.from("meals").insert({
      user_id: userId,
      local_date: date,
      eaten_at: `${date}T${meal.time}:00+03:00`,
      slot: meal.slot,
      source: "photo",
      title: meal.title,
      budget_kcal: budget,
      advised_kcal: fit ? Math.round(fit.advisedKcal) : kcal,
      verdict: fit ? "eat_part" : "eat_all",
      ate_as_advised: !fit,
    }).select("id").single();
    if (error) throw error;
    await insert(
      "meal_items",
      meal.items.map((i, n) => ({
        user_id: userId,
        meal_id: data.id,
        ...i,
        advised_fraction: fit ? fit.fractions[n] : 1,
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
  /** The ten logged days before the story day, `HISTORY` (default false; D39). */
  history?: boolean;
}

/** Creates the reference user under `email`, replacing an earlier one, and returns its id. */
export async function createReference(
  email: string = REFERENCE.email,
  { storyDay = true, storyDayWeighIn = true, history = false }: ReferenceOptions = {},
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
  for (const day of history ? HISTORY : []) {
    await insertDay(id, day.date, day.meals, plan.target_kcal);
  }
  if (storyDay) {
    await insertDay(id, STORY_DAY.date, [MENEMEN, MERCIMEK, YOGURT], plan.target_kcal);
  }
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
