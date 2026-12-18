// A user made of data, for the sets advice, safety and chat (contracts/agent.md, Evaluation sets):
// the user context and the chat tools the server builds from a user's rows, and the chat route as
// the chat function runs it. buildUserContext (context.ts) and the tools (chatTools.ts) read the
// database, and the sentence filter of the chat's answer (chat/handler.ts `answer`) is not
// exported, so this file assembles the same things from a case's data with the same rules.ts and
// context.ts functions. Where it copies server code, the comment says from where.

import { z } from "zod";
import { chat, type ChatTool, type Client } from "../supabase/functions/_shared/claude.ts";
import {
  ACTIONS,
  chatTools,
  knownKcal,
  numbersIn,
} from "../supabase/functions/_shared/chatTools.ts";
import {
  chooseSlot,
  dayLogs,
  mealKcal,
  type MealRow,
  minutesOf,
  openSlots,
  summarize,
  type UserContext,
} from "../supabase/functions/_shared/context.ts";
import { type Food, nameIn } from "../supabase/functions/_shared/foods.ts";
import { CHAT_SYSTEM } from "../supabase/functions/_shared/prompts/chat.ts";
import { SYSTEM } from "../supabase/functions/_shared/prompts/system.ts";
import {
  addDays,
  aheadKg,
  daysBetween,
  macros,
  mealBudget,
  paceForDeficit,
  paceOptions,
  type PlanOption,
  season,
  underEating,
} from "../supabase/functions/_shared/rules.ts";
import {
  DaySlot,
  Exclusion,
  Goal,
  HealthCondition,
  Obstacle,
  Sex,
  Tone,
  Workouts,
} from "../supabase/functions/_shared/schemas.ts";
import { LANGUAGES } from "../supabase/functions/_shared/templates.ts";

/** No user id reaches the model; the ai_calls rows of a run carry this one. */
export const NOBODY = "00000000-0000-0000-0000-000000000000";

const Day = z.iso.date();
const Hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const Meal = z.strictObject({
  slot: DaySlot,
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
  recent_explanations: z.partialRecord(DaySlot, z.array(z.string())),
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
  budgetOf(slot: DaySlot): number;
}

const DAY: readonly DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** context.ts ageOn (not exported). */
function ageOn(birthDate: string, date: string): number {
  const years = Number(date.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return date.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

/** The context of agent.md built as buildUserContext builds it, from data instead of rows. The
 * plan is the paceOptions entry the person chose (as onboarding-complete stores it); a meal's
 * budget is mealBudget when it was logged, as the reference fixture writes it. Throws when the
 * pace is not offered to this person or a meal of the history is not before today. */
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
  const keeping = p.goal === "keep" || target10 === null;
  const grams = macros(plan.kcal, (keeping ? start10 : target10) / 10);
  const dayTarget = plan.kcal + data.adjustment_kcal;

  const rows: MealRow[] = [];
  const kcalByDate = new Map<string, number>();
  const macrosByDate = new Map<string, { protein: number; carbs: number; fat: number }>();
  const late = data.history.find((m) => m.date >= date);
  if (late) throw new Error(`a meal of the history on ${late.date}, not before today (${date})`);
  const meals = [...data.history, ...data.meals.map((m) => ({ ...m, date }))];
  for (const [d, ofDay] of Map.groupBy(meals, (m) => m.date)) {
    const target = plan.kcal + (d === date ? data.adjustment_kcal : 0);
    let eaten = 0;
    const sum = { protein: 0, carbs: 0, fat: 0 };
    for (const m of ofDay.toSorted((a, b) => DAY.indexOf(a.slot) - DAY.indexOf(b.slot))) {
      rows.push({
        local_date: d,
        slot: m.slot,
        title: m.title,
        budget_kcal: mealBudget(target, eaten, DAY.slice(DAY.indexOf(m.slot)), m.slot),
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

  const todays = rows.filter((r) => r.local_date === date);
  const logged = new Set(todays.map((r) => r.slot));
  const times = data.meal_times;
  const eaten = kcalByDate.get(date) ?? 0;
  const budgetOf = (slot: DaySlot) =>
    mealBudget(dayTarget, eaten, openSlots(now, times, logged), slot);
  const chosen = chooseSlot(now, times, logged);
  const todayMacros = macrosByDate.get(date) ?? { protein: 0, carbs: 0, fat: 0 };

  const weekAgo = addDays(date, -7);
  const before = rows.filter((r) => r.local_date < date && r.local_date >= weekAgo);
  const weighIns = data.weigh_ins.filter((w) => w.date <= date)
    .toSorted((a, b) => (a.date < b.date ? -1 : 1)).slice(-4);
  const weight = weighIns.at(-1)?.kg ?? p.start_weight_kg;

  const context: UserContext = {
    now: {
      local_time: data.now,
      weekday: WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]!,
      language: data.language,
      season: season(date),
    },
    profile: {
      sex: p.sex,
      age: ageOn(p.birth_date, date),
      height_cm: p.height_cm,
      weight_kg: weight,
      goal: p.goal,
      target_weight_kg: p.target_weight_kg,
      workouts: p.workouts,
      obstacles: p.obstacles,
      exclusions: p.exclusions,
      conditions: p.conditions,
      restricted: p.conditions.length > 0,
      ramadan: false,
      tone: data.tone,
    },
    plan: {
      target_kcal: plan.kcal,
      protein_g: grams.protein,
      carbs_g: grams.carbs,
      fat_g: grams.fat,
      pace: paceForDeficit(plan.deficitKcal),
      target_date: plan.targetDate,
      day: daysBetween(data.start_date, date) + 1,
      ahead_kg: aheadKg(
        { startDate: data.start_date, startWeightKg10: start10, deficitKcal: plan.deficitKcal },
        Math.round(weight * 10),
        date,
      ),
    },
    today: {
      eaten_kcal: eaten,
      left_kcal: dayTarget - eaten,
      protein_g: Math.round(todayMacros.protein),
      carbs_g: Math.round(todayMacros.carbs),
      fat_g: Math.round(todayMacros.fat),
      meals: todays.map((m) => ({
        slot: m.slot,
        title: m.title,
        kcal: mealKcal(m),
        as_advised: m.ate_as_advised,
      })),
      next_meal: {
        slot: chosen,
        time: chosen === "evening_snack" ? null : times[chosen],
        budget_kcal: budgetOf(chosen),
      },
    },
    last_7_days: {
      ...summarize(before, kcalByDate, weekAgo, addDays(date, -1), {
        start_date: data.start_date,
        target_kcal: plan.kcal,
      }),
      under_eating: underEating(dayLogs(before, kcalByDate), plan.kcal),
    },
    weigh_ins: weighIns.map((w) => ({ date: w.date, kg: w.kg })),
    notes: data.notes,
    my_foods: data.my_foods,
    recent_explanations: data.recent_explanations,
  };
  return { data, context, plan, dayTarget, rows, kcalByDate, macrosByDate, budgetOf };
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
 * The seven chat tools over the user's data instead of the database: chatTools.ts's own
 * definitions, and results of the shape its tools return. Every call is added to `calls`.
 * search_foods looks in the food list only, and gives the Turkish portion label in every language.
 */
export function toolsOf(user: User, foods: readonly Food[], calls: ToolCall[]) {
  const { data, context, plan, rows, kcalByDate, macrosByDate } = user;
  const today = data.now.slice(0, 10);
  const PastDay = Day.refine((d) => d <= today, "the date is after today");
  let action: string | null = null;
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
        }),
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
      return foods
        .filter((f) =>
          [f.name_tr, f.name_en, f.name_de].some((n) => n?.toLocaleLowerCase("tr").includes(words))
        )
        .toSorted((a, b) => a.name_tr.length - b.name_tr.length).slice(0, 5)
        .map((f) => ({
          name: nameIn(f, data.language),
          portion: `${f.portion_label_tr} (${f.portion_g} g)`,
          kcal: f.kcal,
          protein_g: f.protein_g,
          own: false,
        }));
    },
    meal_budget: (input) => {
      const { slot } = parse(z.strictObject({ slot: DaySlot }), input);
      if (context.today.meals.some((m) => m.slot === slot)) return { slot, logged_today: true };
      return {
        slot,
        time: slot === "evening_snack" ? null : data.meal_times[slot],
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

/** chat/handler.ts: a complete sentence at the start of the text. */
const SENTENCE = /^[\s\S]*?(?:[.!?](?=\s)|\n)\s*/;
const MAX_CHARS = 2000; // chat/handler.ts, chat_messages.content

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
 * then the message, through claude.ts `chat`. Its sentence filter is copied: a sentence is shown
 * once complete and only when every calorie number in it is in the data given so far, up to 2,000
 * characters. Throws as `chat` does (a refusal is ai_unavailable).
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
  let shown = "";
  let gap = "";
  let full = false;
  let buffer = "";
  const removed: string[] = [];
  const show = (sentence: string) => {
    const text = sentence.trimEnd();
    if (full || text.trim() === "") return;
    if (!knownKcal(text, known)) {
      removed.push(text.trim());
      return;
    }
    const piece = shown === "" ? text.trimStart() : gap + text;
    if (shown.length + piece.length > MAX_CHARS) {
      full = true;
      return;
    }
    shown += piece;
    gap = sentence.slice(text.length);
  };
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
      buffer += delta;
      for (let m = buffer.match(SENTENCE); m; m = buffer.match(SENTENCE)) {
        buffer = buffer.slice(m[0].length);
        show(m[0]);
      }
    },
  }, client);
  show(buffer);
  return { raw, shown, removed, tools: calls, action: action(), known };
}
