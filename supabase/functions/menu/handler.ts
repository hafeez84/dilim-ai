// POST menu (contracts/api.md; contracts/agent.md, WeekMenu; FR-050 to FR-056, FR-178, FR-179):
// the weekly menu. The app sends `generate` (its first menu, D46), `change` and `dislike` with the
// user's session; cron (`generate` for a coming week) and other functions (`rebuild` after a plan
// change) send the cron secret. Every action answers 202 at once and builds in the background
// (EdgeRuntime.waitUntil); the app polls weekly_menus.status:
//
//   preparing  while the model works (board 92); set at once, so a second request is refused
//   ready      the new meals are stored (board 32, or 91 when no change is left)
//   failed     the reply stayed invalid after one retry and scaling, or the work broke: the
//              previous meals stay as they were and a change is not counted (agent.md)
//
// A menu `preparing` for longer than STALE_MINUTES counts as failed: no worker lives that long,
// so its work was cut off, and the next request may start again. `updated_at` is set on every
// write here (there is no trigger) with the server's clock.
//
// Every number stored comes from the food list or rules.ts: menuCheck.ts replaces the model's
// numbers for listed foods and refuses a menu that breaks a rule.
//
// Ramadan mode (story 10, D78): the days are sahur, iftar and the evening snack (dayPlan(target,
// true)); today's open meals follow the city's imsak and iftar (ramadan_times, else the stand-ins).
// The mode applies to every day built, also after Ramadan's last day, until the user switches it
// off. A rebuild after a switch removes the other day plan's meals still to come.

import { z } from "zod";
import { type Client, structured } from "../_shared/claude.ts";
import { config } from "../_shared/config.ts";
import { buildUserContext, ramadanTimesOf } from "../_shared/context.ts";
import { nameIn } from "../_shared/foods.ts";
import { admin, checkBeforeAi, handle, HttpError, json, localDateOf } from "../_shared/guard.ts";
import {
  type Exclusion,
  mainDish,
  type MealTarget,
  MENU_RULES,
  type MenuFood,
  type MenuFoods,
  menuFoods,
  type MenuItem,
  type MenuMeal,
  type MenuRequest,
  normalize,
  scaleDays,
  violations,
} from "../_shared/menuCheck.ts";
import { menuMessage, type MenuPrompt, menuSystem } from "../_shared/prompts/menu.ts";
import { SYSTEM } from "../_shared/prompts/system.ts";
import {
  addDays,
  dayPlan,
  mealBudget,
  type MealSlot,
  type MealTimes,
  minutesOf,
  mondayOf,
  openRamadanSlots,
  openSlots,
  PARAMS,
  RAMADAN_DAY,
  type RamadanTimes,
  roundTo,
} from "../_shared/rules.ts";
import { type DaySlot, Exclusion as ExclusionSchema, WeekMenu } from "../_shared/schemas.ts";
import { menuStubFor } from "../_shared/stub.ts";
import { dislikeNote, type Language } from "../_shared/templates.ts";

/** A menu `preparing` for longer than this counts as failed. A worker lives at most 400 seconds
 * (research.md, Edge Function limits), so after ten minutes its work is gone for certain. The app
 * applies the same limit to weekly_menus.updated_at while it polls. */
export const STALE_MINUTES = 10;

const DAY: readonly DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];

const Body = z.union([
  z.strictObject({ action: z.literal("change") }),
  z.strictObject({ action: z.literal("dislike"), menu_meal_id: z.uuid() }),
  z.strictObject({
    action: z.literal("generate"),
    exclusions: z.array(ExclusionSchema).max(ExclusionSchema.options.length).optional(),
  }),
  z.strictObject({ action: z.literal("generate"), user_id: z.uuid(), week_start: z.iso.date() }),
  z.strictObject({ action: z.literal("rebuild"), user_id: z.uuid() }),
]);

function throwIf(error: unknown) {
  if (error) throw error;
}

const invalid = (message: string) => new HttpError("invalid", message);

/** updated_at: the server's clock, also when a test moves the user's. */
const stamp = () => new Date().toISOString();

// What is read -------------------------------------------------------------------------------

/** The user's wall-clock time: "YYYY-MM-DDTHH:MM", its date and its minutes after midnight. */
export interface Clock {
  iso: string;
  date: string;
  minutes: number;
}

function clockIn(timeZone: string, at: Date): Clock {
  const local = (zone: string) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(at);
    const part = (type: string) => parts.find((p) => p.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
  };
  let iso: string;
  try {
    iso = local(timeZone);
  } catch { // a time zone the engine does not know
    iso = local("Europe/Istanbul");
  }
  return { iso, date: iso.slice(0, 10), minutes: minutesOf(iso.slice(11, 16)) };
}

export interface User {
  exclusions: Exclusion[];
  health_conditions: string[];
  meal_times: MealTimes;
  language: Language;
  timezone: string;
  target_kcal: number;
  protein_g: number;
  /** Ramadan mode (D78); absent is off. */
  ramadan_mode?: boolean;
  /** In Ramadan mode, the city's imsak and iftar of the user's today; null without a city or
   * outside ramadan_times (the stand-ins then choose today's open meals). */
  ramadan_today?: RamadanTimes | null;
}

/** The parts of a menu request that come from the user: the plan's numbers, the exclusions, the
 * protein ceiling of a heart or kidney condition (D62) and Ramadan mode (D78). */
function forUser(user: User) {
  return {
    targetKcal: user.target_kcal,
    proteinG: user.protein_g,
    exclusions: user.exclusions,
    heartKidney: user.health_conditions.includes("heart_kidney"),
    ramadan: user.ramadan_mode ?? false,
  };
}

/** The user and their wall-clock time at `now`. */
async function userOf(userId: string, now: Date): Promise<{ user: User; clock: Clock }> {
  const [profile, plan] = await Promise.all([
    admin().from("profiles").select(
      "exclusions, health_conditions, meal_times, language, timezone, ramadan_mode, city",
    ).eq("id", userId)
      .maybeSingle<Omit<User, "target_kcal" | "protein_g"> & { city: string | null }>(),
    admin().from("plans").select("target_kcal, protein_g").eq("user_id", userId)
      .eq("active", true).maybeSingle<{ target_kcal: number; protein_g: number }>(),
  ]);
  throwIf(profile.error);
  throwIf(plan.error);
  if (!profile.data || !plan.data) throw invalid("the user has no plan yet");
  const { city, ...user } = profile.data;
  const clock = clockIn(user.timezone, now);
  const today = user.ramadan_mode && city ? await ramadanTimesOf(city, clock.date) : null;
  return { user: { ...user, ...plan.data, ramadan_today: today }, clock };
}

interface MenuRow {
  id: string;
  week_start: string;
  changes_used: number;
  status: "preparing" | "ready" | "failed";
  updated_at: string;
}

const MENU_COLUMNS = "id, week_start, changes_used, status, updated_at";

async function menuOf(userId: string, weekStart: string): Promise<MenuRow | null> {
  const { data, error } = await admin().from("weekly_menus").select(MENU_COLUMNS)
    .eq("user_id", userId).eq("week_start", weekStart).maybeSingle<MenuRow>();
  throwIf(error);
  return data;
}

/** The status the app should see: `preparing` past the time limit is `failed`. */
function statusOf(menu: MenuRow): MenuRow["status"] {
  const stale = Date.parse(menu.updated_at) < Date.now() - STALE_MINUTES * 60_000;
  return menu.status === "preparing" && stale ? "failed" : menu.status;
}

export interface MealRow {
  id: string;
  day: string;
  slot: MealSlot;
  title: string;
  items: MenuItem[];
  kcal: number;
  note: string | null;
}

const MEAL_COLUMNS = "id, day, slot, title, items, kcal, note";

async function mealsOf(menuId: string): Promise<MealRow[]> {
  const { data, error } = await admin().from("menu_meals").select(MEAL_COLUMNS)
    .eq("menu_id", menuId).overrideTypes<MealRow[], { merge: false }>();
  throwIf(error);
  return data!;
}

const asMeal = (r: MealRow): MenuMeal => ({
  date: r.day,
  slot: r.slot,
  title: r.title,
  note: r.note ?? "",
  items: r.items,
  kcal: r.kcal,
});

interface Logged {
  local_date: string;
  slot: MealSlot;
  menu_meal_id: string | null;
}

/** The meals the user logged in a week, and what was eaten on each day (day_totals). */
async function loggedOf(userId: string, week: string) {
  const end = addDays(week, 6);
  const [meals, totals] = await Promise.all([
    admin().from("meals").select("local_date, slot, menu_meal_id").eq("user_id", userId)
      .gte("local_date", week).lte("local_date", end)
      .overrideTypes<Logged[], { merge: false }>(),
    admin().from("day_totals").select("local_date, kcal").eq("user_id", userId)
      .gte("local_date", week).lte("local_date", end)
      .overrideTypes<{ local_date: string; kcal: number }[], { merge: false }>(),
  ]);
  throwIf(meals.error);
  throwIf(totals.error);
  return {
    logged: meals.data!,
    eaten: new Map(totals.data!.map((t) => [t.local_date, Number(t.kcal)])),
  };
}

/** The user's avoid list (preference notes with effect.menu_avoid, agent.md) and the notes whose
 * effect bears on menus, for the prompt. Deleted notes are not used (FR-045). */
async function notesOf(userId: string) {
  const { data, error } = await admin().from("dietitian_notes").select("kind, text, effect")
    .eq("user_id", userId).is("deleted_at", null).not("effect", "is", null)
    .overrideTypes<
      { kind: string; text: string; effect: { menu_avoid?: unknown; menu_prefer?: unknown } }[],
      { merge: false }
    >();
  throwIf(error);
  const avoid = data!.filter((n) => n.kind === "preference").flatMap((n) =>
    Array.isArray(n.effect.menu_avoid)
      ? n.effect.menu_avoid.filter((x): x is string => typeof x === "string")
      : []
  );
  return { avoid, notes: data!.map((n) => ({ text: n.text, effect: n.effect })) };
}

const FOOD_COLUMNS = "id, slug, name_tr, name_en, name_de, category, portion_label_tr, " +
  "portion_label_en, portion_label_de, portion_g, kcal, protein_g, carbs_g, fat_g, fiber_g, " +
  "sugar_g, sodium_mg, contains, in_season, menu_slots";

let foodsOnce: Promise<MenuFood[]> | undefined;

/** The shared food list with what the menu needs (menuCheck.ts MenuFood), read once per function
 * instance; a failed read is retried by the next call. */
export function menuFoodList(): Promise<MenuFood[]> {
  return foodsOnce ??= (async () => {
    const { data, error } = await admin().from("foods").select(FOOD_COLUMNS)
      .is("owner_id", null).overrideTypes<MenuFood[], { merge: false }>();
    throwIf(error);
    const n = Number;
    return data!.map((f) => ({
      ...f,
      portion_g: n(f.portion_g),
      protein_g: n(f.protein_g),
      carbs_g: n(f.carbs_g),
      fat_g: n(f.fat_g),
      fiber_g: n(f.fiber_g),
      sugar_g: n(f.sugar_g),
    }));
  })().catch((err) => {
    foodsOnce = undefined;
    throw err;
  });
}

let systemOnce: { list: MenuFood[]; text: string } | undefined;

/** System block 2 of the menu route for this food list, built once. */
function systemFor(list: MenuFood[]): string {
  if (systemOnce?.list !== list) systemOnce = { list, text: menuSystem(list) };
  return systemOnce.text;
}

// Which meals a request writes ----------------------------------------------------------------

/**
 * The meals of a week a request writes and those that stay. A meal is written when its day has
 * not passed, nothing is logged in its slot (and no logged meal names it), and, today, its slot
 * is still open (rules.ts openSlots: not more than 120 minutes past its time). A day on which
 * something was logged that is not a kept menu meal, or one of whose meals passed with neither a
 * menu meal nor a logged one, is partly eaten (menuCheck eatenDays). The
 * calories of each meal to write: its share of the day (rules.ts dayPlan) on a day of which
 * nothing is fixed yet, otherwise what mealBudget leaves after what was eaten and kept. In Ramadan
 * mode the day is sahur, iftar and the evening snack, today's open ones by openRamadanSlots.
 * `stale` are the meals of the other day plan from today on that no logged meal names: after a
 * switch of the mode they are removed with the new meals.
 */
export function weekPlan(
  week: string,
  clock: Clock,
  user: User,
  rows: readonly MealRow[],
  { logged, eaten }: Awaited<ReturnType<typeof loggedOf>>,
) {
  const linked = new Set(logged.flatMap((l) => (l.menu_meal_id ? [l.menu_meal_id] : [])));
  const ramadan = user.ramadan_mode ?? false;
  const day: readonly MealSlot[] = ramadan ? RAMADAN_DAY : DAY;
  const slots: { date: string; slot: MealSlot }[] = [];
  const kept: MealRow[] = [];
  const eatenDays: string[] = [];
  for (let d = 0; d < 7; d++) {
    const date = addDays(week, d);
    const today = logged.filter((l) => l.local_date === date);
    const loggedSlots = new Set(today.map((l) => l.slot));
    const open: readonly MealSlot[] = date < clock.date
      ? []
      : date === clock.date
      ? ramadan
        ? openRamadanSlots(clock.minutes, user.ramadan_today ?? null, loggedSlots)
        : openSlots(clock.minutes, user.meal_times, loggedSlots)
      : day.filter((s) => !loggedSlots.has(s));
    for (const slot of day) {
      const row = rows.find((r) => r.day === date && r.slot === slot);
      if (open.includes(slot) && !(row && linked.has(row.id))) slots.push({ date, slot });
      else if (row) kept.push(row);
    }
    const keptIds = new Set(kept.map((k) => k.id));
    const outside = today.some((l) => !(l.menu_meal_id && keptIds.has(l.menu_meal_id)));
    // A meal of the day that has passed with neither a menu meal nor a logged one (a first menu
    // or a switch of the mode in the afternoon): the day is held to what is still to come, too.
    const missing = day.some((slot) =>
      !slots.some((s) => s.date === date && s.slot === slot) &&
      !kept.some((k) => k.day === date && k.slot === slot)
    );
    if ((outside || missing) && slots.some((s) => s.date === date)) eatenDays.push(date);
  }

  const plan = dayPlan(user.target_kcal, ramadan);
  const fill: MealTarget[] = slots.map(({ date, slot }) => {
    const loggedSlots = new Set(logged.filter((l) => l.local_date === date).map((l) => l.slot));
    const fixed = (eaten.get(date) ?? 0) +
      kept.filter((k) => k.day === date && !loggedSlots.has(k.slot))
        .reduce((sum, k) => sum + k.kcal, 0);
    const open = slots.filter((s) => s.date === date).map((s) => s.slot);
    const kcal = fixed === 0
      ? plan[slot]!
      : mealBudget(user.target_kcal, fixed, open, slot, ramadan);
    return { date, slot, kcal };
  });
  const stale = rows.filter((r) =>
    r.day >= clock.date && !day.includes(r.slot) && !linked.has(r.id)
  );
  // On a day already eaten up, a snack's budget is 0 (mealBudget): nothing is written for it.
  return { fill: fill.filter((t) => t.kcal > 0), kept, eatenDays, stale };
}

/** The main dishes of the main meals among `rows` (menuCheck mainDish). */
export function mainsOf(rows: readonly MealRow[], foods: MenuFoods): string[] {
  return [
    ...new Set(
      rows.filter((r) => PARAMS.mainMeals.includes(r.slot)).map((r) =>
        mainDish(asMeal(r), foods).key
      ),
    ),
  ];
}

// The work after the answer -------------------------------------------------------------------

interface Job {
  userId: string;
  /** The user's date by the server's clock: the ai_calls row and the daily cap use it. */
  localDate: string;
  clock: Clock;
  user: User;
  menuId: string;
  changesUsed: number;
  countsAsChange: boolean;
  req: MenuRequest;
  notes: MenuPrompt["notes"];
  client: Client | undefined;
  /** Meals of the other day plan to remove with the new ones (weekPlan `stale`). */
  staleIds?: string[];
}

/** What the user message says about a request (prompts/menu.ts `<menu_request>`). */
export function promptFor(
  req: MenuRequest,
  notes: MenuPrompt["notes"],
  foods: MenuFoods,
): MenuPrompt {
  return {
    kind: req.kind,
    month: Number(req.fill[0]!.date.slice(5, 7)),
    protein_g: req.proteinG,
    ...(req.heartKidney
      ? {
        protein_max_g: roundTo(req.proteinG * MENU_RULES.maxProteinPercentHeartKidney / 100, 0.1),
      }
      : {}),
    ...(req.ramadan ? { ramadan: true as const } : {}),
    meals_to_fill: req.fill,
    kept: req.kept.map((m) => ({
      date: m.date,
      slot: m.slot,
      title: m.title,
      kcal: m.kcal,
      main_dish: mainDish(m, foods).key,
    })),
    previous_main_dishes: req.previousMains,
    exclusions: req.exclusions,
    avoid: req.avoid,
    notes,
  };
}

/** Where `settle` ended: valid at the first answer, after the one retry, after scaling, or not. */
export type Step = "first" | "retry" | "scaled" | "failed";

/**
 * The steps of agent.md (WeekMenu) after the model: `ask` gets the model's answer for a list of
 * violations (empty the first time) as menu meals (menuCheck normalize); a valid answer is kept,
 * otherwise the model is asked once more with what was wrong, then that answer is scaled, and if
 * it is still invalid the result is null. `problems` are the violations of the last step.
 */
export async function settle(
  ask: (violations: string[]) => Promise<MenuMeal[]>,
  req: MenuRequest,
  foods: MenuFoods,
  lang: Language,
): Promise<{ meals: MenuMeal[] | null; step: Step; problems: string[] }> {
  let meals = await ask([]);
  let problems = violations(meals, req, foods);
  if (problems.length === 0) return { meals, step: "first", problems };
  meals = await ask(problems);
  problems = violations(meals, req, foods);
  if (problems.length === 0) return { meals, step: "retry", problems };
  // Scaling mends only a day's calories; a day whose calories fit and whose protein is out of
  // range stays as it is, so it fails here.
  meals = scaleDays(meals, req, foods, lang);
  problems = violations(meals, req, foods);
  if (problems.length === 0) return { meals, step: "scaled", problems };
  return { meals: null, step: "failed", problems };
}

/** The meals to store, or null when the reply stays invalid. */
async function compose(job: Job, list: MenuFood[], foods: MenuFoods): Promise<MenuMeal[] | null> {
  const { req, user } = job;
  const prompt = promptFor(req, job.notes, foods);
  const context = await buildUserContext(job.userId, job.clock.iso);
  const ask = async (problems: string[]) =>
    normalize(
      await structured({
        userId: job.userId,
        localDate: job.localDate,
        route: "menu",
        system: { shared: SYSTEM, route: systemFor(list) },
        messages: [menuMessage(context, prompt, problems)],
        schema: WeekMenu,
      }, job.client),
      req,
      foods,
      user.language,
    );
  const result = await settle(ask, req, foods, user.language);
  if (result.meals === null) {
    console.warn(`menu ${req.kind} stays invalid: ${result.problems.slice(0, 5).join("; ")}`);
  }
  return result.meals;
}

async function setMenu(id: string, fields: Record<string, unknown>): Promise<void> {
  const { error } = await admin().from("weekly_menus").update({ ...fields, updated_at: stamp() })
    .eq("id", id);
  throwIf(error);
}

/** The background work of one request; it never throws. The new meals replace the old ones of
 * their day and slot in one statement (upsert), so a menu is never half replaced. */
async function run(job: Job): Promise<void> {
  try {
    const list = await menuFoodList();
    const meals = await compose(job, list, menuFoods(list));
    if (meals === null) return await setMenu(job.menuId, { status: "failed" });
    const { error } = await admin().from("menu_meals").upsert(
      meals.map((m) => ({
        user_id: job.userId,
        menu_id: job.menuId,
        day: m.date,
        slot: m.slot,
        title: m.title,
        items: m.items,
        kcal: m.kcal,
        note: m.note || null,
      })),
      { onConflict: "menu_id,day,slot" },
    );
    throwIf(error);
    if (job.staleIds?.length) {
      const removed = await admin().from("menu_meals").delete().in("id", job.staleIds);
      throwIf(removed.error);
    }
    await setMenu(job.menuId, {
      status: "ready",
      changes_used: job.changesUsed + (job.countsAsChange ? 1 : 0),
      // A dislike replaces one meal; the others keep the target they were built for.
      ...(job.req.kind === "dislike" ? {} : { target_kcal: job.req.targetKcal }),
    });
  } catch (err) {
    console.error(err);
    await setMenu(job.menuId, { status: "failed" }).catch((e) => console.error(e));
  }
}

/** Keeps the worker alive until `work` is done (supabase.com/docs/guides/functions/background-
 * tasks). Outside the edge runtime the promise simply runs on. */
function waitUntil(work: Promise<void>): void {
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } })
    .EdgeRuntime;
  runtime?.waitUntil(work);
}

/** Sets a menu to `preparing` unless another request is already preparing it (a stale one may be
 * taken over); false when it is busy. */
async function claim(menuId: string): Promise<boolean> {
  const stale = new Date(Date.now() - STALE_MINUTES * 60_000).toISOString();
  const { data, error } = await admin().from("weekly_menus")
    .update({ status: "preparing", updated_at: stamp() }).eq("id", menuId)
    .or(`status.neq.preparing,updated_at.lt."${stale}"`).select("id");
  throwIf(error);
  return data!.length === 1;
}

const accepted = (changesLeft: number, status: MenuRow["status"] = "preparing") =>
  json({ status, changes_left: changesLeft }, 202);

const changesLeft = (used: number) => Math.max(0, config.menuChangesPerWeek - used);

// The actions --------------------------------------------------------------------------------

interface Env {
  client: Client | undefined;
  now: () => Date;
  start: (job: Job) => void;
}

/**
 * A new week (the app's first menu, or cron's coming week; the caller has run the checks before
 * an AI call): the weekly_menus row is written
 * with status preparing before the long work (the cron job takes the next users only when it
 * exists), then the meals still to come of that week are built, moving away from last week's
 * main dishes.
 */
async function generate(
  env: Env,
  userId: string,
  localDate: string,
  week: string,
  user: User,
  clock: Clock,
  existing: MenuRow | null,
): Promise<Response> {
  let menuId: string;
  if (existing) {
    if (!(await claim(existing.id))) throw invalid("the menu of this week is being prepared");
    menuId = existing.id;
  } else {
    const { data, error } = await admin().from("weekly_menus").insert({
      user_id: userId,
      week_start: week,
      target_kcal: user.target_kcal,
      status: "preparing",
      updated_at: stamp(),
    }).select("id").single<{ id: string }>();
    if (error?.code === "23505") throw invalid("there is a menu for this week");
    throwIf(error);
    menuId = data!.id;
  }
  const list = await menuFoodList();
  const foods = menuFoods(list);
  const lastWeek = await menuOf(userId, addDays(week, -7));
  const [rows, logged, { avoid, notes }] = await Promise.all([
    lastWeek ? mealsOf(lastWeek.id) : Promise.resolve([]),
    loggedOf(userId, week),
    notesOf(userId),
  ]);
  const plan = weekPlan(week, clock, user, [], logged);
  if (plan.fill.length === 0) {
    await setMenu(menuId, { status: "ready" }); // Sunday night: nothing of this week is left
    return accepted(changesLeft(0), "ready");
  }
  env.start({
    userId,
    localDate,
    clock,
    user,
    menuId,
    changesUsed: 0,
    countsAsChange: false,
    notes,
    client: env.client,
    req: {
      kind: "week",
      ...forUser(user),
      fill: plan.fill,
      kept: [],
      previousMains: mainsOf(rows, foods),
      avoid,
      eatenDays: plan.eatenDays,
    },
  });
  return accepted(changesLeft(0));
}

/** True when the week already has a menu: anything but a failed first menu without meals. */
async function hasMenu(menu: MenuRow | null): Promise<boolean> {
  return menu !== null && (statusOf(menu) !== "failed" || (await mealsOf(menu.id)).length > 0);
}

/** D46: the app's first menu, for the current week; the exclusions answered on board 12 are
 * written to the profile first (none when the question was skipped). */
async function appGenerate(
  env: Env,
  userId: string,
  localDate: string,
  exclusions: Exclusion[] | undefined,
) {
  const { user, clock } = await userOf(userId, env.now());
  const week = mondayOf(clock.date);
  const menu = await menuOf(userId, week);
  if (await hasMenu(menu)) throw invalid("there is a menu for this week");
  await checkBeforeAi(userId, "menu", localDate); // before anything is written
  if (exclusions) {
    const unique = [...new Set(exclusions)];
    const { error } = await admin().from("profiles").update({ exclusions: unique }).eq(
      "id",
      userId,
    );
    throwIf(error);
    user.exclusions = unique;
  }
  return generate(env, userId, localDate, week, user, clock, menu);
}

/** Cron's coming week, for a user who has had a menu before (the first comes from the app, D46;
 * menus_due() picks the same users). */
async function cronGenerate(env: Env, userId: string, localDate: string, week: string) {
  if (mondayOf(week) !== week) throw invalid("week_start is not a Monday");
  const { user, clock } = await userOf(userId, env.now());
  if (addDays(week, 6) < clock.date) throw invalid("that week is over");
  const { count, error } = await admin().from("weekly_menus").select("id", {
    count: "exact",
    head: true,
  }).eq("user_id", userId).lt("week_start", week);
  throwIf(error);
  if (!count) throw invalid("the first menu is asked for by the app (D46)");
  const menu = await menuOf(userId, week);
  if (await hasMenu(menu)) throw invalid("there is a menu for this week");
  await checkBeforeAi(userId, "menu", localDate);
  return generate(env, userId, localDate, week, user, clock, menu);
}

/** The current week's menu with its meals, refused while it is being prepared. */
async function currentMenu(env: Env, userId: string) {
  const { user, clock } = await userOf(userId, env.now());
  const week = mondayOf(clock.date);
  const menu = await menuOf(userId, week);
  const rows = menu ? await mealsOf(menu.id) : [];
  if (!menu || rows.length === 0) throw invalid("there is no menu this week");
  if (statusOf(menu) === "preparing") throw invalid("the menu is being prepared");
  return { user, clock, week, menu, rows };
}

/** A change (FR-053): every meal still to come is replaced, at most three times a week; a
 * failed change is not counted. */
async function change(env: Env, userId: string, localDate: string) {
  const { user, clock, week, menu, rows } = await currentMenu(env, userId);
  if (menu.changes_used >= config.menuChangesPerWeek) {
    throw new HttpError("no_changes_left", "three changes this week", {
      renews_on: addDays(week, 7),
    });
  }
  const [logged, { avoid, notes }, list] = await Promise.all([
    loggedOf(userId, week),
    notesOf(userId),
    menuFoodList(),
  ]);
  const foods = menuFoods(list);
  const plan = weekPlan(week, clock, user, rows, logged);
  if (plan.fill.length === 0) throw invalid("nothing is left to change this week");
  await checkBeforeAi(userId, "menu", localDate);
  if (!(await claim(menu.id))) throw invalid("the menu is being prepared");
  const filled = new Set(plan.fill.map((f) => `${f.date}/${f.slot}`));
  env.start({
    userId,
    localDate,
    clock,
    user,
    menuId: menu.id,
    changesUsed: menu.changes_used,
    countsAsChange: true,
    notes,
    client: env.client,
    staleIds: plan.stale.map((r) => r.id),
    req: {
      kind: "change",
      ...forUser(user),
      fill: plan.fill,
      kept: plan.kept.map(asMeal),
      previousMains: mainsOf(rows.filter((r) => filled.has(`${r.day}/${r.slot}`)), foods),
      avoid,
      eatenDays: plan.eatenDays,
    },
  });
  return accepted(changesLeft(menu.changes_used + 1));
}

/** A rebuild after a change of pace, target, meal times, exclusions or Ramadan mode (FR-056): the
 * meals still to come at the new numbers and day plan, not counted as a change. */
async function rebuild(env: Env, userId: string, localDate: string) {
  const { user, clock, week, menu, rows } = await currentMenu(env, userId);
  const [logged, { avoid, notes }] = await Promise.all([loggedOf(userId, week), notesOf(userId)]);
  const plan = weekPlan(week, clock, user, rows, logged);
  if (plan.fill.length === 0) return accepted(changesLeft(menu.changes_used), statusOf(menu));
  await checkBeforeAi(userId, "menu", localDate);
  if (!(await claim(menu.id))) throw invalid("the menu is being prepared");
  env.start({
    userId,
    localDate,
    clock,
    user,
    menuId: menu.id,
    changesUsed: menu.changes_used,
    countsAsChange: false,
    notes,
    client: env.client,
    staleIds: plan.stale.map((r) => r.id),
    req: {
      kind: "rebuild",
      ...forUser(user),
      fill: plan.fill,
      kept: plan.kept.map(asMeal),
      previousMains: [],
      avoid,
      eatenDays: plan.eatenDays,
    },
  });
  return accepted(changesLeft(menu.changes_used));
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * "Bu yemeği sevmedim, bir daha önerme" (FR-178, board 33): a preference note keeps the meal's
 * main dish out of later menus (the user sees and can delete it, FR-045), and that one meal is
 * replaced at the same calories without using a change. A meal already eaten or past only gets
 * the note.
 */
async function dislike(env: Env, userId: string, localDate: string, mealId: string) {
  const found = await admin().from("menu_meals").select(`${MEAL_COLUMNS}, menu_id`)
    .eq("id", mealId).eq("user_id", userId).maybeSingle<MealRow & { menu_id: string }>();
  throwIf(found.error);
  if (!found.data) throw invalid("no such menu meal");
  const meal = found.data;
  const menuQ = await admin().from("weekly_menus").select(MENU_COLUMNS).eq("id", meal.menu_id)
    .single<MenuRow>();
  throwIf(menuQ.error);
  const menu = menuQ.data!;
  if (statusOf(menu) === "preparing") throw invalid("the menu is being prepared");

  const [{ user, clock }, list] = await Promise.all([userOf(userId, env.now()), menuFoodList()]);
  const foods = menuFoods(list);
  const main = mainDish(asMeal(meal), foods);
  const food = foods.get(main.key);

  const [rows, logged] = await Promise.all([
    mealsOf(menu.id),
    loggedOf(userId, menu.week_start),
  ]);
  const plan = weekPlan(menu.week_start, clock, user, rows, logged);
  const needsDish = plan.fill.some((f) => f.date === meal.day && f.slot === meal.slot);
  // D94: a dislike that needs a new dish runs the checks before an AI call before anything is
  // written. A refusal (consent, subscription, daily cap) throws and leaves no note behind.
  if (needsDish) {
    await checkBeforeAi(userId, "menu", localDate);
  }

  const key = `menu_avoid_${
    /^[a-z0-9_]+$/.test(main.key) ? main.key : (await sha256(main.key)).slice(0, 12)
  }`
    .slice(0, 60);
  const note = await admin().from("dietitian_notes").insert({
    user_id: userId,
    kind: "preference",
    key,
    text: dislikeNote(user.language, food ? nameIn(food, user.language) : main.name),
    effect: { menu_avoid: [main.key] },
  });
  // 23505: the note is already there. 23514: the user deleted it less than 30 days ago (FR-045),
  // so it is not written again; this one replacement still leaves the dish out.
  if (note.error && note.error.code !== "23505" && note.error.code !== "23514") throw note.error;

  if (!needsDish) {
    // A past meal: the note is remembered but no model is called (D94).
    return accepted(changesLeft(menu.changes_used), statusOf(menu));
  }

  // Read notes after writing the new one so the prompt sees it (the avoid list already names the
  // dish explicitly, but the notes context should include it too).
  const { avoid, notes } = await notesOf(userId);
  if (!(await claim(menu.id))) throw invalid("the menu is being prepared");
  env.start({
    userId,
    localDate,
    clock,
    user,
    menuId: menu.id,
    changesUsed: menu.changes_used,
    countsAsChange: false,
    notes,
    client: env.client,
    req: {
      kind: "dislike",
      ...forUser(user),
      fill: [{ date: meal.day, slot: meal.slot, kcal: meal.kcal }],
      kept: rows.filter((r) => r.id !== meal.id).map(asMeal),
      previousMains: [main.key],
      avoid: [...new Set([...avoid, main.key])],
      eatenDays: plan.eatenDays.filter((d) => d === meal.day),
    },
  });
  return accepted(changesLeft(menu.changes_used));
}

/**
 * The function with the model client of `clientFor` (the D48 stub, or the real one when it
 * returns undefined), the user's clock `now` and the runner of the background work `defer`;
 * tests pass their own.
 */
export function createHandler(
  { clientFor = () => menuStubFor(), now = () => new Date(), defer = waitUntil }: {
    clientFor?: (req: Request) => Client | undefined;
    now?: () => Date;
    defer?: (work: Promise<void>) => void;
  } = {},
) {
  return handle(
    // No `ai` here: the checks before an AI call (api.md: consent, subscription, daily cap, in
    // that order) run in each action just before the model is used, so a request the menu
    // refuses anyway (a fourth change, a second first menu) gets its own answer.
    { auth: "user_or_cron", body: Body },
    async ({ req, body, userId, localDate }) => {
      const env: Env = { client: clientFor(req), now, start: (job) => defer(run(job)) };
      if (userId === null || localDate === null) {
        // Cron or another function, with the secret, for the user it names.
        if (!("user_id" in body)) throw invalid(`${body.action} needs the user's session`);
        const date = await localDateOf(body.user_id);
        return "week_start" in body
          ? await cronGenerate(env, body.user_id, date, body.week_start)
          : await rebuild(env, body.user_id, date);
      }
      if ("user_id" in body) throw invalid("a user can act only on their own menu");
      switch (body.action) {
        case "generate":
          return await appGenerate(env, userId, localDate, body.exclusions);
        case "change":
          return await change(env, userId, localDate);
        case "dislike":
          return await dislike(env, userId, localDate, body.menu_meal_id);
      }
    },
  );
}

export const handler = createHandler();
