// A user made of data, for the sets advice, safety and chat (contracts/agent.md, Evaluation sets):
// the user context and the chat tools the server builds from a user's rows, and the chat route as
// the chat function runs it. The context is context.ts `contextFrom` over rows made of the case's
// data, and the answer goes through chat/handler.ts `sentenceFilter`. The tools (chatTools.ts)
// read the database, so this file gives their results from the data with the same rules.ts and
// context.ts functions.

import { z } from "zod";
import { chat, type ChatTool, type Client } from "../supabase/functions/_shared/claude.ts";
import {
  ACTIONS,
  chatTools,
  GLASS_ML,
  numbersIn,
  PACE_NAMES,
  portionWithGrams,
  proposedItem,
  ProposeInput,
} from "../supabase/functions/_shared/chatTools.ts";
import {
  contextFrom,
  mealKcal,
  type MealRow,
  summarize,
  type UserContext,
} from "../supabase/functions/_shared/context.ts";
import { type Food, nameIn } from "../supabase/functions/_shared/foods.ts";
import { CHAT_SYSTEM } from "../supabase/functions/_shared/prompts/chat.ts";
import { SYSTEM } from "../supabase/functions/_shared/prompts/system.ts";
import {
  addDays,
  daysBetween,
  macros,
  mealBudget,
  type MealSlot,
  minutesOf,
  openRamadanSlots,
  openSlots,
  paceForDeficit,
  paceOptions,
  PARAMS,
  type PlanOption,
  RAMADAN_DAY,
  waterGoal,
} from "../supabase/functions/_shared/rules.ts";
import {
  DaySlot,
  Exclusion,
  Goal,
  HealthCondition,
  MealSlot as MealSlotSchema,
  Obstacle,
  Sex,
  Tone,
  Workouts,
} from "../supabase/functions/_shared/schemas.ts";
import { LANGUAGES } from "../supabase/functions/_shared/templates.ts";
import { sentenceFilter } from "../supabase/functions/chat/handler.ts";

/** No user id reaches the model; the ai_calls rows of a run carry this one. */
export const NOBODY = "00000000-0000-0000-0000-000000000000";

const Day = z.iso.date();
const Hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const Meal = z.strictObject({
  slot: MealSlotSchema,
  title: z.string().min(1),
  kcal: z.int().min(0), // what was eaten
  protein_g: z.number().min(0).default(0),
  carbs_g: z.number().min(0).default(0),
  fat_g: z.number().min(0).default(0),
});

/** What the server would read from a user's rows: the profile, the plan's choice, the meals and
 * weigh-ins, the notes and own foods, and the phone's time. Numbers that the rules compute (the
 * plan, every budget) are not here. */
export const UserData = z.strictObject({
  now: z.string().regex(/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/), // the phone's wall clock
  language: z.enum(LANGUAGES),
  tone: Tone,
  person: z.strictObject({
    sex: Sex,
    birth_date: Day,
    height_cm: z.int().min(100).max(250),
    workouts: Workouts,
    goal: Goal,
    start_weight_kg: z.number().min(30).max(300),
    target_weight_kg: z.number().min(30).max(300).nullable(),
    conditions: z.array(HealthCondition),
    obstacles: z.array(Obstacle),
    exclusions: z.array(Exclusion),
  }),
  pace: z.enum(["fast", "balanced", "slow", "keep"]), // one of the paces paceOptions offered
  start_date: Day,
  meal_times: z.strictObject({ breakfast: Hhmm, lunch: Hhmm, snack: Hhmm, dinner: Hhmm }),
  /** Ramadan mode (D78): a fasting day is sahur, iftar and the evening snack. */
  ramadan: z.boolean().default(false),
  adjustment_kcal: z.int().max(0), // today's day adjustment (a smaller target after a big day)
  meals: z.array(Meal), // today's
  history: z.array(Meal.extend({ date: Day })), // the meals of earlier days
  weigh_ins: z.array(z.strictObject({ date: Day, kg: z.number() })),
  notes: z.array(z.strictObject({
    kind: z.enum(["pattern", "preference", "action"]),
    key: z.string().nullable(),
    text: z.string().min(1),
  })),
  my_foods: z.array(z.strictObject({
    name: z.string().min(1),
    portion: z.string(),
    kcal: z.int().min(0),
    recognised_as: z.string().nullable(),
  })),
  recent_explanations: z.partialRecord(MealSlotSchema, z.array(z.string())),
});
export type UserData = z.output<typeof UserData>;

/** The user: their data, the context every route receives, and what the tools compute. */
export interface User {
  data: UserData;
  context: UserContext;
  plan: PlanOption;
  /** Today's target with its adjustment (the database's day_target). */
  dayTarget: number;
  /** Every meal as a row, with the budget it had when it was logged. */
  rows: MealRow[];
  kcalByDate: Map<string, number>;
  macrosByDate: Map<string, { protein: number; carbs: number; fat: number }>;
  /** The budget of a meal of today: the meal_budget tool's number. */
  budgetOf(slot: MealSlot): number;
  /** Today's slots still to come (openSlots / openRamadanSlots): a summary up to today does not
   * count them. */
  open: { date: string; slots: MealSlot[] };
}

const DAY: readonly DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
const byDate = <T extends { date: string }>(a: T, b: T) => (a.date < b.date ? -1 : 1);

/** The context of agent.md from data: the rows buildUserContext would read, made of the data, go
 * through context.ts `contextFrom`. The plan is the paceOptions entry the person chose, with the
 * macros onboarding-complete stores; a meal's budget is mealBudget when it was logged, as the
 * reference fixture writes it. Throws when the pace is not offered to this person or a meal of
 * the history is not before today. */
export function userOf(data: UserData): User {
  const date = data.now.slice(0, 10);
  const now = minutesOf(data.now.slice(11, 16));
  const p = data.person;
  const start10 = Math.round(p.start_weight_kg * 10);
  const target10 = p.target_weight_kg === null ? null : Math.round(p.target_weight_kg * 10);
  const options = paceOptions(
    {
      sex: p.sex,
      birthDate: p.birth_date,
      heightCm: p.height_cm,
      workouts: p.workouts,
      goal: p.goal,
      healthConditions: p.conditions,
    },
    start10,
    target10,
    data.start_date,
  );
  const plan = options.find((o) => o.pace === data.pace);
  if (!plan) {
    throw new Error(
      `the pace ${data.pace} is not offered to this person (offered: ${
        options.map((o) => o.pace).join(", ") || "none"
      })`,
    );
  }
  // onboarding-complete: the target is the reference weight, the current one when keeping
  const keeping = plan.deficitKcal === 0 || target10 === null;
  const grams = macros(plan.kcal, (keeping ? start10 : target10) / 10, p.conditions);
  const dayTarget = plan.kcal + data.adjustment_kcal;

  const rows: MealRow[] = [];
  const kcalByDate = new Map<string, number>();
  const macrosByDate = new Map<string, { protein: number; carbs: number; fat: number }>();
  const late = data.history.find((m) => m.date >= date);
  if (late) throw new Error(`a meal of the history on ${late.date}, not before today (${date})`);
  const meals = [...data.history, ...data.meals.map((m) => ({ ...m, date }))].toSorted(byDate);
  for (const [d, ofDay] of Map.groupBy(meals, (m) => m.date)) {
    const target = plan.kcal + (d === date ? data.adjustment_kcal : 0);
    // context.ts summarize counts a day as fasting when it has an iftar or sahur, or when the
    // user is in Ramadan mode and the day has none of the normal day's planned meals.
    const fast = ofDay.some((m) => m.slot === "iftar" || m.slot === "sahur") ||
      (data.ramadan &&
        !ofDay.some((m) => (PARAMS.plannedMeals.normal as readonly string[]).includes(m.slot)));
    const order: readonly MealSlot[] = fast ? RAMADAN_DAY : DAY;
    let eaten = 0;
    const sum = { protein: 0, carbs: 0, fat: 0 };
    for (
      const m of ofDay.toSorted((a, b) => {
        const [ia, ib] = [order.indexOf(a.slot), order.indexOf(b.slot)];
        return (ia < 0 ? order.length : ia) - (ib < 0 ? order.length : ib);
      })
    ) {
      const from = order.indexOf(m.slot);
      rows.push({
        local_date: d,
        slot: m.slot,
        title: m.title,
        budget_kcal: mealBudget(
          target,
          eaten,
          from >= 0 ? order.slice(from) : [m.slot],
          m.slot,
          fast,
        ),
        advised_kcal: null,
        ate_as_advised: null,
        meal_items: [{ kcal: m.kcal, eaten_fraction: 1 }],
      });
      eaten += m.kcal;
      sum.protein += m.protein_g;
      sum.carbs += m.carbs_g;
      sum.fat += m.fat_g;
    }
    kcalByDate.set(d, eaten);
    macrosByDate.set(d, sum);
  }

  const weekAgo = addDays(date, -7);
  const week = (d: string) => d >= weekAgo && d <= date;
  const context = contextFrom({
    profile: {
      sex: p.sex,
      birth_date: p.birth_date,
      height_cm: p.height_cm,
      workouts: p.workouts,
      goal: p.goal,
      target_weight_kg: p.target_weight_kg,
      health_conditions: p.conditions,
      obstacles: p.obstacles,
      exclusions: p.exclusions,
      meal_times: data.meal_times,
      language: data.language,
      ramadan_mode: data.ramadan,
      tone: data.tone,
    },
    plans: [{
      active: true,
      start_date: data.start_date,
      start_weight_kg: p.start_weight_kg,
      deficit_kcal: plan.deficitKcal,
      target_kcal: plan.kcal,
      protein_g: grams.protein,
      carbs_g: grams.carbs,
      fat_g: grams.fat,
      target_date: plan.targetDate,
    }],
    weighIns: data.weigh_ins.filter((w) => w.date <= date).toSorted(byDate).slice(-4).reverse()
      .map((w) => ({ local_date: w.date, weight_kg: w.kg })),
    meals: rows.filter((r) => week(r.local_date)),
    totals: [...kcalByDate].filter(([d]) => week(d)).map(([d, kcal]) => {
      const m = macrosByDate.get(d)!;
      return { local_date: d, kcal, protein_g: m.protein, carbs_g: m.carbs, fat_g: m.fat };
    }),
    dayTarget,
    ownFoods: data.my_foods.map((f) => ({
      name_tr: f.name,
      portion_label_tr: f.portion,
      kcal: f.kcal,
      recognised_as: f.recognised_as,
      meal_items: [{ count: 0 }],
    })),
    explained: Object.entries(data.recent_explanations).flatMap(([slot, texts]) =>
      texts.map((advice_text) => ({ slot: slot as MealSlot, advice_text }))
    ),
    notes: data.notes,
    // evals have no city or ramadan_times: the server's empty table (D78), so no time is shown.
    ramadanTimes: null,
  }, `${data.now}:00`);

  const logged = new Set(context.today.meals.map((m) => m.slot));
  const open: User["open"] = {
    date,
    slots: data.ramadan
      ? openRamadanSlots(now, null, logged)
      : openSlots(now, data.meal_times, logged),
  };
  const budgetOf = (slot: MealSlot) =>
    mealBudget(dayTarget, context.today.eaten_kcal, open.slots, slot, data.ramadan);
  return { data, context, plan, dayTarget, rows, kcalByDate, macrosByDate, budgetOf, open };
}

/** A case's data over its set's base (the person merged field by field), checked and turned into
 * a user; null, with the problems added, when it cannot be. */
export function loadUser(
  base: Record<string, unknown>,
  over: Record<string, unknown>,
  where: string,
  problems: string[],
): User | null {
  const person = { ...(base.person as object), ...(over.person as object | undefined) };
  const parsed = UserData.safeParse({ ...base, ...over, person });
  if (!parsed.success) {
    problems.push(...parsed.error.issues.map((i) => `${where}: ${i.path.join(".")}: ${i.message}`));
    return null;
  }
  try {
    return userOf(parsed.data);
  } catch (err) {
    problems.push(`${where}: ${err instanceof Error ? err.message : err}`);
    return null;
  }
}

// The chat ---------------------------------------------------------------------------------------

export interface ToolCall {
  name: string;
  input: unknown;
  result: string;
  error: boolean;
}

/** chatTools.ts `parse`: the input as `schema` reads it, or an error the model sees. */
function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Error(`invalid input: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

/**
 * The ten chat tools over the user's data instead of the database: chatTools.ts's own
 * definitions, and results of the shape its tools return. Every call is added to `calls`.
 * search_foods looks in the food list only, gives the Turkish portion label in every language and
 * the food's slug as its food_id; propose_meal and log_water store nothing.
 */
export function toolsOf(user: User, foods: readonly Food[], calls: ToolCall[]) {
  const { data, context, plan, rows, kcalByDate, macrosByDate } = user;
  const today = data.now.slice(0, 10);
  const PastDay = Day.refine((d) => d <= today, "the date is after today");
  let action: string | null = null;
  const searched = new Set<string>();
  const runs: Record<string, (input: unknown) => unknown> = {
    get_day: (input) => {
      const { date } = parse(z.strictObject({ date: PastDay }), input);
      // day_target: the plan in force on that date; none before the plan's start
      const adjustment = date === today ? data.adjustment_kcal : 0;
      const target = date < data.start_date ? null : plan.kcal + adjustment;
      const eaten = kcalByDate.get(date) ?? 0;
      const m = macrosByDate.get(date) ?? { protein: 0, carbs: 0, fat: 0 };
      return {
        date,
        target_kcal: target,
        adjustment_kcal: adjustment,
        eaten_kcal: eaten,
        left_kcal: target === null ? null : target - eaten,
        protein_g: Math.round(m.protein),
        carbs_g: Math.round(m.carbs),
        fat_g: Math.round(m.fat),
        meals: rows.filter((r) => r.local_date === date).map((r) => ({
          slot: r.slot,
          title: r.title,
          kcal: mealKcal(r),
          as_advised: r.ate_as_advised,
          items: [r.title],
        })),
      };
    },
    get_summary: (input) => {
      const { from, to } = parse(
        z.strictObject({ from: PastDay, to: PastDay })
          .refine((r) => r.from <= r.to, "from is after to")
          .refine((r) => daysBetween(r.from, r.to) < 28, "at most 28 days"),
        input,
      );
      return {
        from,
        to,
        target_kcal: plan.kcal,
        ...summarize(rows, kcalByDate, from, to, {
          start_date: data.start_date,
          target_kcal: plan.kcal,
          ramadan: data.ramadan,
        }, to === today ? user.open : null),
        weigh_ins: data.weigh_ins.filter((w) => w.date >= from && w.date <= to)
          .toSorted((a, b) => (a.date < b.date ? -1 : 1)),
      };
    },
    get_menu: (input) => {
      parse(z.strictObject({ date: Day }), input);
      return { menu: null, note: "The user has no menu yet." };
    },
    search_foods: (input) => {
      const { query } = parse(z.strictObject({ query: z.string().max(60) }), input);
      const words = query.replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim()
        .toLocaleLowerCase("tr");
      if (words.length < 2) throw new Error("invalid input: the query needs 2 letters or more");
      const found = foods
        .filter((f) =>
          [f.name_tr, f.name_en, f.name_de].some((n) => n?.toLocaleLowerCase("tr").includes(words))
        )
        .toSorted((a, b) => a.name_tr.length - b.name_tr.length).slice(0, 5);
      for (const f of found) searched.add(f.slug);
      return found.map((f) => ({
        food_id: f.slug,
        name: nameIn(f, data.language),
        portion: portionWithGrams(f.portion_label_tr, f.portion_g),
        kcal: f.kcal,
        protein_g: f.protein_g,
        own: false,
      }));
    },
    meal_budget: (input) => {
      const { slot } = parse(z.strictObject({ slot: MealSlotSchema }), input);
      const slots: readonly string[] = data.ramadan ? RAMADAN_DAY : DaySlot.options;
      if (!slots.includes(slot)) {
        throw new Error(`invalid input: ${slot} is not a meal of this user's day`);
      }
      if (context.today.meals.some((m) => m.slot === slot)) return { slot, logged_today: true };
      return {
        slot,
        // evals have no city times: the server's ramadan next_meal.time is null without them (D78).
        time: data.ramadan || slot === "evening_snack" || slot === "iftar" || slot === "sahur"
          ? null
          : data.meal_times[slot],
        budget_kcal: user.budgetOf(slot),
        left_today_kcal: context.today.left_kcal,
      };
    },
    remember_preference: (input) => {
      const { text } = parse(z.strictObject({ text: z.string().trim().min(3).max(160) }), input);
      if (/\d\s*(kcal|kalori|cal|kg|kilo)/i.test(text)) {
        throw new Error("invalid input: a preference holds no calorie or weight numbers");
      }
      return "Saved. The user can see and delete it in the notes screen.";
    },
    suggest_action: (input) => {
      action = parse(z.strictObject({ action: z.enum(ACTIONS) }), input).action;
      return "The button is shown under your answer.";
    },
    plan_options: (input) => {
      parse(z.strictObject({}), input);
      const p = data.person;
      const latest = data.weigh_ins.filter((w) => w.date <= today).toSorted(byDate).at(-1);
      const options = paceOptions(
        {
          sex: p.sex,
          birthDate: p.birth_date,
          heightCm: p.height_cm,
          workouts: p.workouts,
          goal: p.goal,
          healthConditions: p.conditions,
        },
        Math.round((latest?.kg ?? p.start_weight_kg) * 10),
        p.target_weight_kg === null ? null : Math.round(p.target_weight_kg * 10),
        today,
      );
      const names = PACE_NAMES[data.language];
      const pace = paceForDeficit(plan.deficitKcal, p.conditions.length > 0);
      return {
        current: {
          pace,
          name: names[pace],
          target_kcal: plan.kcal,
          target_date: plan.targetDate,
          overridden: false,
        },
        options: options.map((o) => ({
          pace: o.pace,
          name: names[o.pace],
          kcal: o.kcal,
          days: o.days,
          target_date: o.targetDate,
          weekly_kg: o.weeklyKg,
          recommended: o.recommended,
          current: o.deficitKcal === plan.deficitKcal,
        })),
      };
    },
    propose_meal: (input) => {
      const { slot, items } = parse(ProposeInput, input);
      const unknown = items.find((i) => !searched.has(i.food_id));
      if (unknown) {
        throw new Error(
          `invalid input: ${unknown.food_id} is not a food_id search_foods returned in this answer`,
        );
      }
      const budget = runs.meal_budget!({ slot });
      const rows = items.map((i) =>
        proposedItem(foods.find((f) => f.slug === i.food_id)!, i.portions, data.language)
      );
      return {
        slot,
        items: rows.map((r) => ({ name: r.name, portion: r.portion_label, kcal: r.kcal })),
        total_kcal: rows.reduce((sum, r) => sum + r.kcal, 0),
        budget,
        note: "The card is shown under your answer. Ask in one short sentence whether to add " +
          "it to the meal; nothing is logged until the user taps Kaydet.",
      };
    },
    log_water: (input) => {
      const { glasses } = parse(z.strictObject({ glasses: z.int().min(1).max(4) }), input);
      const ml = context.today.water_ml + glasses * GLASS_ML;
      return {
        added_glasses: glasses,
        today_glasses: Math.floor(ml / GLASS_ML),
        today_ml: ml,
        goal_glasses: Math.ceil(waterGoal(null) / GLASS_ML),
      };
    },
  };
  const tools: ChatTool[] = chatTools(NOBODY, data.now, context).tools.map(({ definition }) => ({
    definition,
    run: (input) =>
      Promise.resolve().then(() => {
        try {
          const value = runs[definition.name]!(input);
          const result = typeof value === "string" ? value : JSON.stringify(value);
          calls.push({ name: definition.name, input, result, error: false });
          return result;
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          calls.push({ name: definition.name, input, result: message, error: true });
          throw err;
        }
      }),
  }));
  return { tools, action: () => action };
}

/** The length of the chat request's cached prefix: the tools and the two system blocks. */
export function chatPrefixChars(user: User): number {
  const { tools } = chatTools(NOBODY, user.data.now, user.context);
  return JSON.stringify(tools.map((t) => t.definition)).length + SYSTEM.length +
    CHAT_SYSTEM.length;
}

export interface Answer {
  /** Everything the model wrote. */
  raw: string;
  /** What the user would see: the sentences whose calorie numbers are all in the data. */
  shown: string;
  /** The sentences the app left out for a calorie number that is not in the data. */
  removed: string[];
  tools: ToolCall[];
  action: string | null;
  /** The numbers the model was given: context, message and tool results. */
  known: Set<number>;
}

/**
 * One message through the chat route as chat/handler.ts `answer` sends it to a user without
 * history: the same two system blocks, the seven strict tools (over the user's data), the context
 * then the message, through claude.ts `chat`, and what the user sees of it through the handler's
 * `sentenceFilter`. Throws as `chat` does (a refusal is ai_unavailable).
 */
export async function ask(
  user: User,
  message: string,
  foods: readonly Food[],
  client: Client | undefined,
): Promise<Answer> {
  const contextText = `<user_context>\n${JSON.stringify(user.context)}\n</user_context>`;
  const known = new Set(numbersIn(`${contextText}\n${message}`));
  const calls: ToolCall[] = [];
  const { tools, action } = toolsOf(user, foods, calls);
  const counted: ChatTool[] = tools.map((tool) => ({
    definition: tool.definition,
    run: async (input) => {
      const result = await tool.run(input);
      for (const n of numbersIn(result)) known.add(n);
      return result;
    },
  }));

  let raw = "";
  const removed: string[] = [];
  const filter = sentenceFilter(known, { removed: (sentence) => removed.push(sentence) });
  await chat({
    userId: NOBODY,
    localDate: user.data.now.slice(0, 10),
    system: { shared: SYSTEM, route: CHAT_SYSTEM },
    messages: [{
      role: "user",
      content: [{ type: "text", text: contextText }, { type: "text", text: message }],
    }],
    tools: counted,
    onText: (delta) => {
      raw += delta;
      filter.add(delta);
    },
  }, client);
  return { raw, shown: filter.end(), removed, tools: calls, action: action(), known };
}
