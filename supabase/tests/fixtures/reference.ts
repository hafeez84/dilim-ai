// The reference user of spec.md ("Reference profile"): Deniz, male, born 14 March 1996, 178 cm,
// 92.0 kg to 80.0 kg, 0-2 workouts, the slow plan (550 kcal, D134) started on 17 December 2026,
// the six weigh-ins of board 38 up to the story day (90.9 kg on 28 December 2026), terms and health-data
// consent, a running trial (D31) and, unless asked not to, the story day before dinner: the three
// meals of board 21, and the water, walk and steps of board 54. On request (`history`, D39) also the ten logged days before it, 18 to 27
// December, with four dinners over budget: the story day is then the 11th day in a row; with it
// (`review`) the weekly review of 21 to 27 December of board 36. On request (`menu`) the weekly
// menu of 28 December to 3 January of boards 32 and 33. On request (`subscription`) another
// subscription state than the trial, and (`guarantee`) a result guarantee period that reaches
// day 30 today, in one of its states (boards 112 to 115). On request (`weather`) the city
// İstanbul with 2° and snow in weather_cache (board 21). On request (`ramadan`) Ramadan mode on a
// day inside Ramadan 2027 (D78): the city İstanbul, test rows of ramadan_times for that week, and
// a sahur logged on RAMADAN_DATE. On request (`groups`) the group of boards 67, 68 and 82 with
// its other members, posts, comments and likes. Written into the local stack with the
// service role; every plan number and meal budget comes from rules.ts, every menu item's
// nutrition from the food list.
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
  addDays,
  adherence,
  dayPlan,
  energyNeed,
  exerciseKcal,
  fitPlate,
  type FoodCategory,
  macros,
  mealBudget,
  type MealSlot,
  paceOptions,
  PARAMS,
  type PlannedMeal,
  type Profile,
  RAMADAN_DAY,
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
  pace: "slow", // 550 kcal, 2,050 kcal a day (D134)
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

/** The story day's water, walk and steps of board 54 ("5 / 8 bardak · 1.250 ml", "6.240 adım ·
 * 35 dk yürüyüş") and board 53 (1,250 of 2,000 ml): five glasses, a moderate 35-minute walk whose
 * calories rules.ts gives at the day's 90.9 kg, and the phone's step count of the day. */
export const STORY_ACTIVITY = {
  waterMl: [250, 250, 250, 250, 250],
  walk: {
    kind: "walk",
    minutes: 35,
    intensity: "moderate",
    kcal: exerciseKcal("walk", "moderate", 35, 909),
  },
  steps: 6240,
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

const SOUP = STORY_DAY.meals[1].items[0]; // mercimek çorbası
const TURSU = item("Karışık turşu", "1 küçük kase", 100, "vegetable", 30, 1, 5, 0.3, 2, 2, 1200);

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
    AYRAN,
  ),
  karniyarik: meal(
    "dinner",
    "19:30",
    "Karnıyarık, pilav, yoğurt",
    item("Karnıyarık", "1 adet", 250, "mixed", 320, 14, 18, 21, 6, 9, 600),
    item("Pirinç pilavı", "yarım porsiyon", 100, "grain", 165, 3, 30, 3.5, 0.3, 0, 200),
    item("Yoğurt", "1 küçük kase", 100, "dairy", 85, 4, 9, 3, 0, 8, 35),
    EKMEK,
  ),
  sis: meal(
    "dinner",
    "19:40",
    "Tavuk şiş, mercimek çorbası",
    SOUP,
    item("Tavuk şiş", "1 porsiyon", 150, "protein", 270, 36, 3, 12, 0, 1, 500),
    SALATA,
    EKMEK,
    AYRAN,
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
    SOUP,
    item("Kıymalı pide", "1 adet", 300, "grain", 720, 32, 90, 25, 4, 4, 1300),
    SALATA,
    AYRAN,
  ),
  manti: meal(
    "dinner",
    "19:40",
    "Mantı, ayran",
    SOUP,
    item("Mantı", "1 porsiyon, yoğurtlu", 300, "grain", 690, 30, 80, 27, 3, 6, 900),
    SALATA,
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
    SALATA,
    TURSU,
  ),
};
/** Sunday's dinner, 27 December: H.sote with ayran and bread (H.sote alone stays 18 December's,
 * whose budget is smaller). */
const SOTE_AYRAN = meal(
  "dinner",
  H.sote.time,
  "Tavuk sote, pilav, salata, ayran",
  ...H.sote.items,
  AYRAN,
  EKMEK,
);

/** The ten days before the story day (D39): every day logged, so that the story day is the 11th
 * day in a row; the weekends without the afternoon snack; four of the ten dinners over budget
 * (19, 22, 24 and 26 December, three of them in the seven days before the story day). The week
 * of 21 to 27 December is board 36's: 2,010 kcal a day on average and 23 of its 28 planned meals
 * on plan (the two weekend snacks are missing, the three dinners over budget are off plan). */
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
  day("2026-12-27", MENEMEN, H.fasulye, SOTE_AYRAN),
];

/** The slots of the day plan in order; a meal's budget is shared over its slot and the later ones. */
const DAY_SLOTS: readonly MealSlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];

/** A day's meals, each with the budget rules.ts gives it at the time and, when it does not fit,
 * fitPlate's advice. */
function planDay(meals: readonly Meal[], targetKcal: number, ramadan = false) {
  let eaten = 0;
  const slots = ramadan ? RAMADAN_DAY : DAY_SLOTS;
  return meals.map((meal) => {
    const kcal = meal.items.reduce((sum, i) => sum + i.kcal, 0);
    const open = slots.slice(slots.indexOf(meal.slot));
    const budget = mealBudget(targetKcal, eaten, open, meal.slot, ramadan);
    const fit = kcal > budget ? fitPlate(meal.items, budget) : null;
    eaten += kcal;
    return { meal, kcal, budget, fit, advisedKcal: fit ? Math.round(fit.advisedKcal) : kcal };
  });
}

/** The week board 36 reviews: Monday 21 to Sunday 27 December. */
export const REVIEW_WEEK = "2026-12-21";

/** Board 36, the weekly review of REVIEW_WEEK as a `weekly_reviews` row. The numbers come from
 * HISTORY: adherence from rules.ts over the 28 planned meals, the average of the seven days'
 * calories, and the weight change from the weigh-in of the week's Monday to the next Monday's
 * (91.5 to 90.9 kg; spec US5: "0.6 kg less than last week"). The texts are the board's. */
export function referenceReview(targetKcal: number) {
  const days = HISTORY.filter((d) => d.date >= REVIEW_WEEK && d.date <= addDays(REVIEW_WEEK, 6));
  const slots = dayPlan(targetKcal, false);
  const planned = days.flatMap((d) => {
    const meals = planDay(d.meals, targetKcal);
    return PARAMS.plannedMeals.normal.map((slot): PlannedMeal => {
      const m = meals.find((p) => p.meal.slot === slot);
      return m
        ? { eatenKcal: m.kcal, advisedKcal: m.advisedKcal, budgetKcal: m.budget }
        : { eatenKcal: null, advisedKcal: null, budgetKcal: slots[slot] ?? 0 };
    });
  });
  const { onPlan, planned: count } = adherence(planned);
  const eaten = days.flatMap((d) => planDay(d.meals, targetKcal)).reduce((s, m) => s + m.kcal, 0);
  const weight = (date: string) => REFERENCE.weighIns.find((w) => w.local_date === date)!.weight_kg;
  return {
    week_start: REVIEW_WEEK,
    weight_change_kg: Math.round((weight(addDays(REVIEW_WEEK, 7)) - weight(REVIEW_WEEK)) * 10) / 10,
    avg_kcal: Math.round(eaten / days.length),
    meals_on_plan: onPlan,
    meals_planned: count,
    went_well: ["Kahvaltıyı hiç atlamadın.", "28 öğünün 23'ünde önerilen kadar yedin."],
    struggled: ["Akşam yemeklerinde 3 kez bütçeyi aştın."],
    goal: "Akşam tabağını çekmeden yemeğe başlama.",
  };
}

/** An item of a menu meal: a food of the list by slug, its weight and the portion as shown. */
type MenuItem = readonly [slug: string, grams: number, portionLabel: string];
interface MenuMeal {
  slot: MealSlot;
  title: string;
  note: string;
  items: readonly MenuItem[];
}
const mm = (slot: MealSlot, title: string, note: string, ...items: MenuItem[]): MenuMeal => ({
  slot,
  title,
  note,
  items,
});

/** The Monday the menu's week starts on: the story day. */
export const MENU_WEEK = "2026-12-28";

/** The weekly menu of 28 December to 3 January, one list of meals per day from Monday. Monday is
 * boards 32 and 33: the titles of board 32 and the dinner of board 33 with its note; the other
 * days are not drawn and are filled from the food list, with winter fruit. Every item is a food
 * of the list, so its nutrition is the list's for its weight (contracts/agent.md, WeekMenu): the
 * meals therefore differ from the boards by a few kcal (dinner 647, not 650), and the portions
 * of Monday's lunch and snack are larger in protein than the story day's meals, so that every day
 * reaches 90% of the protein target (126 g of 140) within 5% of 2,050 kcal. No seafood (Deniz's
 * exclusion), no main dish more than twice. */
export const MENU: readonly (readonly MenuMeal[])[] = [
  [
    mm(
      "breakfast",
      "Menemen, beyaz peynir, ekmek",
      "Menemeni tereyağı yerine bir tatlı kaşığı zeytinyağıyla pişir.",
      ["menemen", 220, "1 porsiyon"],
      ["beyaz_peynir", 30, "1 dilim (30 g)"],
      ["tam_bugday_ekmegi", 28, "1 dilim"],
      ["domates_salatalik", 150, "1 küçük tabak"],
    ),
    mm(
      "lunch",
      "Mercimek çorbası, ızgara tavuk, bulgur",
      "Tavuğu yoğurt ve baharatla marine edip ızgarada pişir; bulguru yarım porsiyonda tut.",
      ["mercimek_corbasi", 250, "1 kase"],
      ["izgara_tavuk", 195, "1,5 porsiyon (195 g)"],
      ["bulgur_pilavi", 75, "yarım porsiyon"],
    ),
    mm(
      "snack",
      "Yoğurt, ceviz",
      "Cevizi yoğurdun üstüne kırarak ekle.",
      ["yarim_yagli_yogurt", 200, "1 kase"],
      ["ceviz", 10, "2 tam"],
    ),
    mm(
      "dinner",
      "Izgara köfte, taze fasulye, cacık",
      "Köfteyi yağsız tavada ya da ızgarada pişir. Fasulyeye bir yemek kaşığından fazla zeytinyağı koyma.",
      ["izgara_kofte", 120, "4 adet (120 g)"],
      ["zeytinyagli_taze_fasulye", 200, "200 g"],
      ["cacik", 200, "1 kase"],
      ["tam_bugday_ekmegi", 23.5, "1 ince dilim"],
    ),
    mm(
      "evening_snack",
      "Kefir, mandalina",
      "Kefiri soğuk iç; mandalina tatlı isteğini bastırır.",
      ["kefir", 200, "1 su bardağı"],
      ["mandalina", 75, "1 adet"],
    ),
  ],
  [
    mm(
      "breakfast",
      "Peynirli omlet, ekmek, zeytin",
      "Omleti yapışmaz tavada az yağla pişir.",
      ["peynirli_omlet", 140, "2 yumurtalı"],
      ["tam_bugday_ekmegi", 56, "2 dilim"],
      ["domates_salatalik", 150, "1 küçük tabak"],
      ["yesil_zeytin", 20, "5 adet"],
    ),
    mm(
      "lunch",
      "Tavuk sote, bulgur pilavı, cacık",
      "Tavuk soteyi bol sebzeyle, bir yemek kaşığı yağla yap.",
      ["tavuk_sote", 250, "1 porsiyon"],
      ["bulgur_pilavi", 150, "1 porsiyon"],
      ["cacik", 200, "1 kase"],
      ["yesil_salata", 120, "1 porsiyon"],
    ),
    mm(
      "snack",
      "Kefir, mandalina",
      "Mandalina tam mevsiminde; iki tane yeterli.",
      ["kefir", 200, "1 su bardağı"],
      ["mandalina", 150, "2 adet"],
    ),
    mm(
      "dinner",
      "Izgara hindi, fırında karnabahar",
      "Hindiyi baharatla marine et; karnabaharı fırında kızarana kadar pişir.",
      ["izgara_hindi", 195, "1,5 porsiyon (195 g)"],
      ["firinda_karnabahar", 230, "1 porsiyon"],
      ["bulgur_pilavi", 75, "yarım porsiyon"],
    ),
    mm(
      "evening_snack",
      "Süt, kuru kayısı",
      "Sütü ılık iç, kayısıyla birlikte.",
      ["yarim_yagli_sut", 200, "1 su bardağı"],
      ["kuru_kayisi", 15, "2 adet"],
    ),
  ],
  [
    mm(
      "breakfast",
      "Haşlanmış yumurta, kaşar, ekmek",
      "Yumurtaları 8 dakika haşla; ekmeği iki dilimde tut.",
      ["haslanmis_yumurta", 100, "2 adet"],
      ["kasar_peyniri", 25, "1 dilim"],
      ["tam_bugday_ekmegi", 56, "2 dilim"],
      ["domates_salatalik", 150, "1 küçük tabak"],
      ["ceviz", 10, "2 tam"],
    ),
    mm(
      "lunch",
      "Tavuklu salata, mercimek çorbası",
      "Salatayı zeytinyağı ve limonla, çorbayı tereyağsız yap.",
      ["tavuklu_salata", 280, "1 porsiyon"],
      ["mercimek_corbasi", 250, "1 kase"],
      ["tam_bugday_ekmegi", 56, "2 dilim"],
      ["ayran", 200, "1 bardak"],
    ),
    mm(
      "snack",
      "Yoğurt, elma",
      "Elmayı kabuğuyla küp küp doğra, yoğurda kat.",
      ["yarim_yagli_yogurt", 200, "1 kase"],
      ["elma", 90, "yarım"],
    ),
    mm(
      "dinner",
      "Tavuk şiş, sebzeli pilav, çoban salata",
      "Şişleri ızgarada çevirerek pişir; pilavı bir porsiyonda bırak.",
      ["tavuk_sis", 150, "1 porsiyon"],
      ["sebzeli_pilav", 180, "1 porsiyon"],
      ["coban_salata", 200, "1 porsiyon"],
    ),
    mm(
      "evening_snack",
      "Meyveli yoğurt",
      "Hazır alıyorsan şeker eklenmemiş olanı seç.",
      ["meyveli_yogurt", 200, "1 küçük kase"],
    ),
  ],
  [
    mm(
      "breakfast",
      "Sahanda yumurta, peynir, ekmek",
      "Yumurtaları az yağda pişir, zeytini beş taneyle sınırla.",
      ["sahanda_yumurta", 110, "2 yumurta"],
      ["beyaz_peynir", 30, "1 dilim (30 g)"],
      ["tam_bugday_ekmegi", 56, "2 dilim"],
      ["domates_salatalik", 150, "1 küçük tabak"],
      ["yesil_zeytin", 20, "5 adet"],
    ),
    mm(
      "lunch",
      "Yeşil mercimek, yoğurt, çoban salata",
      "Mercimeği soğanla pişir, yağı bir yemek kaşığında tut.",
      ["yesil_mercimek_yemegi", 250, "1 kase"],
      ["yarim_yagli_yogurt", 200, "1 kase"],
      ["coban_salata", 200, "1 porsiyon"],
      ["tam_bugday_ekmegi", 28, "1 dilim"],
    ),
    mm(
      "snack",
      "Süzme yoğurt, ceviz",
      "Süzme yoğurdun yanına bir ceviz yeterli.",
      ["suzme_yogurt", 150, "4 yemek kaşığı"],
      ["ceviz", 5, "1 tam"],
    ),
    mm(
      "dinner",
      "Kuzu tandır, iç pilav, yeşil salata",
      "Yılbaşı akşamı: tandırın yağlı kısımlarını ayır, pilavı yarım porsiyon al.",
      ["kuzu_tandir", 200, "1 büyük porsiyon (200 g)"],
      ["ic_pilav", 80, "yarım porsiyon"],
      ["yesil_salata", 120, "1 porsiyon"],
    ),
    mm(
      "evening_snack",
      "Kefir, portakal",
      "Kefiri portakalın yarısıyla iç.",
      ["kefir", 150, "1 küçük bardak"],
      ["portakal", 90, "yarım"],
    ),
  ],
  [
    mm(
      "breakfast",
      "Sütlü yulaf, muz, ceviz",
      "Yulafı sütle pişir, muzu dilimleyip üstüne ekle.",
      ["yulaf_ezmesi_sutlu", 250, "1 kase"],
      ["muz", 120, "1 orta boy"],
      ["ceviz", 10, "2 tam"],
    ),
    mm(
      "lunch",
      "Izgara tavuk, sebzeli pilav, ayran",
      "Tavuğu ızgarada pişir, salatayı bol yeşillikle yap.",
      ["izgara_tavuk", 195, "1,5 porsiyon (195 g)"],
      ["sebzeli_pilav", 90, "yarım porsiyon"],
      ["yesil_salata", 120, "1 porsiyon"],
      ["ayran", 200, "1 bardak"],
    ),
    mm(
      "snack",
      "Kefir, kuru kayısı",
      "Kuru kayısıyı dört taneyle sınırla.",
      ["kefir", 200, "1 su bardağı"],
      ["kuru_kayisi", 30, "4 adet"],
    ),
    mm(
      "dinner",
      "Et sote, bulgur pilavı, yoğurt",
      "Eti az yağla sotele; yoğurdu yanında ayrı ye.",
      ["et_sote", 250, "1 porsiyon"],
      ["bulgur_pilavi", 150, "1 porsiyon"],
      ["yarim_yagli_yogurt", 200, "1 kase"],
    ),
    mm(
      "evening_snack",
      "Mandalina, badem",
      "Bademi tuzsuz seç.",
      ["mandalina", 150, "2 adet"],
      ["badem", 7, "5 adet"],
    ),
  ],
  [
    mm(
      "breakfast",
      "Sucuklu yumurta, peynir, ekmek",
      "Sucuğu yağsız tavada pişir, yumurtayı üstüne kır.",
      ["sucuklu_yumurta", 140, "1 porsiyon"],
      ["beyaz_peynir", 30, "1 dilim (30 g)"],
      ["tam_bugday_ekmegi", 28, "1 dilim"],
      ["domates_salatalik", 150, "1 küçük tabak"],
    ),
    mm(
      "lunch",
      "Etli nohut, pilav, cacık",
      "Nohudu bir gece önceden ıslat; pilavı yarım porsiyonda tut.",
      ["etli_nohut", 250, "1 kase"],
      ["pirinc_pilavi", 75, "yarım porsiyon"],
      ["cacik", 200, "1 kase"],
      ["yesil_salata", 120, "1 porsiyon"],
    ),
    mm(
      "snack",
      "Haşlanmış yumurta, mandalina",
      "Yumurtayı sabahtan haşla, mandalinayla birlikte ye.",
      ["haslanmis_yumurta", 50, "1 adet"],
      ["mandalina", 150, "2 adet"],
    ),
    mm(
      "dinner",
      "Izgara hindi, fırında patates, salata",
      "Hindiyi ızgarada, patatesi kabuğuyla fırında pişir.",
      ["izgara_hindi", 195, "1,5 porsiyon (195 g)"],
      ["firinda_patates", 150, "1 porsiyon"],
      ["yesil_salata", 120, "1 porsiyon"],
    ),
    mm(
      "evening_snack",
      "Kefir, kuru kayısı",
      "Kefiri yatmadan bir saat önce iç.",
      ["kefir", 200, "1 su bardağı"],
      ["kuru_kayisi", 7.5, "1 adet"],
    ),
  ],
  [
    mm(
      "breakfast",
      "Menemen, kaşar, ekmek",
      "Menemene biberi ve domatesi bol koy, yağı az tut.",
      ["menemen", 220, "1 porsiyon"],
      ["kasar_peyniri", 25, "1 dilim"],
      ["tam_bugday_ekmegi", 28, "1 dilim"],
      ["domates_salatalik", 150, "1 küçük tabak"],
    ),
    mm(
      "lunch",
      "Tavuk sote, pilav, cacık",
      "Tavuk soteyi sebzeyle pişir; cacığı yanında ye.",
      ["tavuk_sote", 250, "1 porsiyon"],
      ["pirinc_pilavi", 75, "yarım porsiyon"],
      ["cacik", 200, "1 kase"],
      ["coban_salata", 200, "1 porsiyon"],
    ),
    mm(
      "snack",
      "Süzme yoğurt, ceviz",
      "Cevizi üç taneyle sınırla.",
      ["suzme_yogurt", 100, "3 yemek kaşığı"],
      ["ceviz", 15, "3 tam"],
    ),
    mm(
      "dinner",
      "Kuzu şiş, bulgur pilavı, çoban salata",
      "Kuzu şişi ızgarada pişir, salatayı limonla yap.",
      ["kuzu_sis", 225, "1,5 porsiyon (225 g)"],
      ["bulgur_pilavi", 75, "yarım porsiyon"],
      ["coban_salata", 200, "1 porsiyon"],
    ),
    mm(
      "evening_snack",
      "Portakal, badem",
      "Portakalı soyup dilimle, bademle ye.",
      ["portakal", 180, "1 orta boy"],
      ["badem", 7, "5 adet"],
    ),
  ],
];

/** A food of the shared list, as menuItem reads it. */
interface ListFood {
  id: string;
  slug: string;
  name_tr: string;
  portion_g: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

/** A menu_meals item: the food's nutrition per portion scaled to `grams`. */
export function menuItem(food: ListFood, grams: number, portion_label: string) {
  const scale = grams / food.portion_g;
  const tenth = (x: number) => Math.round(x * scale * 10) / 10;
  return {
    food_id: food.id,
    name: food.name_tr,
    portion_label,
    grams,
    kcal: Math.round(food.kcal * scale),
    protein_g: tenth(food.protein_g),
    carbs_g: tenth(food.carbs_g),
    fat_g: tenth(food.fat_g),
  };
}

/** The shared foods the menu uses, by slug. */
export async function menuFoods(): Promise<Map<string, ListFood>> {
  const slugs = [...new Set(MENU.flat().flatMap((m) => m.items.map(([slug]) => slug)))];
  const { data, error } = await admin.from("foods")
    .select("id, slug, name_tr, portion_g, kcal, protein_g, carbs_g, fat_g")
    .is("owner_id", null).in("slug", slugs).overrideTypes<ListFood[], { merge: false }>();
  if (error) throw error;
  const foods = new Map(data.map((f) => [f.slug, f]));
  const missing = slugs.filter((slug) => !foods.has(slug));
  if (missing.length > 0) throw new Error(`not in the food list: ${missing.join(", ")}`);
  return foods;
}

/** Writes MENU as the user's ready menu with one of its three changes used (board 32: "Bu hafta
 * 2 hak kaldı"). */
async function insertMenu(userId: string, targetKcal: number) {
  const foods = await menuFoods();
  const { data: menu, error } = await admin.from("weekly_menus").insert({
    user_id: userId,
    week_start: MENU_WEEK,
    target_kcal: targetKcal,
    changes_used: 1,
    status: "ready",
  }).select("id").single();
  if (error) throw error;
  await insert(
    "menu_meals",
    MENU.flatMap((meals, n) =>
      meals.map(({ slot, title, note, items }) => {
        const rows = items.map(([slug, grams, label]) => menuItem(foods.get(slug)!, grams, label));
        return {
          user_id: userId,
          menu_id: menu.id,
          day: addDays(MENU_WEEK, n),
          slot,
          title,
          note,
          items: rows,
          kcal: rows.reduce((sum, i) => sum + i.kcal, 0),
        };
      })
    ),
  );
}

/** The reference plan as a `plans` row, computed by rules.ts; `start` moves its start date (the
 * guarantee option). */
export function referencePlan(start: string = REFERENCE.startDate) {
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
async function insertDay(
  userId: string,
  date: string,
  meals: readonly Meal[],
  targetKcal: number,
  ramadan = false,
  recordedThatDay = false, // created_at on the day itself, as the guarantee counts only those
) {
  for (const { meal, budget, fit, advisedKcal } of planDay(meals, targetKcal, ramadan)) {
    const { data, error } = await admin.from("meals").insert({
      user_id: userId,
      local_date: date,
      eaten_at: `${date}T${meal.time}:00+03:00`,
      slot: meal.slot,
      source: "photo",
      title: meal.title,
      budget_kcal: budget,
      advised_kcal: advisedKcal,
      verdict: fit ? "eat_part" : "eat_all",
      ate_as_advised: !fit,
      ...(recordedThatDay ? { created_at: `${date}T${meal.time}:00+03:00` } : {}),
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
  }
}

/** İstanbul's weather on the story day: board 21's "2° karlı", with a high of 4 °C; the stub of
 * weather-refresh gives the same (weather-refresh.test.ts checks it). */
export const STORY_WEATHER = { temp_c: 2, high_c: 4, condition: "snow" } as const;

/** The `ramadan` option's day: Monday 15 February 2027, inside Ramadan 2027 (8 February to 8 March
 * by Diyanet's own table, supabase/seed/ramadan_times.csv, D129). */
export const RAMADAN_DATE = "2027-02-15";

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** İstanbul's ramadan_times rows for the week of RAMADAN_DATE. TEST VALUES, NOT DIYANET'S TIMES
 * (the fixture overwrites the seed's rows of that week): imsak 06:14 a minute earlier each day,
 * iftar 18:16 a minute later. Tests read these, never the seed, so they do not depend on it. */
export const RAMADAN_TIMES = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
  city: "İstanbul",
  day: addDays(RAMADAN_DATE, i),
  imsak: hhmm(6 * 60 + 14 - i),
  iftar: hhmm(18 * 60 + 16 + i),
}));

/** The sahur of RAMADAN_DATE at 05:10, 800 kcal (its budget, dayPlan(2050, true)), so that iftar's
 * budget is 900 (spec US10). The model's estimates, without a match in the food list. */
export const RAMADAN_SAHUR: Meal = meal(
  "sahur",
  "05:10",
  "Menemen, peynir, zeytin, hurma",
  STORY_DAY.meals[0].items[0], // menemen
  STORY_DAY.meals[0].items[1], // beyaz peynir
  H.yumurta.items[3]!, // tam buğday ekmeği, 2 dilim
  H.yumurta.items[2]!, // zeytin
  STORY_DAY.meals[2].items[0], // yoğurt
  STORY_DAY.meals[2].items[1], // ceviz
  item("Hurma", "3 adet", 28, "fruit", 80, 0.7, 21, 0.1, 2, 18, 1),
);

/** The `groups` option: board 67's public group "Haftada yarım kilo", which Deniz has joined
 * ("Üyesin"), with board 68's two posts, board 82's three comments on Elif's post and its 12
 * likes, Deniz's among them ("Beğen · 12" is drawn in the liked colour). The other members are
 * fixture users of their own (GROUP_MEMBERS, at groupMemberEmail), each with the reference profile
 * under their name; the nine after Selin only like the post. Times follow the real clock, as
 * "2 saat önce" and "Dün" read. Posts are text: board 68's picture has no column (data-model.md). */
export const GROUP = "Haftada yarım kilo";
export const GROUP_MEMBERS = [
  "Elif",
  "Murat",
  "Selin",
  "Ayşe",
  "Burak",
  "Can",
  "Derya",
  "Ece",
  "Emre",
  "Kerem",
  "Mert",
  "Zeynep",
] as const;
type GroupMember = typeof GROUP_MEMBERS[number];
export const GROUP_POSTS: readonly { author: GroupMember; minutesAgo: number; body: string }[] = [
  {
    author: "Elif",
    minutesAgo: 120,
    body: "Bu sabah menemeni az yağla yaptım, 280 kcal çıktı. Diyetisyen tamamını ye dedi.",
  },
  {
    author: "Murat",
    minutesAgo: 26 * 60,
    body: "Üçüncü haftam bitti, 1,6 kg verdim. Dışarıda yerken pilavı yarım istemek işe yarıyor.",
  },
];
/** On Elif's post. */
export const GROUP_COMMENTS: readonly { author: GroupMember; minutesAgo: number; body: string }[] =
  [
    { author: "Murat", minutesAgo: 60, body: "Az yağla nasıl yaptın, tarifi var mı?" },
    {
      author: "Elif",
      minutesAgo: 50,
      body: "Zeytinyağını bir tatlı kaşığına indirdim, biberi artırdım.",
    },
    { author: "Selin", minutesAgo: 20, body: "Yarın sabah deniyorum." },
  ];

/** The address of GROUP_MEMBERS[n] for the reference user at `email`: deniz+g1@example.com for
 * Elif. */
export function groupMemberEmail(email: string, n: number): string {
  const [local, domain] = email.split("@");
  return `${local}+g${n + 1}@${domain}`;
}

async function insertGroup(userId: string, email: string) {
  const group = await admin.from("groups").select("id").eq("name", GROUP)
    .eq("is_private", false).single();
  if (group.error) throw group.error;
  const ids = new Map<string, string>();
  for (const [n, name] of GROUP_MEMBERS.entries()) {
    const memberEmail = groupMemberEmail(email, n);
    await removeUser(memberEmail);
    const created = await admin.auth.admin.createUser({ email: memberEmail, email_confirm: true });
    if (created.error) throw created.error;
    ids.set(name, created.data.user.id);
    await insert("profiles", {
      id: created.data.user.id,
      ...REFERENCE.profile,
      display_name: name,
    });
  }
  await insert(
    "group_members",
    [userId, ...ids.values()].map((user_id) => ({ group_id: group.data.id, user_id })),
  );
  const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const posts: string[] = [];
  for (const p of GROUP_POSTS) {
    const { data, error } = await admin.from("posts").insert({
      group_id: group.data.id,
      user_id: ids.get(p.author),
      body: p.body,
      created_at: ago(p.minutesAgo),
    }).select("id").single();
    if (error) throw error;
    posts.push(data.id);
  }
  await insert(
    "comments",
    GROUP_COMMENTS.map((c) => ({
      post_id: posts[0],
      user_id: ids.get(c.author),
      body: c.body,
      created_at: ago(c.minutesAgo),
    })),
  );
  const likers = [
    userId,
    ...GROUP_MEMBERS.filter((name) => name !== "Elif").map((name) => ids.get(name)),
  ];
  await insert("post_likes", likers.map((user_id) => ({ post_id: posts[0], user_id })));
}

export interface ReferenceOptions {
  /** The three meals, the water, the walk and the steps of the story day (default true); false for
   * a user who has logged nothing yet. */
  storyDay?: boolean;
  /** The weigh-in of the story day, 90.9 kg (default true); the weigh-in test enters it itself. */
  storyDayWeighIn?: boolean;
  /** The ten logged days before the story day, `HISTORY` (default false; D39). */
  history?: boolean;
  /** The weekly review of 21 to 27 December, board 36 (default false); needs `history`. */
  review?: boolean;
  /** The ready menu of the week of the story day, `MENU`, boards 32 and 33 (default false). */
  menu?: boolean;
  /** The subscription, by the real clock (default "trial", D31; "active" with `guarantee`):
   * trial (running 7 days), active (yearly, paid 849.99 TRY, a year left), cancelled (paid,
   * renewal off, 20 days left: board 104), expired (the trial ended, renewal off), grace (paid,
   * renewal on, the period ended an hour ago and the store has not confirmed: board 106), none
   * (no row: board 102). Every one but none started on the reference start, 17 December 2026. */
  subscription?: SubscriptionState;
  /** A result guarantee period whose day 30 is today by the real clock in Istanbul, so that the
   * claim opens on the server too (boards 112 to 115): the plan, the weigh-ins and the logged days
   * (breakfast and lunch) move into that period, the story day is left out, and the subscription
   * is paid (849.99 TRY). claimable: 26 days logged, four weeks weighed, 0.4 kg lost (board
   * 112); claimed: the same with a requested claim (113); met: 27 days, 2.3 kg (114);
   * not_eligible: 19 days, three weeks, 0.6 kg (115). Not with history, review or menu. */
  guarantee?: GuaranteeState;
  /** The city İstanbul with its weather on the story day, STORY_WEATHER (default false: no
   * city). weather_cache is shared, so this writes İstanbul's row for every user of the stack. */
  weather?: boolean;
  /** Ramadan mode on a day inside Ramadan 2027 (default false): ramadan_mode on, the city
   * İstanbul, RAMADAN_TIMES upserted into ramadan_times (shared like weather_cache: they replace
   * İstanbul's rows of that week for every user of the stack until a db reset), and RAMADAN_SAHUR
   * on RAMADAN_DATE. */
  ramadan?: boolean;
  /** The group of boards 67, 68 and 82 (default false): Deniz a member of GROUP, with the other
   * members, GROUP_POSTS, GROUP_COMMENTS and 12 likes on Elif's post. The group is one of the
   * migration's public groups, shared by every user of the stack; the other members are replaced
   * on every run for the same e-mail address and must be removed with the user (removeUser of each
   * groupMemberEmail). */
  groups?: boolean;
}

export type SubscriptionState = "none" | "trial" | "active" | "cancelled" | "expired" | "grace";
export type GuaranteeState = "claimable" | "claimed" | "met" | "not_eligible";

/** The weigh-ins (day of the period, kg) and the logged days of each guarantee state, as in the
 * guarantee cases of rules.test.ts and boards 112, 114 and 115. */
const GUARANTEE: Record<GuaranteeState, { weighIns: [number, number][]; logged: number }> = {
  claimable: { weighIns: [[1, 92.0], [8, 91.5], [15, 91.5], [29, 91.6]], logged: 26 },
  claimed: { weighIns: [[1, 92.0], [8, 91.5], [15, 91.5], [29, 91.6]], logged: 26 },
  met: { weighIns: [[1, 92.0], [8, 91.5], [15, 91.5], [29, 89.7]], logged: 27 },
  not_eligible: { weighIns: [[1, 92.0], [8, 91.5], [29, 91.4]], logged: 19 },
};

/** The first payment of the fixtures: the yearly plan. */
const YEARLY = "dilim_ai_yearly" as const;
const FIRST_PAYMENT = {
  first_amount: config.products[YEARLY].amount,
  currency: config.currency,
};

/** Today's date in Istanbul by the real clock. */
function istanbulToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

/** The subscriptions row of a state, or null for none. */
function subscriptionRow(state: SubscriptionState, startedOn: string) {
  const now = Date.now();
  const at = (hours: number) => new Date(now + hours * 3_600_000).toISOString();
  const base = {
    product: YEARLY,
    started_at: `${startedOn}T09:00:00+03:00`,
    verified_at: at(0),
    cancelled: false,
  };
  switch (state) {
    case "none":
      return null;
    case "trial":
      return { ...base, status: "trial", expires_at: at(config.trialDays * 24) };
    case "active":
      return { ...base, ...FIRST_PAYMENT, status: "active", expires_at: at(365 * 24) };
    case "cancelled":
      return {
        ...base,
        ...FIRST_PAYMENT,
        status: "active",
        cancelled: true,
        expires_at: at(20 * 24),
      };
    case "expired":
      return {
        ...base,
        status: "expired",
        cancelled: true,
        expires_at: at(-24),
        verified_at: at(-24),
      };
    case "grace":
      return {
        ...base,
        ...FIRST_PAYMENT,
        status: "active",
        expires_at: at(-1),
        verified_at: at(-1 - 7 * 24),
      };
  }
}

/** Creates the reference user under `email`, replacing an earlier one, and returns its id. */
export async function createReference(
  email: string = REFERENCE.email,
  {
    storyDay = true,
    storyDayWeighIn = true,
    history = false,
    review = false,
    menu = false,
    guarantee,
    subscription = guarantee ? "active" : "trial",
    weather = false,
    ramadan = false,
    groups = false,
  }: ReferenceOptions = {},
): Promise<string> {
  if (review && !history) throw new Error("the review option needs the history option");
  if (guarantee && (history || menu)) {
    throw new Error("the guarantee option moves the plan; not with history, review or menu");
  }
  await removeUser(email);
  const created = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (created.error) throw created.error;
  const id = created.data.user.id;
  await insert("profiles", {
    id,
    ...REFERENCE.profile,
    ...(weather || ramadan ? { city: "İstanbul" } : {}),
    ...(ramadan ? { ramadan_mode: true } : {}),
  });
  if (ramadan) {
    const { error } = await admin.from("ramadan_times").upsert(RAMADAN_TIMES, {
      onConflict: "city,day",
    });
    if (error) throw error;
  }
  if (weather) {
    // Fetched at 19:00 on the story day: fresh at its dinner (D74) and ahead of the real clock
    // before it; the next weather-refresh run replaces it.
    const { error } = await admin.from("weather_cache").upsert({
      city: "İstanbul",
      fetched_at: `${STORY_DAY.date}T19:00:00+03:00`,
      ...STORY_WEATHER,
    });
    if (error) throw error;
  }
  await insert(
    "consents",
    (["terms", "health_data"] as const).map((kind) => ({
      user_id: id,
      kind,
      granted: true,
      text_version: config.consentTextVersions[kind],
    })),
  );
  // With a guarantee option the period's day 30 is today: the plan starts on its day 1.
  const startedOn = guarantee ? addDays(istanbulToday(), -29) : REFERENCE.startDate;
  const plan = referencePlan(startedOn);
  await insert("plans", { user_id: id, ...plan });
  const weighIns = guarantee
    ? GUARANTEE[guarantee].weighIns.map(([n, kg]) => ({
      local_date: addDays(startedOn, n - 1),
      weight_kg: kg,
      created_at: `${addDays(startedOn, n - 1)}T12:00:00+03:00`, // recorded on its own day (D101)
    }))
    : REFERENCE.weighIns.filter((w) => storyDayWeighIn || w.local_date !== STORY_DAY.date);
  await insert("weigh_ins", weighIns.map((w) => ({ user_id: id, source: "manual", ...w })));
  // D31: by the real clock, which the subscription check reads.
  const row = subscriptionRow(subscription, startedOn);
  if (row) {
    await insert("subscriptions", {
      user_id: id,
      ...row,
      ...(guarantee ? FIRST_PAYMENT : {}),
    });
  }
  if (guarantee) {
    // The logged days are the last ones of the period, up to day 30 (today).
    const { logged } = GUARANTEE[guarantee];
    for (let n = 30 - logged + 1; n <= 30; n++) {
      await insertDay(
        id,
        addDays(startedOn, n - 1),
        [MENEMEN, MERCIMEK],
        plan.target_kcal,
        false,
        true,
      );
    }
    if (guarantee === "claimed") {
      await insert("guarantee_claims", {
        user_id: id,
        started_on: startedOn,
        amount: FIRST_PAYMENT.first_amount,
        currency: FIRST_PAYMENT.currency,
      });
    }
  }
  for (const day of history ? HISTORY : []) {
    await insertDay(id, day.date, day.meals, plan.target_kcal);
  }
  if (storyDay && !guarantee) {
    await insertDay(id, STORY_DAY.date, [MENEMEN, MERCIMEK, YOGURT], plan.target_kcal);
    const day = { user_id: id, local_date: STORY_DAY.date };
    await insert("water_logs", STORY_ACTIVITY.waterMl.map((ml) => ({ ...day, ml })));
    await insert("exercise_logs", { ...day, ...STORY_ACTIVITY.walk });
    await insert("activity_days", {
      ...day,
      steps: STORY_ACTIVITY.steps,
      exercise_minutes: STORY_ACTIVITY.walk.minutes,
    });
  }
  if (review) {
    await insert("weekly_reviews", { user_id: id, ...referenceReview(plan.target_kcal) });
  }
  if (menu) await insertMenu(id, plan.target_kcal);
  if (ramadan) await insertDay(id, RAMADAN_DATE, [RAMADAN_SAHUR], plan.target_kcal, true);
  if (groups) await insertGroup(id, email);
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

// From the command line, with options as `--name=value` (or `--name` for true):
//   deno run -A supabase/tests/fixtures/reference.ts --email=deniz-a@example.com \
//     --subscription=grace --guarantee=claimable --history --review --menu --storyDay=false \
//     --weather --ramadan --groups
if (import.meta.main) {
  const args = Object.fromEntries(Deno.args.map((arg) => {
    const [name = "", value = "true"] = arg.replace(/^--/, "").split("=");
    return [name, value === "true" ? true : value === "false" ? false : value];
  }));
  const { email = REFERENCE.email, ...options } = args;
  await createReference(String(email), options as ReferenceOptions);
  console.log(`e-mail: ${email}`);
  console.log(`code:   ${await signInCode(String(email))}`);
}
