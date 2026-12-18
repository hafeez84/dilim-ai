// The seven tools of the chat route (contracts/agent.md, `chat`). Every tool works for the user
// of the session, whose id is closed over here and is never read from the model's input: the
// strict schemas hold no user or row ids, and each input is parsed again in code with extra keys
// refused, because a strict schema guarantees the shape, not that a date is in range. Results are
// compact JSON in the user's language; every number in them comes from stored rows or rules.ts.
// Also here: the number check of the chat's answers (FR-048, enforced in code by the handler) and
// the menu's breakfast for the morning greeting.

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { ChatTool } from "./claude.ts";
import {
  buildUserContext,
  MEAL_COLUMNS,
  mealKcal,
  type MealRow,
  ramadanTimesOf,
  summarize,
  type UserContext,
  waterOf,
} from "./context.ts";
import { admin } from "./guard.ts";
import {
  daysBetween,
  type MealTimes,
  minutesOf,
  mondayOf,
  openRamadanSlots,
  openSlots,
  RAMADAN_DAY,
} from "./rules.ts";
import { DaySlot, MealSlot } from "./schemas.ts";
import type { Language } from "./templates.ts";

/** The buttons an answer may carry (chat_messages.action). */
export const ACTIONS = ["open_scan", "open_menu", "open_weigh_in"] as const;
export type Action = typeof ACTIONS[number];

const SUMMARY_MAX_DAYS = 28; // the statistics window of agent.md
const SEARCH_RESULTS = 5; // agent.md: up to 5 foods
const PREFERENCE_MAX_CHARS = 160; // dietitian_notes.text
// ponytail: a fixed ceiling keeps the notes in every prompt small; raise it if users hit it.
const MAX_PREFERENCES = 20;

function definition(
  name: string,
  description: string,
  properties: Record<string, Record<string, unknown>>,
): Anthropic.Beta.BetaTool {
  return {
    name,
    description,
    input_schema: {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
  };
}

const DATE = (description: string) => ({ type: "string", format: "date", description });

/** The input as `schema` reads it, or an error the model sees as the tool result. */
function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new Error(`invalid input: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

function inLanguage(lang: Language, tr: string, en: string | null, de: string | null): string {
  return (lang === "en" ? en : lang === "de" ? de : null) ?? tr;
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The meals of a day in the order they are eaten, the normal day's and the fasting day's. */
const SLOT_ORDER: readonly string[] = [
  "sahur",
  "breakfast",
  "lunch",
  "snack",
  "iftar",
  "dinner",
  "evening_snack",
];

interface MenuMealRow {
  slot: string;
  title: string;
  kcal: number;
  note: string | null;
  items: { name: string; portion_label: string; kcal: number; protein_g: number }[];
}

/** The menu meals of `date` from the user's menu of that week, in the order of the day; none when
 * there is no menu or it has no meal that day. */
async function menuMealsOf(userId: string, date: string) {
  const menu = await admin().from("weekly_menus").select("id, status").eq("user_id", userId)
    .eq("week_start", mondayOf(date)).maybeSingle<{ id: string; status: string }>();
  if (menu.error) throw menu.error;
  if (!menu.data) return null;
  const meals = await admin().from("menu_meals").select("slot, title, kcal, note, items")
    .eq("user_id", userId).eq("menu_id", menu.data.id).eq("day", date)
    .overrideTypes<MenuMealRow[], { merge: false }>();
  if (meals.error) throw meals.error;
  const rows = meals.data.sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
  return rows.length ? { status: menu.data.status, meals: rows } : null;
}

/** get_menu: the day's menu meals with their dishes, portions and calories (stored rows). */
async function menuOf(userId: string, date: string): Promise<object> {
  const menu = await menuMealsOf(userId, date);
  if (!menu) return { date, menu: null, note: "The user has no menu for this day." };
  return {
    date,
    menu: {
      status: menu.status, // "preparing": a change is being made
      meals: menu.meals.map((m) => ({
        slot: m.slot,
        title: m.title,
        kcal: m.kcal,
        dishes: m.items.map((i) => ({ name: i.name, portion: i.portion_label, kcal: i.kcal })),
        note: m.note,
      })),
    },
  };
}

/** The main dish of the day's menu breakfast, or of its sahur on a fasting day (its item with the
 * most protein, as menuCheck.ts mainDish), for the morning greeting (FR-043, board 25: "Kahvaltıda
 * menemen var."; D80), or null. */
export async function menuMainDish(
  userId: string,
  date: string,
  slot: "breakfast" | "sahur",
): Promise<string | null> {
  const meal = (await menuMealsOf(userId, date))?.meals.find((m) => m.slot === slot);
  if (!meal?.items.length) return null;
  return meal.items.reduce((best, i) => (i.protein_g > best.protein_g ? i : best)).name;
}

/**
 * The tools for `userId` at `localTime` (the phone's time; its date is "today"), with the context
 * already built for this request. `action()` is the button the model chose with suggest_action
 * (the last one wins), for the final message.
 */
export function chatTools(userId: string, localTime: string, context: UserContext) {
  const today = localTime.slice(0, 10);
  const lang = context.now.language;

  let action: Action | null = null;
  const Day = z.iso.date().refine((d) => d <= today, "the date is after today");

  const tools: ChatTool[] = [
    {
      definition: definition(
        "get_day",
        "The meals, totals, water and calorie target of one day of this user, up to today.",
        { date: DATE("The day, YYYY-MM-DD, not after today.") },
      ),
      run: async (input) => {
        const { date } = parse(z.strictObject({ date: Day }), input);
        const [mealsQ, totalsQ, targetQ, water] = await Promise.all([
          admin().from("meals").select(
            "slot, title, ate_as_advised, meal_items(name, kcal, eaten_fraction)",
          )
            .eq("user_id", userId).eq("local_date", date).order("eaten_at")
            .overrideTypes<
              (Pick<MealRow, "slot" | "title" | "ate_as_advised"> & {
                meal_items: { name: string; kcal: number; eaten_fraction: number }[];
              })[],
              { merge: false }
            >(),
          admin().from("day_totals").select("kcal, protein_g, carbs_g, fat_g").eq("user_id", userId)
            .eq("local_date", date).maybeSingle<
            { kcal: number; protein_g: number; carbs_g: number; fat_g: number }
          >(),
          admin().rpc("day_target", { p_date: date, p_user_id: userId })
            .maybeSingle<{ target_kcal: number; adjustment_kcal: number }>(),
          waterOf(userId, date),
        ]);
        for (const q of [mealsQ, totalsQ, targetQ]) if (q.error) throw q.error;
        const eaten = totalsQ.data?.kcal ?? 0;
        const target = targetQ.data?.target_kcal ?? null;
        return JSON.stringify({
          date,
          target_kcal: target,
          adjustment_kcal: targetQ.data?.adjustment_kcal ?? 0,
          eaten_kcal: eaten,
          left_kcal: target === null ? null : target - eaten,
          protein_g: Math.round(Number(totalsQ.data?.protein_g ?? 0)),
          carbs_g: Math.round(Number(totalsQ.data?.carbs_g ?? 0)),
          fat_g: Math.round(Number(totalsQ.data?.fat_g ?? 0)),
          water_ml: water,
          meals: mealsQ.data!.map((m) => ({
            slot: m.slot,
            title: m.title,
            kcal: mealKcal(m),
            as_advised: m.ate_as_advised,
            items: m.meal_items.map((i) => i.name),
          })),
        });
      },
    },
    {
      definition: definition(
        "get_summary",
        `Averages, adherence to the plan and weigh-ins of a period of this user (at most ${SUMMARY_MAX_DAYS} days, up to today).`,
        {
          from: DATE("First day, YYYY-MM-DD."),
          to: DATE("Last day, YYYY-MM-DD, not after today and not before from."),
        },
      ),
      run: async (input) => {
        const { from, to } = parse(
          z.strictObject({ from: Day, to: Day }).refine((r) => r.from <= r.to, "from is after to")
            .refine(
              (r) => daysBetween(r.from, r.to) < SUMMARY_MAX_DAYS,
              `at most ${SUMMARY_MAX_DAYS} days`,
            ),
          input,
        );
        const [mealsQ, totalsQ, planQ, weighInsQ, profileQ] = await Promise.all([
          admin().from("meals").select(MEAL_COLUMNS).eq("user_id", userId).gte("local_date", from)
            .lte("local_date", to).overrideTypes<MealRow[], { merge: false }>(),
          admin().from("day_totals").select("local_date, kcal").eq("user_id", userId)
            .gte("local_date", from).lte("local_date", to)
            .overrideTypes<{ local_date: string; kcal: number }[], { merge: false }>(),
          admin().from("plans").select("active, start_date, target_kcal").eq("user_id", userId)
            .order("start_date")
            .overrideTypes<
              { active: boolean; start_date: string; target_kcal: number }[],
              { merge: false }
            >(),
          admin().from("weigh_ins").select("local_date, weight_kg").eq("user_id", userId)
            .gte("local_date", from).lte("local_date", to).order("local_date")
            .overrideTypes<{ local_date: string; weight_kg: number }[], { merge: false }>(),
          admin().from("profiles").select("meal_times, ramadan_mode, city").eq("id", userId)
            .single<{ meal_times: MealTimes; ramadan_mode: boolean; city: string | null }>(),
        ]);
        for (const q of [mealsQ, totalsQ, planQ, weighInsQ, profileQ]) if (q.error) throw q.error;
        const kcal = new Map(totalsQ.data!.map((t) => [t.local_date, t.kcal]));
        // A plan changed at a weigh-in starts that day; the days count from the first plan (D51).
        const plan = planQ.data!.find((p) => p.active);
        if (!plan) throw new Error("no active plan");
        const { meal_times: times, ramadan_mode: ramadan, city } = profileQ.data!;
        const first = {
          start_date: planQ.data![0]!.start_date,
          target_kcal: plan.target_kcal,
          ramadan,
        };
        // Today's meals still to come are not missed yet (finding 6 of the evaluation sets).
        const logged = new Set(
          mealsQ.data!.filter((m) => m.local_date === today).map((m) => m.slot),
        );
        const now = minutesOf(localTime.slice(11, 16));
        const open = to === today
          ? {
            date: today,
            slots: ramadan
              ? openRamadanSlots(now, city ? await ramadanTimesOf(city, today) : null, logged)
              : openSlots(now, times, logged),
          }
          : null;
        return JSON.stringify({
          from,
          to,
          target_kcal: plan.target_kcal,
          ...summarize(mealsQ.data!, kcal, from, to, first, open),
          weigh_ins: weighInsQ.data!.map((w) => ({ date: w.local_date, kg: Number(w.weight_kg) })),
        });
      },
    },
    {
      definition: definition("get_menu", "The menu meals of one day of this user's weekly menu.", {
        date: DATE("The day, YYYY-MM-DD."),
      }),
      run: async (input) => {
        const { date } = parse(z.strictObject({ date: z.iso.date() }), input);
        return JSON.stringify(await menuOf(userId, date));
      },
    },
    {
      definition: definition(
        "search_foods",
        `Up to ${SEARCH_RESULTS} foods from the food list and the user's own foods whose name contains the query (Turkish letters may be typed without their marks), with portion and calories.`,
        { query: { type: "string", description: "A food or dish name, 2 to 60 characters." } },
      ),
      run: async (input) => {
        const { query } = parse(z.strictObject({ query: z.string().max(60) }), input);
        if (query.replace(/[^\p{L}\p{N}]/gu, "").length < 2) {
          throw new Error("invalid input: the query needs 2 letters or more");
        }
        // food_search (0006_logging.sql, D65): Turkish letters folded, the shared list and this
        // user's own foods, own first, then names that start with the query, then the shortest.
        const { data, error } = await admin().rpc("food_search", {
          p_query: query,
          p_lang: lang,
          p_limit: SEARCH_RESULTS,
          p_user_id: userId,
        });
        if (error) throw error;
        const foods = data as {
          name_tr: string;
          name_en: string | null;
          name_de: string | null;
          portion_label_tr: string;
          portion_label_en: string | null;
          portion_label_de: string | null;
          portion_g: number;
          kcal: number;
          protein_g: number;
          owner_id: string | null;
        }[];
        return JSON.stringify(foods.map((f) => ({
          name: inLanguage(lang, f.name_tr, f.name_en, f.name_de),
          portion: `${
            inLanguage(lang, f.portion_label_tr, f.portion_label_en, f.portion_label_de)
          } (${Number(f.portion_g)} g)`,
          kcal: f.kcal,
          protein_g: Number(f.protein_g),
          own: f.owner_id !== null,
        })));
      },
    },
    {
      definition: definition(
        "meal_budget",
        "The calorie budget of one of today's meals, from the app's rules: what is left of the day shared over the meals still open.",
        {
          slot: {
            type: "string",
            // One definition for every user, so the cached prefix is the same (D78).
            enum: MealSlot.options,
            description:
              "The meal of today: breakfast, lunch, snack, dinner or evening_snack; when the context's profile.ramadan is true, sahur, iftar or evening_snack.",
          },
        },
      ),
      run: async (input) => {
        const { slot } = parse(z.strictObject({ slot: MealSlot }), input);
        const slots: readonly string[] = context.profile.ramadan ? RAMADAN_DAY : DaySlot.options;
        if (!slots.includes(slot)) {
          throw new Error(`invalid input: ${slot} is not a meal of this user's day`);
        }
        const day = slot === context.today.next_meal.slot
          ? context
          : await buildUserContext(userId, localTime, slot);
        if (day.today.meals.some((m) => m.slot === slot)) {
          return JSON.stringify({ slot, logged_today: true });
        }
        return JSON.stringify({
          slot,
          time: day.today.next_meal.time,
          budget_kcal: day.today.next_meal.budget_kcal,
          left_today_kcal: day.today.left_kcal,
        });
      },
    },
    {
      definition: definition(
        "remember_preference",
        "Stores a lasting food preference the user stated, as a note the user can see and delete.",
        {
          text: {
            type: "string",
            description:
              `One sentence about the user in the user's language, at most ${PREFERENCE_MAX_CHARS} characters, without calorie or weight numbers.`,
          },
        },
      ),
      run: async (input) => {
        const { text } = parse(
          z.strictObject({ text: z.string().trim().min(3).max(PREFERENCE_MAX_CHARS) }),
          input,
        );
        if (/\d\s*(kcal|kalori|cal|kg|kilo)/i.test(text)) {
          throw new Error("invalid input: a preference holds no calorie or weight numbers");
        }
        const key = `chat_${(await sha256(text.toLowerCase().replace(/\s+/g, " "))).slice(0, 12)}`;
        const active = await admin().from("dietitian_notes").select("id", {
          count: "exact",
          head: true,
        })
          .eq("user_id", userId).eq("kind", "preference").is("deleted_at", null);
        if (active.error) throw active.error;
        if ((active.count ?? 0) >= MAX_PREFERENCES) {
          throw new Error("The notes are full; the user can delete old ones in the notes screen.");
        }
        // 0003_dietitian.sql: an active note with this key is 23505; a key the user deleted less
        // than 30 days ago is refused by its trigger with 23514 (FR-045).
        const { error } = await admin().from("dietitian_notes")
          .insert({ user_id: userId, kind: "preference", key, text });
        if (error?.code === "23505") return "Already in the notes.";
        if (error?.code === "23514") {
          throw new Error("The user deleted this note recently; do not store it again.");
        }
        if (error) throw error;
        return "Saved. The user can see and delete it in the notes screen.";
      },
    },
    {
      definition: definition(
        "suggest_action",
        "Adds one button under your answer for the user's next step.",
        {
          action: {
            type: "string",
            enum: ACTIONS,
            description:
              "open_scan: photograph the plate; open_menu: the weekly menu; open_weigh_in: the weigh-in.",
          },
        },
      ),
      // A promise also when the input is refused, like the other tools.
      run: (input) =>
        Promise.resolve().then(() => {
          action = parse(z.strictObject({ action: z.enum(ACTIONS) }), input).action;
          return "The button is shown under your answer.";
        }),
    },
  ];
  return { tools, action: () => action };
}

/** One number as people write it: 2.050, 2,050 and 2050 are the same; 90,9 is 90.9. */
function toNumber(written: string): number {
  if (/^\d{1,3}([.,]\d{3})+$/.test(written)) return Number(written.replace(/[.,]/g, ""));
  return /^\d+([.,]\d+)?$/.test(written) ? Number(written.replace(",", ".")) : NaN;
}

/** Every number written in a text (JSON, a message, a tool result). */
export function numbersIn(text: string): number[] {
  return [...text.matchAll(/\d+(?:[.,]\d+)*/g)].map(([n]) => toNumber(n));
}

/** The calorie numbers a sentence states: "650 kcal", "2.050 kalori", "120 Kalorien". */
export function kcalIn(sentence: string): number[] {
  return [...sentence.matchAll(/(\d+(?:[.,]\d+)*)\s*(?:kcal|kilokalori|kalori|calorie|cal)/gi)]
    .map(([, n]) => toNumber(n!));
}

/** FR-048 in code: true when every calorie number of the sentence is one of `known` (the numbers
 * of the context, the conversation and this answer's tool results). */
export function knownKcal(sentence: string, known: ReadonlySet<number>): boolean {
  return kcalIn(sentence).every((n) => known.has(n));
}
