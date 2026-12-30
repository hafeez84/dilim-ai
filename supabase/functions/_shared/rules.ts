// The rules module: every number that tells a user how much to eat or how fast to change weight
// (Constitution, Principle I). Contract: specs/001-ai-dietitian-app/contracts/rules.md, with the
// executable reference rules_check.py next to it. Pure: no imports, no clock, no I/O and only
// ECMAScript built-ins, so the Edge Functions (Deno) and the app (Metro) load this same file.
// Weights are integer tenths of a kilogram (92.0 kg = 920); dates are "YYYY-MM-DD" calendar dates
// in the user's time zone.

export type IsoDate = string;
export type Sex = "male" | "female" | "unspecified";
export type Workouts = "0-2" | "3-5" | "6+";
export type Goal = "lose" | "keep" | "gain";
export type HealthCondition =
  | "diabetes"
  | "hypertension"
  | "heart_kidney"
  | "thyroid"
  | "pregnancy_breastfeeding"
  | "eating_disorder_history";
export type MealSlot =
  | "breakfast"
  | "lunch"
  | "snack"
  | "dinner"
  | "evening_snack"
  | "iftar"
  | "sahur";
export type FoodCategory =
  | "protein"
  | "vegetable"
  | "fruit"
  | "bread"
  | "grain"
  | "dairy"
  | "fat"
  | "sweet"
  | "sugary_drink"
  | "drink"
  | "mixed";
export type Season = "spring" | "summer" | "autumn" | "winter";
export type Theme = "auto" | Season;
export type WeatherCondition = "clear" | "cloudy" | "rain" | "snow";
export type ExerciseKind = "walk" | "run" | "weights" | "other";
export type Intensity = "light" | "moderate" | "intense";
export type Pace = "fast" | "balanced" | "slow" | "keep";

/** The answers the plan is computed from. */
export interface Profile {
  sex: Sex;
  birthDate: IsoDate;
  heightCm: number;
  workouts: Workouts;
  goal: Goal;
  healthConditions: readonly HealthCondition[];
}

/** The plan in force. A negative deficit is a surplus; 0 keeps the weight. */
export interface Plan {
  startDate: IsoDate;
  startWeightKg10: number;
  targetWeightKg10: number | null;
  deficitKcal: number;
}

/** One pace the user can choose. Days, date and weekly rate are null when keeping the weight. */
export interface PlanOption {
  pace: Pace;
  deficitKcal: number;
  kcal: number;
  days: number | null;
  targetDate: IsoDate | null;
  weeklyKg: number | null;
  recommended: boolean;
}

export interface WeighInOptions {
  same: PlanOption;
  /** The rapid-loss warning applies (boards 140, 187, 188, 189). */
  rapid: boolean;
  faster?: PlanOption;
  slower?: PlanOption;
}

export interface WeighIn {
  date: IsoDate;
  weightKg10: number;
}

/** Grams a day. */
export interface Macros {
  protein: number;
  carbs: number;
  fat: number;
}

/** An item on a plate; `kcal` is the full portion. */
export interface PlateItem {
  kcal: number;
  category: FoodCategory;
}

/** `fractions[i]` is the portion step advised for `items[i]`. */
export interface PlateFit {
  fractions: number[];
  advisedKcal: number;
  overBudgetMinimum: boolean;
}

export type AdviceCheck =
  | "ok"
  | "shape"
  | "not_a_step"
  | "over_budget"
  | "below_lowest_step"
  | "out_of_order"
  | "below_fit";

/** `tomorrowDelta` holds the change of each of the next days' targets (negative); `none` is the
 * "do nothing" option, always offered. */
export interface Recovery {
  walkMinutes?: number;
  tomorrowDelta: number[];
  none: true;
}

/** One planned meal of the week; `eatenKcal` is null when it was not logged. `budgetKcal` is the
 * slot's budget, used when there was no advice. */
export interface PlannedMeal {
  eatenKcal: number | null;
  advisedKcal: number | null;
  budgetKcal: number;
}

export interface Adherence {
  onPlan: number;
  planned: number;
  percent: number;
}

/** A day of the log: calories eaten and how many of its planned meals have a meal. */
export interface DayLog {
  date: IsoDate;
  plannedMeals: number;
  kcal: number;
}

export type GuaranteeStatus = "running" | "claimable" | "met" | "not_eligible" | "closed";

export interface Guarantee {
  status: GuaranteeStatus;
  day: number;
  loggedDays: number;
  weeksWeighed: number;
  changeKg: number;
  predictedKg: number;
  thresholdKg: number;
  onTrack: boolean;
  claimOpensInDays: number;
  claimDaysLeft: number;
}

/** A day as the view day_totals gives it (kcal, protein_g, fiber_g, sugar_g, sodium_mg,
 * veg_fruit_items). */
export interface DayTotals {
  kcal: number;
  proteinG: number;
  fiberG: number;
  sugarG: number;
  sodiumMg: number;
  vegFruitItems: number;
}

/** The points of each check of the health score: 0, 1 or 2. */
export interface HealthChecks {
  protein: number;
  fibre: number;
  sugar: number;
  sodium: number;
  vegFruit: number;
}

/** profiles.meal_times: "HH:MM" of each timed meal; the evening snack has no time of its own. */
export interface MealTimes {
  breakfast: string;
  lunch: string;
  snack: string;
  dinner: string;
}

/** The slots of the normal day; iftar and sahur belong to Ramadan mode (story 10). */
export type DaySlot = Exclude<MealSlot, "iftar" | "sahur">;

/** The slots of a fasting day in Ramadan mode (D78). */
export type RamadanSlot = "sahur" | "iftar" | "evening_snack";

/** A city's imsak and iftar of one day (ramadan_times), "HH:MM" or "HH:MM:SS". */
export interface RamadanTimes {
  imsak: string;
  iftar: string;
}

export interface ThemeChoice {
  season: Season;
  weather: WeatherCondition | null;
}

type Shares = Readonly<Partial<Record<MealSlot, number>>>;

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null) {
    for (const inner of Object.values(value) as unknown[]) deepFreeze(inner);
    Object.freeze(value);
  }
  return value;
}

/** The parameters table of rules.md. Frozen: nothing at run time can change a safety limit. */
export const PARAMS = deepFreeze(
  {
    kcalPerKg: 7700,
    maxDeficitKcal: 1000,
    // D156: the largest deficit is also 1% of body weight a week (kg × 0.01 × 7,700 / 7 = 11 kcal
    // per kg, rounded down to 50), not less than 550, and 550 from 65 or under a BMI of 25
    maxDeficitKcalPerKg: 11,
    maxDeficitFloorKcal: 550,
    lowCapKcal: 550,
    lowCapFromAge: 65,
    lowCapUnderBmi: 25,
    minIntakeKcal: { male: 1500, female: 1200, unspecified: 1500 },
    paceLadderKcal: [275, 550, 750, 1000],
    paceKcal: { slow: 550, balanced: 750 }, // fast is the largest deficit allowed (D134)
    restrictedPaceKcal: { slow: 275, balanced: 550 }, // with a health condition, as before D134
    gainPaceKcal: { slow: 275, balanced: 550 },
    restrictedMaxDeficitKcal: 550,
    noDeficitConditions: [
      "pregnancy_breastfeeding",
      "eating_disorder_history",
    ] as readonly HealthCondition[],
    minDeficitKcal: 100, // a smaller largest deficit means the plan keeps the weight
    minPlanDistanceKg10: 10, // at sign-up, a target less than 1 kg away keeps the weight
    minTargetBmi: 18.5,
    minAge: 18,
    activityFactor: { "0-2": 1.375, "3-5": 1.55, "6+": 1.725 },
    proteinGPerKg: 1.75,
    // D54, provisional until a registered dietitian signs the parameters off
    proteinGPerKgHeartKidney: 0.8,
    proteinMaxPercent: 35,
    fatShare: 0.3,
    macroStepG: 5,
    mealShares: { breakfast: 23.5, lunch: 30, snack: 9, dinner: 31.5, evening_snack: 6 } as Shares,
    ramadanShares: { iftar: 44, evening_snack: 17, sahur: 39 } as Shares,
    mealStepKcal: 10,
    ramadanMealStepKcal: 50,
    // D78: the times of a fasting day from the city's imsak and iftar
    ramadanSahurBeforeImsakMinutes: 45,
    ramadanSnackAfterIftarMinutes: 120,
    ramadanSahurOpenAfterImsakMinutes: 30, // a new entry is sahur until imsak + 30
    // D78: without the city's times (no city, a day outside ramadan_times) for slots and budgets
    // only; never shown or told as the city's times
    ramadanStandIn: { imsak: "05:30", iftar: "18:30" } as RamadanTimes,
    // D78: the food list knows the normal day's slots; on a fasting day a food is served at a
    // slot when its list slots include one of these. Lunch dishes are allowed at sahur too: a
    // Turkish sahur is as often a home dish (soup, legumes, pilaf) as a breakfast table, and the
    // legume and meat dishes make the filling, protein-rich sahur board 61 asks for.
    ramadanServing: {
      sahur: ["breakfast", "lunch"],
      iftar: ["lunch", "dinner"],
      evening_snack: ["snack", "evening_snack"],
    } as Readonly<Record<RamadanSlot, readonly DaySlot[]>>,
    // D80: foods (by slug) iftar also serves besides ramadanServing: dates, to open the fast
    ramadanIftarExtras: ["hurma"] as readonly string[],
    plannedMeals: {
      normal: ["breakfast", "lunch", "snack", "dinner"] as readonly MealSlot[],
      ramadan: ["iftar", "evening_snack", "sahur"] as readonly MealSlot[],
    },
    mainMeals: ["breakfast", "lunch", "dinner", "iftar", "sahur"] as readonly MealSlot[],
    minMainMealKcal: 300,
    maxMealBudgetFactor: 1.5,
    slotOpenMinutes: 120,
    portionSteps: [1, 0.5, 0] as readonly number[],
    reductionOrder: [
      "sweet",
      "sugary_drink",
      "bread",
      "grain",
      "fat",
      "mixed",
      "dairy",
      "fruit",
      "protein",
      "vegetable",
    ] as readonly FoodCategory[],
    lowestStep: { protein: 0.5, vegetable: 0.5 } as Readonly<Partial<Record<FoodCategory, number>>>,
    carryOverMaxPercent: 10,
    carryOverMaxDays: 3,
    carryOverMaxKcal: 500, // the limit of day_adjustments.delta_kcal
    advisedTolerancePercent: 5,
    rapidLossWeeklyPercent: 1,
    rapidLossWeeks: 2,
    rapidLossPlanFactor: 1.5, // D137: and more than this times the plan's own weekly rate
    rapidLossQuietDays: 14, // D137: weeks that begin in the first days of dieting do not count
    rapidLossMaxKgWeek: 1.5, // D156: more than this a week is always too fast
    earlyWaterDays: 14, // D140: the early-water note in the first days of dieting
    // D140, D156: a faster loss in the first days gets no reassurance but the rapid-loss warning:
    // 3% of the weight a week, at least 2 and at most 3 kg
    earlyWaterMaxKgWeek: 3,
    earlyWaterMinKgWeek: 2,
    earlyWaterMaxPercent: 3,
    // f111: with pregnancy or breastfeeding a loss of this much since a weigh-in 5 or more days
    // earlier is warned
    noDeficitLossKg10: 5,
    slowingUntilDay: 28, // D140: the slowing note from earlyWaterDays + 1 to this day
    slowingFactor: 0.6, // D140: slowing means at most this share of the early weekly loss
    scaleNoteMinDays: 5, // D140: the shortest interval a weekly rate is read from
    waterGoalMl: 2000,
    hotDayExtraMl: 500,
    hotDayHighC: 30,
    weatherMaxAgeHours: 6, // D74: an older weather_cache row counts as no weather (two missed runs)
    underEatingPercent: 70,
    underEatingBelowMinimumKcal: 200, // D156: or under the minimum intake less this
    underEatingDays: 2,
    fullyLoggedMeals: 3,
    freePlateAdvice: 1,
    maxQuestions: 1, // D138
    unverifiedAccessHours: 72,
    ratingIntervalDays: 90,
    guarantee: {
      days: 30,
      claimUntilDay: 45,
      minLoggedDays: 24,
      mealsPerLoggedDay: 2,
      weeks: [[1, 7], [8, 14], [15, 21], [22, 30]],
      keepToleranceKg: 1.5,
    },
    exerciseFactor: {
      walk: { light: 2.8, moderate: 3.8, intense: 5.0 },
      run: { light: 7.0, moderate: 9.8, intense: 11.5 },
      weights: { light: 3.0, moderate: 5.0, intense: 6.0 },
      other: { light: 3.0, moderate: 4.5, intense: 6.5 },
    },
    maxWalkMinutes: 60,
    // f111 (f107 2): one exercise entry, an intense one and a day's entries at most; more than
    // checkIn minutes in a day and the evening summary checks in
    exerciseMaxMinutes: { light: 240, moderate: 240, intense: 180 },
    exerciseMaxDayMinutes: 360,
    exerciseCheckInMinutes: 120,
    // f111 (f107 5b): with these conditions a list swap has at most this much sodium a portion
    lowSodiumConditions: ["hypertension", "heart_kidney"] as readonly HealthCondition[],
    swapMaxSodiumMg: 600,
    health: {
      fibreGoalG: 30,
      sugarLimitG: 50,
      sodiumLimitMg: 2300,
      minVegFruitItems: 2,
      onTrackPercent: 85,
      partialPercent: 60,
    },
  } as const,
);

// ------------------------------------------------------------------------------- helpers

const DAY_MS = 86_400_000;

function dayNumber(date: IsoDate): number {
  const [y, m, d] = [date.slice(0, 4), date.slice(5, 7), date.slice(8, 10)].map(Number);
  return Date.UTC(Number(y), Number(m) - 1, Number(d)) / DAY_MS;
}

/** Calendar days from `from` to `to`. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return dayNumber(to) - dayNumber(from);
}

/** The guarantee counts a meal or a weigh-in only when it was written within a day of the day it
 * names: `created_at` from the start of the day before to the end of the day after, UTC (a user
 * can write any `local_date`, D101; the window fits UTC-12 to UTC+14 logging on the day itself).
 * One rule for the server's claim and the guarantee screen. */
export function recordedOnTime(row: { local_date: IsoDate; created_at: string }): boolean {
  const day = Date.parse(`${row.local_date}T00:00:00Z`);
  const at = Date.parse(row.created_at);
  return at >= day - 86_400_000 && at < day + 2 * 86_400_000;
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return new Date((dayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10);
}

/** The Monday of the week of `date`, the date itself on a Monday (a week is Monday to Sunday).
 * Day 0 of dayNumber, 1 January 1970, was a Thursday. */
export function mondayOf(date: IsoDate): IsoDate {
  return addDays(date, -((dayNumber(date) % 7 + 10) % 7));
}

/** Rounds half up to a multiple of `step`; a decimal step gives a clean decimal (0.9, not
 * 0.9000000000000001). */
export function roundTo(x: number, step: number): number {
  const n = Math.floor(x / step + 0.5);
  return step >= 1 ? n * step : n / Math.round(1 / step);
}

function ageOn(birthDate: IsoDate, on: IsoDate): number {
  const years = Number(on.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return on.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

function latest(weighIns: readonly WeighIn[]): WeighIn | undefined {
  return weighIns.reduce<WeighIn | undefined>((a, w) => (a && a.date >= w.date ? a : w), undefined);
}

// ----------------------------------------------------------------------------- the plan

const SEX_CONSTANT: Readonly<Record<Sex, number>> = { male: 5, female: -161, unspecified: -78 };

/** Mifflin-St Jeor resting need × activity factor, rounded to 50. */
export function energyNeed(
  profile: Pick<Profile, "sex" | "birthDate" | "heightCm" | "workouts">,
  weightKg10: number,
  onDate: IsoDate,
): number {
  const resting = 10 * weightKg10 / 10 + 6.25 * profile.heightCm -
    5 * ageOn(profile.birthDate, onDate) + SEX_CONSTANT[profile.sex];
  return roundTo(resting * PARAMS.activityFactor[profile.workouts], 50);
}

/** The largest daily deficit allowed at an energy need of `need` and a weight of `weightKg10` on
 * `onDate`: 1,000 kcal and 1% of body weight a week (11 kcal per kg, rounded down to 50, at least
 * 550), 550 in restricted mode, from 65 and under a BMI of 25 (D156), never below the minimum
 * intake, and 0 (the plan keeps the weight) with a condition that allows no deficit or when less
 * than 100 kcal would be left. */
export function maxDeficit(
  profile: Pick<Profile, "sex" | "birthDate" | "heightCm" | "healthConditions">,
  need: number,
  weightKg10: number,
  onDate: IsoDate,
): number {
  const conditions = profile.healthConditions;
  if (conditions.some((c) => PARAMS.noDeficitConditions.includes(c))) return 0;
  const cap = conditions.length > 0
    ? PARAMS.restrictedMaxDeficitKcal
    : lowCapReason(profile, weightKg10, onDate)
    ? PARAMS.lowCapKcal
    : PARAMS.maxDeficitKcal;
  const byWeight = Math.max(
    PARAMS.maxDeficitFloorKcal,
    Math.floor(PARAMS.maxDeficitKcalPerKg * weightKg10 / 500) * 50,
  );
  const largest = Math.min(cap, byWeight, need - PARAMS.minIntakeKcal[profile.sex]);
  return largest < PARAMS.minDeficitKcal ? 0 : largest;
}

/** Why the largest deficit is 550 (D156; the one-plan state of boards 190 and 191): from 65 years
 * (`age`) or under a body mass index of 25 (`bmi`); null otherwise. */
export function lowCapReason(
  profile: Pick<Profile, "birthDate" | "heightCm">,
  weightKg10: number,
  onDate: IsoDate,
): "age" | "bmi" | null {
  if (ageOn(profile.birthDate, onDate) >= PARAMS.lowCapFromAge) return "age";
  const under = weightKg10 * 1000 < PARAMS.lowCapUnderBmi * profile.heightCm * profile.heightCm;
  return under ? "bmi" : null;
}

/** The lowest daily calories a user may set by hand (FR-091, board 57): the energy need minus the
 * largest deficit. With a deficit it is never under the minimum intake; with none allowed it is the
 * need itself, also when the need is under the minimum intake (which applies to deficits only). */
export function overrideFloor(
  profile: Omit<Profile, "goal">,
  weightKg10: number,
  onDate: IsoDate,
): number {
  const need = energyNeed(profile, weightKg10, onDate);
  return need - maxDeficit(profile, need, weightKg10, onDate);
}

/** The pace of a daily deficit, with the boundaries paceOptions and weighInOptions use: 0 keeps
 * the weight. A deficit (D134) up to the slow rate is slow, up to the balanced rate balanced, above
 * it fast. A surplus (a negative deficit: gaining), and a deficit in restricted mode (`restricted`:
 * the profile has a health condition), is slow under its balanced rate, balanced at it, fast above. */
export function paceForDeficit(deficitKcal: number, restricted: boolean): Pace {
  const rate = Math.abs(deficitKcal);
  if (rate === 0) return "keep";
  if (deficitKcal > 0 && !restricted) {
    const { slow, balanced } = PARAMS.paceKcal;
    return rate <= slow ? "slow" : rate <= balanced ? "balanced" : "fast";
  }
  const balanced = deficitKcal < 0
    ? PARAMS.gainPaceKcal.balanced
    : PARAMS.restrictedPaceKcal.balanced;
  if (rate < balanced) return "slow";
  return rate === balanced ? "balanced" : "fast";
}

function option(
  deficitKcal: number,
  need: number,
  kg10ToGo: number,
  from: IsoDate,
  recommended: boolean,
  restricted: boolean,
): PlanOption {
  const rate = Math.abs(deficitKcal);
  if (rate === 0) {
    return {
      pace: "keep",
      deficitKcal: 0,
      kcal: need,
      days: null,
      targetDate: null,
      weeklyKg: null,
      recommended,
    };
  }
  const days = Math.ceil(kg10ToGo * PARAMS.kcalPerKg / 10 / rate);
  return {
    pace: paceForDeficit(deficitKcal, restricted),
    deficitKcal,
    kcal: need - deficitKcal,
    days,
    targetDate: addDays(from, days),
    weeklyKg: roundTo(rate * 7 / PARAMS.kcalPerKg, 0.05),
    recommended,
  };
}

/** The paces offered at sign-up, fastest first. Empty when no plan may be made: under 18, or a
 * target under the lowest body mass index. */
export function paceOptions(
  profile: Profile,
  weightKg10: number,
  targetKg10: number | null,
  startDate: IsoDate,
): PlanOption[] {
  if (ageOn(profile.birthDate, startDate) < PARAMS.minAge) return [];
  const need = energyNeed(profile, weightKg10, startDate);
  const restricted = profile.healthConditions.length > 0;
  const keep = [option(0, need, 0, startDate, true, restricted)];
  if (profile.goal === "keep" || targetKg10 === null) return keep;
  if (targetKg10 < minimumTargetKg10(profile.heightCm)) return [];
  const toGo = Math.abs(weightKg10 - targetKg10);
  if (toGo < PARAMS.minPlanDistanceKg10) return keep;
  if (profile.goal === "gain") {
    if (weightKg10 >= targetKg10) return keep;
    const { balanced, slow } = PARAMS.gainPaceKcal;
    return [
      option(-balanced, need, toGo, startDate, true, restricted),
      option(-slow, need, toGo, startDate, false, restricted),
    ];
  }
  if (weightKg10 <= targetKg10) return keep;
  const largest = maxDeficit(profile, need, weightKg10, startDate);
  if (largest === 0) return keep;
  const { balanced, slow } = restricted ? PARAMS.restrictedPaceKcal : PARAMS.paceKcal;
  // D134: outside restricted mode a largest deficit between slow and balanced is the balanced one
  const deficits = largest < slow
    ? [largest]
    : [largest > balanced ? largest : 0, restricted ? balanced : Math.min(largest, balanced), slow]
      .filter((d, i, all) => d > 0 && d <= largest && all.indexOf(d) === i);
  const preferred = deficits.find((d) => paceForDeficit(d, restricted) === "balanced") ??
    Math.min(...deficits);
  return deficits.map((d) => option(d, need, toGo, startDate, d === preferred, restricted));
}

/** D140, D156: the most a week's loss in the first days of dieting is read as water: 3% of
 * `weightKg10`, at least 2 and at most 3 kg, in tenths of a kilogram. */
function earlyWaterMaxKg10(weightKg10: number): number {
  return Math.min(
    PARAMS.earlyWaterMaxKgWeek * 10,
    Math.max(PARAMS.earlyWaterMinKgWeek * 10, weightKg10 * PARAMS.earlyWaterMaxPercent / 100),
  );
}

/** The loss a week, in tenths of a kilogram, from `from` to `to`. */
function weeklyLossKg10(from: WeighIn, to: WeighIn): number {
  return (from.weightKg10 - to.weightKg10) * 7 / daysBetween(from.date, to.date);
}

/** D137: in each of the last two weeks more than 1% of body weight and more than 1.5 times the
 * plan's own weekly rate lost, the weeks beginning 14 days or more after `dietStart` (the first
 * plan with a deficit); D156: more than 1.5 kg a week always counts, and in the first 14 days one
 * interval of at least 5 days above the early-water line is enough. f111: a plan that keeps the
 * weight (`deficitKcal` 0) expects no early water: the weeks count from the first day. */
function rapidLoss(
  history: readonly WeighIn[],
  weightKg10: number,
  onDate: IsoDate,
  deficitKcal: number,
  dietStart: IsoDate,
): boolean {
  const quietUntil = deficitKcal > 0 ? addDays(dietStart, PARAMS.rapidLossQuietDays) : "";
  const planRateKg10 = PARAMS.rapidLossPlanFactor * deficitKcal * 7 * 10 / PARAMS.kcalPerKg;
  const day = daysBetween(dietStart, onDate);
  if (deficitKcal > 0 && day > 0 && day <= PARAMS.rapidLossQuietDays) {
    const prev = latest(history.filter((w) => w.date <= addDays(onDate, -PARAMS.scaleNoteMinDays)));
    const now = { date: onDate, weightKg10 };
    return prev !== undefined && weeklyLossKg10(prev, now) > earlyWaterMaxKg10(prev.weightKg10);
  }
  let current: WeighIn = { date: onDate, weightKg10 };
  for (let week = 0; week < PARAMS.rapidLossWeeks; week++) {
    const cutoff = addDays(current.date, -7);
    const before = latest(history.filter((w) => w.date <= cutoff));
    if (!before || before.date < quietUntil) return false;
    const weeklyLoss = weeklyLossKg10(before, current);
    const threshold = Math.min(
      Math.max(before.weightKg10 * PARAMS.rapidLossWeeklyPercent / 100, planRateKg10),
      PARAMS.rapidLossMaxKgWeek * 10,
    );
    if (weeklyLoss <= threshold) return false;
    current = before;
  }
  return true;
}

export type ScaleNote = "earlyWater" | "slowing" | null;

/** D140: the hint on board 35 that explains the scale, for a weigh-in of `weightKg10` on `onDate`.
 * `earlyWater` (boards 138): in the first 14 days of dieting the loss since the latest weigh-in at
 * least 5 days earlier is above the plan's rate but at most 3 kg a week. `slowing` (board 139):
 * on days 15 to 28 that loss is at most 0.6 times the early weekly loss (start weight to the last
 * weigh-in of days 5 to 14) and the total loss is not behind the plan. `history` holds the earlier
 * weigh-ins; the start weight is the latest one on or before `dietStart`. */
export function scaleNote(
  plan: Plan,
  weightKg10: number,
  onDate: IsoDate,
  history: readonly WeighIn[],
  dietStart: IsoDate = plan.startDate,
): ScaleNote {
  const rate = plan.deficitKcal * 7 * 10 / PARAMS.kcalPerKg; // kg10 a week
  const day = daysBetween(dietStart, onDate);
  const minDays = PARAMS.scaleNoteMinDays;
  const prev = latest(history.filter((w) => w.date <= addDays(onDate, -minDays)));
  if (rate <= 0 || !prev || day <= 0) return null;
  const weekly = weeklyLossKg10;
  const now = { date: onDate, weightKg10 };
  const loss = weekly(prev, now);
  if (day <= PARAMS.earlyWaterDays) {
    return loss > rate && loss <= earlyWaterMaxKg10(prev.weightKg10) ? "earlyWater" : null;
  }
  if (day > PARAMS.slowingUntilDay || loss <= 0) return null;
  const start = latest(history.filter((w) => w.date <= dietStart));
  const early = latest(history.filter((w) => w.date <= addDays(dietStart, PARAMS.earlyWaterDays)));
  if (!start || !early || early.date < addDays(dietStart, minDays)) return null;
  const earlyLoss = weekly(start, early);
  const onPlan = start.weightKg10 - weightKg10 >= rate * day / 7;
  return earlyLoss > 0 && loss <= PARAMS.slowingFactor * earlyLoss && onPlan ? "slowing" : null;
}

/** The choices after a weigh-in. `history` holds the earlier weigh-ins, for the rapid-loss
 * warning, which preselects `slower`; `dietStart` is the start date of the user's first plan with
 * a deficit (not of the current plan) and defaults to the plan's own. */
export function weighInOptions(
  plan: Plan,
  profile: Profile,
  weightKg10: number,
  onDate: IsoDate,
  history: readonly WeighIn[] = [],
  dietStart: IsoDate = plan.startDate,
): WeighInOptions {
  const need = energyNeed(profile, weightKg10, onDate);
  const restricted = profile.healthConditions.length > 0;
  const target = plan.targetWeightKg10;
  // f111: with pregnancy or breastfeeding any clear loss is warned; otherwise rapidLoss
  const prev = latest(history.filter((w) => w.date <= addDays(onDate, -PARAMS.scaleNoteMinDays)));
  const rapidAt = (deficitKcal: number) =>
    profile.healthConditions.includes("pregnancy_breastfeeding")
      ? prev !== undefined && prev.weightKg10 - weightKg10 >= PARAMS.noDeficitLossKg10
      : rapidLoss(history, weightKg10, onDate, deficitKcal, dietStart);
  const keep = () => ({ same: option(0, need, 0, onDate, true, restricted), rapid: rapidAt(0) });
  if (plan.deficitKcal === 0 || target === null) return keep();
  const gaining = plan.deficitKcal < 0;
  if (gaining ? weightKg10 >= target : weightKg10 <= target) return keep();
  const largest = gaining
    ? PARAMS.gainPaceKcal.balanced
    : maxDeficit(profile, need, weightKg10, onDate);
  if (largest === 0) return keep();
  const ladder: readonly number[] = gaining
    ? [PARAMS.gainPaceKcal.slow, PARAMS.gainPaceKcal.balanced]
    : PARAMS.paceLadderKcal;
  const sign = gaining ? -1 : 1;
  const toGo = Math.abs(weightKg10 - target);
  const current = Math.min(Math.abs(plan.deficitKcal), largest);
  const faster = ladder.find((d) => d > current);
  const slower = [...ladder].reverse().find((d) => d < current);
  const rapid = !gaining && rapidAt(plan.deficitKcal);
  const slowDown = slower !== undefined && rapid;
  const at = (deficit: number, recommended: boolean) =>
    option(sign * deficit, need, toGo, onDate, recommended, restricted);
  const result: WeighInOptions = { same: at(current, !slowDown), rapid };
  // D156: no faster pace on the screen that says too fast
  if (faster !== undefined && faster <= largest && !rapid) result.faster = at(faster, false);
  if (slower !== undefined) result.slower = at(slower, slowDown);
  return result;
}

/** Daily grams. The reference weight is the target weight, or the current one when keeping. With
 * heart or kidney disease protein is 0.8 g per kg instead of 1.75 (D54). */
export function macros(
  kcal: number,
  referenceKg: number,
  conditions: readonly HealthCondition[] = [],
): Macros {
  const step = PARAMS.macroStepG;
  const cap = Math.floor(kcal * PARAMS.proteinMaxPercent / (100 * 4 * step)) * step;
  const perKg = conditions.includes("heart_kidney")
    ? PARAMS.proteinGPerKgHeartKidney
    : PARAMS.proteinGPerKg;
  const protein = Math.min(roundTo(perKg * referenceKg, step), cap);
  const fat = roundTo(PARAMS.fatShare * kcal / 9, 1);
  return { protein, carbs: roundTo((kcal - 4 * protein - 9 * fat) / 4, step), fat };
}

/** Body mass index to one decimal. */
export function bmi(weightKg10: number, heightCm: number): number {
  return roundTo(weightKg10 * 1000 / (heightCm * heightCm), 0.1);
}

/** The lowest accepted target weight: the first tenth of a kilogram at a BMI of 18.5 or more. */
export function minimumTargetKg10(heightCm: number): number {
  return Math.ceil(PARAMS.minTargetBmi * heightCm * heightCm / 1000);
}

// --------------------------------------------------------------------------- the day

/** The slots of the normal day in their order; the evening snack has no time of its own. */
const DAY_SLOTS: readonly DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];

/** Minutes after midnight of "HH:MM". */
export const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function timeOf(slot: DaySlot, times: MealTimes): number | null {
  return slot === "evening_snack" ? null : minutesOf(times[slot]);
}

/** The slots that share what is left of the day (mealBudget): no meal logged and not more than
 * 120 minutes past their time. The evening snack stays open until it is logged. `now` is minutes
 * after midnight. */
export function openSlots(
  now: number,
  times: MealTimes,
  logged: ReadonlySet<MealSlot>,
): DaySlot[] {
  return DAY_SLOTS.filter((slot) => {
    const time = timeOf(slot, times);
    return !logged.has(slot) && (time === null || now <= time + PARAMS.slotOpenMinutes);
  });
}

/** FR-030, the meal a new entry belongs to: the open planned meal nearest in time when one is
 * within 120 minutes of now; otherwise a snack: the afternoon snack before dinner time while it
 * has no meal, else the evening snack. `now` is minutes after midnight. */
export function chooseSlot(now: number, times: MealTimes, logged: ReadonlySet<MealSlot>): DaySlot {
  let nearest: { slot: DaySlot; distance: number } | null = null;
  for (const slot of openSlots(now, times, logged)) {
    const time = timeOf(slot, times);
    if (time === null) continue;
    const distance = Math.abs(now - time);
    if (distance <= PARAMS.slotOpenMinutes && (nearest === null || distance < nearest.distance)) {
      nearest = { slot, distance };
    }
  }
  if (nearest) return nearest.slot;
  return !logged.has("snack") && now < minutesOf(times.dinner) ? "snack" : "evening_snack";
}

/** The fasting day in its order (D78): all three belong to the local date and share its target
 * (dayPlan(target, true) keeps the shares' order, so the remainder still goes to sahur). */
export const RAMADAN_DAY: readonly RamadanSlot[] = ["sahur", "iftar", "evening_snack"];

const hhmm = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** D78, the meal times of a fasting day: sahur 45 minutes before imsak, iftar at iftar, the
 * evening snack 120 minutes after it, "HH:MM". `times` null (no city, or a day outside
 * ramadan_times) uses the stand-ins, which are never to be shown as the city's times. */
export function ramadanMealTimes(times: RamadanTimes | null): Record<RamadanSlot, string> {
  const { imsak, iftar } = times ?? PARAMS.ramadanStandIn;
  return {
    sahur: hhmm(minutesOf(imsak) - PARAMS.ramadanSahurBeforeImsakMinutes),
    iftar: iftar.slice(0, 5),
    evening_snack: hhmm(minutesOf(iftar) + PARAMS.ramadanSnackAfterIftarMinutes),
  };
}

/** The slots of a fasting day that share what is left of it (mealBudget with ramadan = true):
 * no meal logged, sahur until imsak + 30 minutes, iftar until 120 minutes after it, the evening
 * snack until it is logged. `now` is minutes after midnight; `times` null uses the stand-ins. */
export function openRamadanSlots(
  now: number,
  times: RamadanTimes | null,
  logged: ReadonlySet<MealSlot>,
): RamadanSlot[] {
  const { imsak, iftar } = times ?? PARAMS.ramadanStandIn;
  const until: Record<RamadanSlot, number> = {
    sahur: minutesOf(imsak) + PARAMS.ramadanSahurOpenAfterImsakMinutes,
    iftar: minutesOf(iftar) + PARAMS.slotOpenMinutes,
    evening_snack: Infinity,
  };
  return RAMADAN_DAY.filter((slot) => !logged.has(slot) && now <= until[slot]);
}

/** D78, the Ramadan counterpart of chooseSlot: until imsak + 30 minutes sahur, also when a sahur
 * is logged (dates and tea after it are the same sitting); otherwise iftar while it has no meal
 * and it is not more than 120 minutes past; otherwise the evening snack. Someone who does not fast
 * that day and logs in daytime logs into iftar. */
export function chooseRamadanSlot(
  now: number,
  times: RamadanTimes | null,
  logged: ReadonlySet<MealSlot>,
): RamadanSlot {
  const { imsak, iftar } = times ?? PARAMS.ramadanStandIn;
  if (now <= minutesOf(imsak) + PARAMS.ramadanSahurOpenAfterImsakMinutes) return "sahur";
  if (!logged.has("iftar") && now <= minutesOf(iftar) + PARAMS.slotOpenMinutes) return "iftar";
  return "evening_snack";
}

/** Whether a food (its slug and foods.menu_slots) may be served at `slot`: on a normal day at its
 * own slots, on a fasting day by PARAMS.ramadanServing (D78), and at iftar also when it is one of
 * PARAMS.ramadanIftarExtras (D80). */
export function servedIn(
  food: { slug: string | null; menu_slots: readonly MealSlot[] },
  slot: MealSlot,
  ramadan: boolean,
): boolean {
  if (!ramadan) return food.menu_slots.includes(slot);
  if (slot === "iftar" && PARAMS.ramadanIftarExtras.includes(food.slug ?? "")) return true;
  const allowed: readonly MealSlot[] = PARAMS.ramadanServing[slot as RamadanSlot] ?? [];
  return food.menu_slots.some((s) => allowed.includes(s));
}

/** The day split by the meal shares; the last slot takes the remainder. */
export function dayPlan(targetKcal: number, ramadan: boolean): Partial<Record<MealSlot, number>> {
  const shares = ramadan ? PARAMS.ramadanShares : PARAMS.mealShares;
  const step = ramadan ? PARAMS.ramadanMealStepKcal : PARAMS.mealStepKcal;
  const slots = Object.keys(shares) as MealSlot[];
  const total = slots.reduce((sum, slot) => sum + (shares[slot] ?? 0), 0);
  const plan: Partial<Record<MealSlot, number>> = {};
  let left = targetKcal;
  slots.forEach((slot, i) => {
    const kcal = i < slots.length - 1
      ? roundTo(targetKcal * (shares[slot] ?? 0) / total, step)
      : left;
    plan[slot] = kcal;
    left -= kcal;
  });
  return plan;
}

/** The budget of `slot`: what is left of the day over the open slots (`slot` and the later ones
 * still open, chosen by the caller), between the smallest main meal and 1.5 × its planned share
 * rounded to 10. `targetKcal` already includes any day adjustment. */
export function mealBudget(
  targetKcal: number,
  eatenKcal: number,
  openSlots: readonly MealSlot[],
  slot: MealSlot,
  ramadan = false,
): number {
  const shares = ramadan ? PARAMS.ramadanShares : PARAMS.mealShares;
  const share = (s: MealSlot): number => {
    const value = shares[s];
    if (value === undefined) throw new RangeError(`${s} is not a meal of this day plan`);
    return value;
  };
  const total = [...new Set([slot, ...openSlots])].reduce((sum, s) => sum + share(s), 0);
  const budget = roundTo((targetKcal - eatenKcal) * share(slot) / total, PARAMS.mealStepKcal);
  const largest = roundTo(
    PARAMS.maxMealBudgetFactor * (dayPlan(targetKcal, ramadan)[slot] ?? 0),
    PARAMS.mealStepKcal,
  );
  const smallest = PARAMS.mainMeals.includes(slot) ? PARAMS.minMainMealKcal : 0;
  return Math.max(smallest, Math.min(largest, budget));
}

/** Deterministic portion advice: categories in the reduction order, the item with the most
 * calories first, each stepped down 1 → 0.5 → 0 until the plate fits. */
export function fitPlate(items: readonly PlateItem[], budgetKcal: number): PlateFit {
  const plate = items.map((item) => ({ item, fraction: 1 }));
  const total = () => plate.reduce((sum, p) => sum + p.item.kcal * p.fraction, 0);
  const byKcal = [...plate].sort((a, b) => b.item.kcal - a.item.kcal);
  for (const category of PARAMS.reductionOrder) {
    const lowest = PARAMS.lowestStep[category] ?? 0;
    for (const p of byKcal) {
      while (p.item.category === category && p.fraction > lowest && total() > budgetKcal) {
        p.fraction -= 0.5;
      }
    }
  }
  const advisedKcal = total();
  return {
    fractions: plate.map((p) => p.fraction),
    advisedKcal,
    overBudgetMinimum: advisedKcal > budgetKcal,
  };
}

/** Checks fractions proposed by the model; anything but "ok" means: use `fitPlate`. A proposal
 * that advises less than `fitPlate` would is refused too (`below_fit`, D53). */
export function validateAdvice(
  items: readonly PlateItem[],
  fractions: readonly number[],
  budgetKcal: number,
): AdviceCheck {
  if (fractions.length !== items.length) return "shape";
  if (!fractions.every((f) => PARAMS.portionSteps.includes(f))) return "not_a_step";
  const plate = items.map((item, i) => ({ item, fraction: fractions[i] ?? NaN }));
  const total = plate.reduce((sum, p) => sum + p.item.kcal * p.fraction, 0);
  if (total > budgetKcal) {
    const fit = fitPlate(items, budgetKcal);
    if (!fit.overBudgetMinimum || total !== fit.advisedKcal) return "over_budget";
  }
  if (plate.some((p) => p.fraction < (PARAMS.lowestStep[p.item.category] ?? 0))) {
    return "below_lowest_step";
  }
  const rank = (p: { item: PlateItem }) => PARAMS.reductionOrder.indexOf(p.item.category);
  const kept = plate.filter((p) => p.fraction === 1 && rank(p) >= 0);
  const left = plate.filter((p) => p.fraction === 0 && rank(p) >= 0);
  if (kept.some((k) => left.some((l) => rank(k) < rank(l)))) return "out_of_order";
  // D53: never less than the rule advises for the same plate and budget
  if (total < fitPlate(items, budgetKcal).advisedKcal) return "below_fit";
  return "ok";
}

/** Ways to make up for a day over target: a light walk tonight (up to 60 minutes), smaller
 * targets on the next days (at most 10% and 500 kcal a day, never under the minimum intake, at
 * most 3 days), or nothing. `existingKcal` holds the adjustments already on each next day
 * (negative): they count against the day's room, and a day without room ends the reductions
 * (f111). With a condition that allows no deficit only nothing is offered (f111). */
export function recovery(
  overKcal: number,
  targetKcal: number,
  weightKg10: number,
  minimumIntake: number,
  conditions: readonly HealthCondition[] = [],
  existingKcal: readonly number[] = [],
): Recovery {
  const result: Recovery = { tomorrowDelta: [], none: true };
  if (overKcal <= 0 || conditions.some((c) => PARAMS.noDeficitConditions.includes(c))) {
    return result;
  }
  const perMinute = PARAMS.exerciseFactor.walk.light * (weightKg10 / 10) / 60;
  const walk = Math.ceil(overKcal / perMinute / 5) * 5;
  if (walk <= PARAMS.maxWalkMinutes) result.walkMinutes = walk;
  const dayCap = Math.min(
    Math.floor(targetKcal * PARAMS.carryOverMaxPercent / 100),
    PARAMS.carryOverMaxKcal,
  );
  let left = overKcal;
  for (let day = 0; left > 0 && day < PARAMS.carryOverMaxDays; day++) {
    const there = existingKcal[day] ?? 0;
    const room = Math.min(dayCap + there, targetKcal + there - minimumIntake);
    if (room <= 0) break;
    const delta = Math.min(left, room);
    result.tomorrowDelta.push(-delta);
    left -= delta;
  }
  return result;
}

// ------------------------------------------------------------------------- progress

type PlanLine = Pick<Plan, "startDate" | "startWeightKg10" | "deficitKcal">;

function expectedKg10(plan: PlanLine, onDate: IsoDate): number {
  const days = daysBetween(plan.startDate, onDate);
  return plan.startWeightKg10 - plan.deficitKcal * days * 10 / PARAMS.kcalPerKg;
}

/** The weight the plan expects on `onDate`, in kilograms to one decimal. */
export function planLine(plan: PlanLine, onDate: IsoDate): number {
  return roundTo(expectedKg10(plan, onDate), 1) / 10;
}

/** Kilograms ahead of the plan line (negative: behind), in the direction of the goal. */
export function aheadKg(plan: PlanLine, weightKg10: number, onDate: IsoDate): number {
  const ahead = expectedKg10(plan, onDate) - weightKg10;
  return roundTo(plan.deficitKcal < 0 ? -ahead : ahead, 1) / 10;
}

export function exerciseKcal(
  kind: ExerciseKind,
  intensity: Intensity,
  minutes: number,
  weightKg10: number,
): number {
  return roundTo(PARAMS.exerciseFactor[kind][intensity] * (weightKg10 / 10) * minutes / 60, 10);
}

/** Portion adherence over the planned meals of a week, one entry per planned meal (four a day,
 * three in Ramadan mode: `PARAMS.plannedMeals`). */
export function adherence(meals: readonly PlannedMeal[]): Adherence {
  const tolerance = 100 + PARAMS.advisedTolerancePercent;
  const onPlan = meals.filter(({ eatenKcal, advisedKcal, budgetKcal }) =>
    eatenKcal !== null &&
    (advisedKcal !== null ? eatenKcal * 100 <= advisedKcal * tolerance : eatenKcal <= budgetKcal)
  ).length;
  const planned = meals.length;
  return { onPlan, planned, percent: planned === 0 ? 0 : roundTo(onPlan / planned * 100, 1) };
}

/** True when the two most recent fully logged days are both under 70% of the target or under the
 * minimum intake less 200 kcal, whichever is higher (D156; `minimumIntake` defaults to the lowest
 * minimum, the women's 1,200, so a day under 1,000 kcal always counts). */
export function underEating(
  days: readonly DayLog[],
  targetKcal: number,
  minimumIntake: number = PARAMS.minIntakeKcal.female,
): boolean {
  const line = Math.max(
    targetKcal * PARAMS.underEatingPercent / 100,
    minimumIntake - PARAMS.underEatingBelowMinimumKcal,
  );
  const recent = days
    .filter((d) => d.plannedMeals >= PARAMS.fullyLoggedMeals)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, PARAMS.underEatingDays);
  return recent.length === PARAMS.underEatingDays &&
    recent.every((d) => d.kcal < line);
}

/** One DayLog per date with a meal: its kcal (from `kcalByDate`, 0 when absent) and how many
 * planned meals it has (underEating, and the logged days of `guarantee`): on a fasting day, one
 * with a sahur or an iftar, the distinct sahur, iftar and evening snack logged (D80); on any other
 * day the distinct breakfast, lunch, snack and dinner. */
export function dayLogs(
  meals: readonly { local_date: IsoDate; slot: MealSlot }[],
  kcalByDate: ReadonlyMap<IsoDate, number>,
): DayLog[] {
  const slots = new Map<IsoDate, Set<MealSlot>>();
  for (const m of meals) {
    slots.set(m.local_date, (slots.get(m.local_date) ?? new Set()).add(m.slot));
  }
  return [...slots].map(([date, logged]) => {
    const fasting = logged.has("sahur") || logged.has("iftar");
    const planned = PARAMS.plannedMeals[fasting ? "ramadan" : "normal"];
    return {
      date,
      plannedMeals: [...logged].filter((s) => planned.includes(s)).length,
      kcal: kcalByDate.get(date) ?? 0,
    };
  });
}

/** What `guarantee` needs from day 1 (`startedOn`): the deficit of the plan in force, the latest
 * started on or before day 1 (on the same start date the later created; `plans` in the order they
 * were created), else the first plan; and the start weight, the last weigh-in on or before day 1,
 * else that plan's start weight. Null without a plan. */
export function guaranteeStart(
  plans: readonly Pick<Plan, "startDate" | "startWeightKg10" | "deficitKcal">[],
  weighIns: readonly WeighIn[],
  startedOn: IsoDate,
): { deficitKcal: number; startKg10: number } | null {
  let plan: (typeof plans)[number] | undefined;
  for (const p of plans) {
    if (p.startDate <= startedOn && (!plan || p.startDate >= plan.startDate)) plan = p;
  }
  plan ??= plans.reduce<(typeof plans)[number] | undefined>(
    (first, p) => (first && first.startDate <= p.startDate ? first : p),
    undefined,
  );
  if (!plan) return null;
  const start = latest(weighIns.filter((w) => w.date <= startedOn));
  return { deficitKcal: plan.deficitKcal, startKg10: start?.weightKg10 ?? plan.startWeightKg10 };
}

/** The result guarantee's standing (FR-183 to FR-185). `plan` is the plan in force on
 * `startedOn` and `startKg10` the start weight, both from `guaranteeStart`. */
export function guarantee(
  plan: Pick<Plan, "deficitKcal">,
  startedOn: IsoDate,
  startKg10: number,
  loggedDays: readonly Pick<DayLog, "date" | "plannedMeals">[],
  weighIns: readonly WeighIn[],
  today: IsoDate,
): Guarantee {
  const g = PARAMS.guarantee;
  const dayOf = (date: IsoDate) => daysBetween(startedOn, date) + 1;
  const day = dayOf(today);
  const lastDay = Math.min(day, g.days);
  const inPeriod = (date: IsoDate) => dayOf(date) >= 1 && dayOf(date) <= lastDay;

  const logged = new Set(
    loggedDays
      .filter((d) => inPeriod(d.date) && d.plannedMeals >= g.mealsPerLoggedDay)
      .map((d) => d.date),
  ).size;
  const weighed = weighIns.filter((w) => inPeriod(w.date)).map((w) => dayOf(w.date));
  const weeksWeighed = g.weeks.filter(([from, to]) => weighed.some((n) => n >= from && n <= to))
    .length;

  const last = latest(weighIns.filter((w) => dayOf(w.date) <= lastDay));
  const lastKg10 = last ? last.weightKg10 : startKg10;
  const direction = Math.sign(plan.deficitKcal); // 1 losing, -1 gaining, 0 keeping
  const change10 = direction === 0
    ? Math.abs(lastKg10 - startKg10)
    : (startKg10 - lastKg10) * direction;
  const predicted = Math.abs(plan.deficitKcal) * g.days / PARAMS.kcalPerKg;
  const thresholdKg = direction === 0 ? g.keepToleranceKg : roundTo(predicted / 2, 0.1);
  const threshold10 = Math.round(thresholdKg * 10);
  const onTrack = direction === 0 ? change10 <= threshold10 : change10 >= threshold10;
  const partDone = logged >= g.minLoggedDays && weeksWeighed === g.weeks.length;

  let status: GuaranteeStatus;
  if (day > g.claimUntilDay) status = "closed";
  else if (day < g.days) status = "running";
  else if (onTrack) status = "met";
  else status = partDone ? "claimable" : "not_eligible";

  return {
    status,
    day,
    loggedDays: logged,
    weeksWeighed,
    changeKg: change10 / 10,
    predictedKg: roundTo(predicted, 0.1),
    thresholdKg,
    onTrack,
    claimOpensInDays: Math.max(0, g.days - day),
    claimDaysLeft: Math.max(0, g.claimUntilDay - Math.max(day, g.days)),
  };
}

/** Consecutive days with a logged meal, ending today, or yesterday when today has none yet. */
export function streak(loggedDates: readonly IsoDate[], today: IsoDate): number {
  const logged = new Set(loggedDates);
  let date = logged.has(today) ? today : addDays(today, -1);
  let days = 0;
  while (logged.has(date)) {
    days += 1;
    date = addDays(date, -1);
  }
  return days;
}

// --------------------------------------------------------------------------- the look

export function season(date: IsoDate): Season {
  const month = Number(date.slice(5, 7));
  if (month >= 3 && month <= 5) return "spring";
  if (month >= 6 && month <= 8) return "summer";
  if (month >= 9 && month <= 11) return "autumn";
  return "winter";
}

/** The look of Today: the season by date with the city's weather, or the season the user picked
 * (then without weather). */
export function themeFor(
  date: IsoDate,
  weather: WeatherCondition | null,
  preference: Theme,
): ThemeChoice {
  return preference === "auto"
    ? { season: season(date), weather }
    : { season: preference, weather: null };
}

/** First version, to be finalised with the dietitian: five checks of 0, 1 or 2 points. Protein
 * and fibre are on track at 85% of their goal scaled by the share of the day's planned meals
 * logged (one point from 60%): the meal shares of the distinct `loggedSlots`, the Ramadan shares
 * on a day with an iftar or a sahur, at most 1 (f111: by calories eaten, a 400 kcal day scored 10).
 * Sugar and sodium under their limits; two or more vegetable or fruit items. The day detail's tip
 * names a check that did not earn its two points. */
export function healthChecks(
  day: DayTotals,
  plan: { targetKcal: number; proteinG: number },
  loggedSlots: readonly MealSlot[],
): HealthChecks {
  const h = PARAMS.health;
  const slots = new Set(loggedSlots);
  const shares = slots.has("iftar") || slots.has("sahur")
    ? PARAMS.ramadanShares
    : PARAMS.mealShares;
  const share = Math.min(1, [...slots].reduce((sum, s) => sum + (shares[s] ?? 0), 0) / 100);
  const points = (eaten: number, goal: number) => {
    const scaled = goal * share;
    if (eaten * 100 >= h.onTrackPercent * scaled) return 2;
    return eaten * 100 >= h.partialPercent * scaled ? 1 : 0;
  };
  return {
    protein: points(day.proteinG, plan.proteinG),
    fibre: points(day.fiberG, h.fibreGoalG),
    sugar: day.sugarG < h.sugarLimitG ? 2 : 0,
    sodium: day.sodiumMg < h.sodiumLimitMg ? 2 : 0,
    vegFruit: day.vegFruitItems >= h.minVegFruitItems ? 2 : 0,
  };
}

/** The health score out of 10: the sum of healthChecks. */
export function healthScore(
  day: DayTotals,
  plan: { targetKcal: number; proteinG: number },
  loggedSlots: readonly MealSlot[],
): number {
  return Object.values(healthChecks(day, plan, loggedSlots)).reduce((sum, p) => sum + p, 0);
}

/** The day's water goal in ml (FR-074): 2,000, and 500 more when the day's high is 30 °C or more;
 * `highC` is null while the city's weather is not known. */
export function waterGoal(highC: number | null): number {
  return PARAMS.waterGoalMl +
    (highC !== null && highC >= PARAMS.hotDayHighC ? PARAMS.hotDayExtraMl : 0);
}
