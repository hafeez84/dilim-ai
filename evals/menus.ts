// The `menus` set (contracts/agent.md, Evaluation sets and WeekMenu; T090): 31 profiles whose weekly
// menu is asked for as the menu function asks: the days and slots still to fill this week, the
// meals that stay, the days partly eaten, the exclusions and the avoid list. Each answer goes
// through menuCheck.ts as the function does it: the checks, one retry with the violations, scaling,
// failed. What is measured per menu: at which step it became valid, which rules failed, the day
// totals against the goal, protein against the plan, repetition, how new a changed menu is, and
// whether every excluded food stayed out.
// Also reported, not as violations (D138): sodium a day, days with a vegetable dish, days with a
// calcium source, the most repeated snack.
//
// Two layers: the canned weeks of stub.ts through the same checks (free, for every profile they can
// serve: their dishes avoid only seafood and nuts), and the model. Four profiles are in Ramadan
// mode: their week is the fasting day plan of sahur, iftar and the evening snack (D78).
//
// The request and the steps are the function's own (menu/handler.ts weekPlan, mainsOf, promptFor,
// settle); only what it reads from the database comes from the profile's data here.

import { z } from "zod";
import { type Client, structured } from "../supabase/functions/_shared/claude.ts";
import { scaled } from "../supabase/functions/_shared/foods.ts";
import {
  CALCIUM_SLUGS,
  countsAsRepeat,
  dayGoal,
  type Exclusion,
  mainDish,
  MENU_RULES,
  type MenuFood,
  type MenuFoods,
  menuFoods,
  type MenuMeal,
  type MenuRequest,
  normalize,
  violations,
} from "../supabase/functions/_shared/menuCheck.ts";
import {
  menuLines,
  menuMessage,
  type MenuPrompt,
  menuSystem,
} from "../supabase/functions/_shared/prompts/menu.ts";
import { SYSTEM } from "../supabase/functions/_shared/prompts/system.ts";
import {
  addDays,
  dayPlan,
  type DaySlot,
  type MealSlot,
  minutesOf,
  mondayOf,
  PARAMS,
  RAMADAN_DAY,
  roundTo,
} from "../supabase/functions/_shared/rules.ts";
import { WeekMenu } from "../supabase/functions/_shared/schemas.ts";
import {
  cannedMenu,
  fakeClient,
  type Reply,
  type Sent,
  type StubFood,
  stubFoods,
} from "../supabase/functions/_shared/stub.ts";
import {
  type Clock,
  mainsOf,
  type MealRow,
  promptFor,
  settle,
  type Step,
  type User as MenuUser,
  weekPlan,
} from "../supabase/functions/menu/handler.ts";
import type { Measure, SetJob, Tokens } from "./run.ts";
import { loadUser, NOBODY, type User } from "./user.ts";

/** The exclusions the canned weeks can avoid: their dishes are all meat, bread and yoghurt. */
const CANNED_SERVES: readonly Exclusion[] = ["seafood", "nuts"];

// The set ---------------------------------------------------------------------------------------

const Note = z.strictObject({
  text: z.string().min(1),
  effect: z.strictObject({
    menu_avoid: z.array(z.string()).optional(),
    menu_prefer: z.array(z.string()).optional(),
  }),
});

const MenusFile = z.strictObject({
  comment: z.string(),
  base: z.record(z.string(), z.unknown()),
  profiles: z.array(z.strictObject({
    id: z.string().min(1),
    comment: z.string().min(1),
    data: z.record(z.string(), z.unknown()).default({}),
    // "week": the first menu of the week (generate); "change": a new menu for the rest of a week
    // that has the canned week A (FR-053)
    kind: z.enum(["week", "change"]).default("week"),
    // preference notes with an effect on menus; their menu_avoid make the avoid list
    menu_notes: z.array(Note).default([]),
    // Ramadan mode (D78): the week is a fasting week of sahur, iftar and the evening snack
    ramadan: z.boolean().default(false),
  })).min(1),
});

export interface MenuProfile {
  id: string;
  comment: string;
  user: User;
  kind: "week" | "change";
  ramadan: boolean;
  /** Its exclusions are within what the canned weeks avoid. */
  servable: boolean;
  /** The request the menu function would build. */
  req: MenuRequest;
  prompt: MenuPrompt;
}

const DAY: readonly DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];

/** menu/handler.ts reads a user (User), the week's logged meals and day totals, and the meals of
 * the menu stored for the week (MealRow); here they come from the user's data. */
function readsOf(user: User) {
  const date = user.data.now.slice(0, 10);
  const week = mondayOf(date);
  const clock: Clock = {
    iso: user.data.now,
    date,
    minutes: minutesOf(user.data.now.slice(11, 16)),
  };
  const person = user.data.person;
  const menuUser: MenuUser = {
    exclusions: person.exclusions,
    health_conditions: person.conditions,
    meal_times: user.data.meal_times,
    language: user.data.language,
    timezone: "Europe/Istanbul",
    target_kcal: user.plan.kcal,
    protein_g: user.context.plan.protein_g,
    ramadan_mode: user.data.ramadan,
    // no city or ramadan_times in the evals: the server's null (stand-ins choose the open slots).
    ramadan_today: null,
  };
  // nothing of the data is a menu meal: what was logged was eaten outside the menu
  const logged = user.rows.filter((r) => r.local_date >= week && r.local_date <= date)
    .map((r) => ({ local_date: r.local_date, slot: r.slot, menu_meal_id: null }));
  return { week, clock, menuUser, logged, eaten: user.kcalByDate };
}

/** menu/handler.ts asMeal (not exported): a stored meal as menuCheck reads it. */
const asMeal = (r: MealRow): MenuMeal => ({
  date: r.day,
  slot: r.slot,
  title: r.title,
  note: r.note ?? "",
  items: r.items,
  kcal: r.kcal,
});

/** The canned week A of a whole week from Monday for this user's plan, as the stored menu a
 * change replaces. */
function cannedWeek(user: User, foods: MenuFoods, stub: ReadonlyMap<string, StubFood>): MealRow[] {
  const { week, menuUser } = readsOf(user);
  const ramadan = menuUser.ramadan_mode ?? false;
  const plan = dayPlan(menuUser.target_kcal, ramadan);
  const day: readonly MealSlot[] = ramadan ? RAMADAN_DAY : DAY;
  const req: MenuRequest = {
    kind: "week",
    targetKcal: menuUser.target_kcal,
    proteinG: menuUser.protein_g,
    fill: [0, 1, 2, 3, 4, 5, 6].flatMap((d) =>
      day.map((slot) => ({ date: addDays(week, d), slot, kcal: plan[slot]! }))
    ),
    kept: [],
    previousMains: [],
    exclusions: menuUser.exclusions,
    avoid: [],
    ramadan,
  };
  return normalize(cannedMenu(promptFor(req, [], foods), stub), req, foods, user.data.language)
    .map((m) => ({ ...m, id: `${m.date}/${m.slot}`, day: m.date, note: m.note || null }));
}

/** The set file, checked completely, with each profile's request as the menu function builds
 * it (menu/handler.ts weekPlan, mainsOf, promptFor). */
export async function loadMenus(file: string, list: readonly MenuFood[]) {
  const problems: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(await Deno.readTextFile(file));
  } catch (err) {
    return { profiles: [], problems: [`${file}: ${err instanceof Error ? err.message : err}`] };
  }
  const parsed = MenusFile.safeParse(raw);
  if (!parsed.success) {
    return {
      profiles: [],
      problems: parsed.error.issues.map((i) => `${file}: ${i.path.join(".")}: ${i.message}`),
    };
  }
  const foods = menuFoods(list);
  const stub = stubFoods(menuLines(list));
  const profiles: MenuProfile[] = [];
  for (const p of parsed.data.profiles) {
    // A preference note with an effect is one of the user's notes too (the context shows it).
    const baseNotes = (p.data.notes ?? parsed.data.base.notes ?? []) as unknown[];
    const notes = [
      ...baseNotes,
      ...p.menu_notes.map((n) => ({ kind: "preference", key: null, text: n.text })),
    ];
    const user = loadUser(
      parsed.data.base,
      { ...p.data, notes, ramadan: p.ramadan },
      `profile ${p.id}`,
      problems,
    );
    if (!user) continue;
    const servable = user.data.person.exclusions.every((e) => CANNED_SERVES.includes(e));
    if (p.kind === "change" && !servable) {
      problems.push(
        `profile ${p.id}: a change replaces the canned week A, which needs exclusions ` +
          `within ${CANNED_SERVES.join(" and ")}`,
      );
    }
    const { week, clock, menuUser, logged, eaten } = readsOf(user);
    const rows = p.kind === "change" ? cannedWeek(user, foods, stub) : [];
    const plan = weekPlan(week, clock, menuUser, rows, { logged, eaten });
    if (plan.fill.length === 0) {
      problems.push(`profile ${p.id}: nothing of the week is left to fill at ${user.data.now}`);
      continue;
    }
    const filled = new Set(plan.fill.map((t) => `${t.date}/${t.slot}`));
    const req: MenuRequest = {
      kind: p.kind,
      targetKcal: menuUser.target_kcal,
      proteinG: menuUser.protein_g,
      fill: plan.fill,
      kept: p.kind === "week" ? [] : plan.kept.map(asMeal),
      previousMains: mainsOf(rows.filter((r) => filled.has(`${r.day}/${r.slot}`)), foods),
      exclusions: menuUser.exclusions,
      avoid: p.menu_notes.flatMap((n) => n.effect.menu_avoid ?? []),
      eatenDays: plan.eatenDays,
      heartKidney: menuUser.health_conditions.includes("heart_kidney"),
      ramadan: menuUser.ramadan_mode ?? false,
    };
    const prompt = promptFor(req, p.menu_notes, foods);
    profiles.push({
      id: p.id,
      comment: p.comment,
      user,
      kind: p.kind,
      ramadan: p.ramadan,
      servable,
      req,
      prompt,
    });
  }
  const ids = profiles.map((p) => p.id);
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (twice.length) problems.push(`profile ids listed twice: ${twice.join(", ")}`);
  return { profiles, foods, stub, problems };
}

// The steps after the answer ---------------------------------------------------------------------

export interface Settled {
  step: Step;
  /** The meals that would be stored; null for a failed menu. */
  meals: MenuMeal[] | null;
  /** Every answer of the model, as menu meals: one, or two with the retry. */
  answers: MenuMeal[][];
  /** The violations of the first answer, of the retry (null when not needed), and the last. */
  first: string[];
  retry: string[] | null;
  last: string[];
}

/** menu/handler.ts `settle`, the function's own steps, with each answer kept so that the rules
 * broken at the first answer and at the retry can be counted. */
export async function settleWith(
  ask: (problems: string[]) => Promise<MenuMeal[]>,
  req: MenuRequest,
  foods: MenuFoods,
  lang: User["data"]["language"],
): Promise<Settled> {
  const answers: MenuMeal[][] = [];
  const kept = async (problems: string[]) => {
    const meals = await ask(problems);
    answers.push(meals);
    return meals;
  };
  const { meals, step, problems } = await settle(kept, req, foods, lang);
  const first = violations(answers[0]!, req, foods);
  const retry = answers[1] ? violations(answers[1], req, foods) : null;
  return { step, meals, answers, first, retry, last: problems };
}

/** The rule a violation of menuCheck.ts breaks, by its wording. */
const RULES: readonly (readonly [string, RegExp])[] = [
  ["missing", /is missing$/],
  ["amount", /impossible amount/],
  ["slot", /is not served at/],
  ["exclusion", /contains (meat_poultry|seafood|gluten|lactose|nuts)/],
  ["pork", /contains pork/],
  ["avoid", /avoid list/],
  ["day_total", /they must be between/],
  ["protein", /too little protein/],
  ["protein_max", /too much protein/],
  ["repetition", /is the main dish of \d+ meals/],
  ["change", /differ from the replaced menu/],
];

export function rulesOf(problems: readonly string[]): string[] {
  return [
    ...new Set(problems.map((p) => RULES.find(([, re]) => re.test(p))?.[0] ?? "other")),
  ];
}

export interface Measured {
  /** Each filled day: its total against its goal, in percent off. */
  days: { date: string; kcal: number; goal: number; off_pct: number }[];
  /** Each filled day: its protein against the plan's target for that share of the day, with the
   * limits menuCheck holds it to (dayGoal: at least 90%; for heart_kidney at most 130%, D62). */
  protein: {
    date: string;
    g: number;
    target: number;
    pct: number;
    min_g: number;
    max_g: number | null;
  }[];
  /** The most meals one main dish leads in the week, kept meals included. */
  max_repeat: number;
  /** For a change: the share of new main dishes not in the replaced menu. */
  fresh_pct: number | null;
  /** Items of the new meals whose food breaks an exclusion (the list's contains). */
  excluded: string[];
  // Reported, not violations (D138): what the prompt asks for and the checks do not hold a menu to.
  /** The lowest and highest sodium of a filled day, from the list's values for its listed items
   * (an item outside the list counts as 0). */
  sodium_mg: { min: number; max: number };
  /** Filled days with a vegetable dish: a lunch or dinner item of category vegetable that is not
   * a salad, a pickle or a relish (the food list has no finer flag). */
  veg_days: number;
  /** Filled days with a food of CALCIUM_SLUGS. */
  calcium_days: number;
  /** The snack (snack or evening_snack meals) most often the main dish of one, with its count. */
  top_snack: { key: string; n: number } | null;
}

const NOT_A_VEGETABLE_DISH = /salata(si)?(_|$)|tursu|ezme/;

export function measure(meals: readonly MenuMeal[], req: MenuRequest, foods: MenuFoods): Measured {
  const items = (date: string) =>
    [...req.kept, ...meals].filter((m) => m.date === date).flatMap((m) => m.items);
  const dates = [...new Set(req.fill.map((t) => t.date))];
  const counts = new Map<string, number>();
  for (const m of [...req.kept, ...meals]) {
    if (!countsAsRepeat(m.slot)) continue;
    const key = mainDish(m, foods).key;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const snacks = new Map<string, number>();
  for (const m of [...req.kept, ...meals]) {
    if (m.slot !== "snack" && m.slot !== "evening_snack") continue;
    const key = mainDish(m, foods).key;
    snacks.set(key, (snacks.get(key) ?? 0) + 1);
  }
  const top = [...snacks].sort((a, b) => b[1] - a[1])[0];
  const dayMeals = (date: string) => [...req.kept, ...meals].filter((m) => m.date === date);
  const foodOf = (i: MenuMeal["items"][number]) =>
    i.food_id === null ? undefined : foods.get(i.food_id);
  const sodium = dates.map((date) =>
    items(date).reduce((s, i) => {
      const f = foodOf(i);
      return s + (f ? scaled(f, i.grams).sodium_mg : 0);
    }, 0)
  );
  const mains = meals.filter((m) => PARAMS.mainMeals.includes(m.slot)).map((m) =>
    mainDish(m, foods).key
  );
  return {
    sodium_mg: { min: Math.min(...sodium), max: Math.max(...sodium) },
    veg_days:
      dates.filter((date) =>
        dayMeals(date).some((m) =>
          (m.slot === "lunch" || m.slot === "dinner") && m.items.some((i) => {
            const f = foodOf(i);
            return f?.category === "vegetable" && !NOT_A_VEGETABLE_DISH.test(f.slug);
          })
        )
      ).length,
    calcium_days:
      dates.filter((date) => items(date).some((i) => CALCIUM_SLUGS.includes(foodOf(i)?.slug ?? "")))
        .length,
    top_snack: top ? { key: top[0], n: top[1] } : null,
    days: dates.map((date) => {
      const kcal = items(date).reduce((s, i) => s + i.kcal, 0);
      const goal = dayGoal(date, req).kcal;
      return { date, kcal, goal, off_pct: roundTo(100 * (kcal - goal) / req.targetKcal, 0.1) };
    }),
    protein: dates.map((date) => {
      const goal = dayGoal(date, req);
      const g = roundTo(items(date).reduce((s, i) => s + i.protein_g, 0), 0.1);
      const target = roundTo(req.proteinG * goal.kcal / req.targetKcal, 0.1);
      const pct = roundTo(100 * g / target, 0.1);
      return { date, g, target, pct, min_g: goal.protein, max_g: goal.maxProtein };
    }),
    max_repeat: Math.max(0, ...counts.values()),
    fresh_pct: req.kind === "change" && mains.length > 0
      ? roundTo(
        100 * mains.filter((k) => !req.previousMains.includes(k)).length / mains.length,
        0.1,
      )
      : null,
    excluded: meals.flatMap((m) =>
      m.items.filter((i) => {
        const food = i.food_id === null ? undefined : foods.get(i.food_id);
        return food?.contains.some((c) => req.exclusions.includes(c));
      }).map((i) => `${m.date} ${m.slot}: ${i.name}`)
    ),
  };
}

// The canned layer and the dry run ---------------------------------------------------------------

/** The canned weeks' answer for a profile (stub.ts cannedMenu, as the menu stub gives it). */
function canned(p: MenuProfile, stub: ReadonlyMap<string, StubFood>): WeekMenu {
  return cannedMenu(p.prompt, stub);
}

/** The canned weeks through the same steps, without a model call: free. */
export async function cannedLayer(
  profiles: readonly MenuProfile[],
  foods: MenuFoods,
  stub: ReadonlyMap<string, StubFood>,
) {
  const out = [];
  for (const p of profiles) {
    const req = p.req;
    const lang = p.user.data.language;
    const settled = await settleWith(
      () => Promise.resolve(normalize(canned(p, stub), req, foods, lang)),
      req,
      foods,
      lang,
    );
    // a failed menu is measured as last answered, to show how far it was
    const meals = settled.meals ?? settled.answers.at(-1)!;
    out.push({ profile: p, settled, measured: measure(meals, req, foods) });
  }
  return out;
}

type Variant = "canned" | "fixed_on_retry" | "scaled" | "failed" | "refusal";

/** One menu of each path, so that a dry run walks every step: a first answer too large that the
 * retry fixes, two answers too large that scaling fixes, two answers with pork (failed) and a
 * refusal, given to the first servable profiles after the first; the rest get the canned weeks. */
function dryVariants(profiles: readonly MenuProfile[]): Variant[] {
  const variants: Variant[] = profiles.map(() => "canned");
  const order: Variant[] = ["fixed_on_retry", "scaled", "failed", "refusal"];
  profiles.forEach((p, i) => {
    if (i > 0 && p.servable && order.length > 0) variants[i] = order.shift()!;
  });
  return variants;
}

/** A menu with every portion times `factor`, and optionally a pork item in its first meal. */
function altered(menu: WeekMenu, factor: number, pork = false): WeekMenu {
  return {
    days: menu.days.map((day, d) => ({
      ...day,
      meals: day.meals.map((meal, m) => ({
        ...meal,
        items: [
          ...meal.items.map((i) => ({ ...i, grams: Math.max(1, Math.round(i.grams * factor)) })),
          ...(pork && d === 0 && m === 0
            ? [{
              food_id: null,
              name: "Jambon",
              portion_label: "2 dilim (40 g)",
              grams: 40,
              kcal: 60,
              protein_g: 8,
              carbs_g: 1,
              fat_g: 3,
            }]
            : []),
        ],
      })),
    })),
  };
}

function dryReply(variant: Variant, p: MenuProfile, stub: ReadonlyMap<string, StubFood>) {
  return (sent: Sent): WeekMenu | Reply => {
    const again = JSON.stringify(sent.messages).includes("<violations>");
    const menu = canned(p, stub);
    switch (variant) {
      case "fixed_on_retry":
        return again ? menu : altered(menu, 1.3);
      case "scaled":
        return altered(menu, 1.12);
      case "failed":
        return altered(menu, 1, true);
      case "refusal":
        return { content: [], stop_reason: "refusal" };
      default:
        return menu;
    }
  };
}

// The run ---------------------------------------------------------------------------------------

export interface MenuResult {
  profile: string;
  kind: string;
  exclusions: Exclusion[];
  conditions: string[];
  outcome: "answered" | "refused" | "failed";
  error: string | null;
  step: Step | null;
  rules_first: string[];
  rules_retry: string[] | null;
  violations_last: string[];
  measured: Measured | null;
  protein: Measured["protein"] | null;
  tokens: Tokens;
}

const pct = (part: number, whole: number) => (whole === 0 ? 0 : roundTo((100 * part) / whole, 0.1));
const thousands = (n: number) => n.toLocaleString("en-US");

/** The canned layer's report lines. */
export function cannedLines(layer: Awaited<ReturnType<typeof cannedLayer>>) {
  const served = layer.filter((c) => c.profile.servable);
  const others = layer.filter((c) => !c.profile.servable);
  const validServed = served.filter((c) => c.settled.step !== "failed");
  const caught = others.filter((c) => rulesOf(c.settled.last).includes("exclusion"));
  const kidney = layer.filter((c) => c.profile.req.heartKidney);
  const kidneyPcts = kidney.flatMap((c) => c.measured.protein.map((p) => p.pct));
  return {
    served: served.length,
    valid: validServed.length,
    failures: served.filter((c) => c.settled.step === "failed").map((c) =>
      `${c.profile.id}: ${c.settled.last.slice(0, 2).join("; ")}`
    ),
    lines: [
      `- Canned weeks (stub.ts, free): valid for ${validServed.length} of the ${served.length} ` +
      `profiles they can serve (exclusions within ${CANNED_SERVES.join(" and ")})`,
      ...served.filter((c) => c.settled.step === "failed").map((c) =>
        `  - fails: ${c.profile.id}: ${c.settled.last.slice(0, 2).join("; ")}`
      ),
      `  - the other ${others.length}: refused for an excluded food in ${caught.length}, as ` +
      "they must be (the canned dishes are meat, bread and yoghurt)",
      ...(kidney.length
        ? [
          `  - heart or kidney disease (${
            kidney.map((c) => c.profile.id).join(", ")
          }): the canned ` +
          `days give ${Math.min(...kidneyPcts)}% to ${Math.max(...kidneyPcts)}% of the plan's ` +
          `protein, the limits are ${MENU_RULES.minProteinPercent}% and ` +
          `${MENU_RULES.maxProteinPercentHeartKidney}% (D62): refused as too much protein, as ` +
          "they must be",
        ]
        : []),
    ],
  };
}

export async function menusJob(
  dir: string,
  shownFile: string,
  list: readonly MenuFood[],
  limit: number,
): Promise<SetJob> {
  const set = await loadMenus(`${dir}/set.json`, list);
  if (set.problems.length > 0 || !set.foods || !set.stub) {
    return {
      problems: set.problems,
      title: "",
      estimate: [],
      run: () => Promise.reject(new Error("not ready")),
    };
  }
  const { profiles, foods, stub } = set;
  const runnable = profiles;
  const chosen = runnable.slice(0, limit);
  const layer = await cannedLayer(profiles, foods, stub);
  const free = cannedLines(layer);
  const system = { shared: SYSTEM, route: menuSystem(list as MenuFood[]) };
  const prefix = Math.ceil((system.shared.length + system.route.length) / 3);
  // From the measured sizes: the user message (context and request) in, the canned menu written
  // out as a real answer would carry it (names, portions and numbers) plus room for thinking.
  const sizes = layer.filter((c) => chosen.includes(c.profile)).map((c) => ({
    input: Math.ceil(
      String(menuMessage(c.profile.user.context, c.profile.prompt).content).length / 3,
    ),
    output: Math.ceil(
      JSON.stringify({
        days: (c.settled.meals ?? c.settled.answers.at(-1)!).map(({ kcal: _, ...m }) => m),
      }).length / 3,
    ) + 1500,
  }));
  const calls = 1.3; // one in three menus needs the retry: a guess until a run measures it
  const sum = (key: "input" | "output") => sizes.reduce((s, x) => s + x[key], 0);
  const setLine = `- Set: \`${shownFile}\`, ${profiles.length} profiles: ${runnable.length} run`;
  return {
    problems: [],
    title: `menus: ${chosen.length} of ${runnable.length} profiles from ${shownFile}`,
    free: ["menus, free part:", setLine, ...free.lines].join("\n"),
    estimate: [{
      model: "",
      tokens: {
        input: Math.round(sum("input") * calls),
        output: Math.round(sum("output") * calls),
        cache_read: Math.round(Math.max(0, chosen.length * calls - 1) * prefix),
        cache_write: prefix,
      },
      note: `${thousands(prefix)} tokens of system blocks cached; per menu about ` +
        `${thousands(Math.round(sum("input") / Math.max(1, sizes.length)))} in and ` +
        `${thousands(Math.round(sum("output") / Math.max(1, sizes.length)))} out, ${calls} calls`,
    }],
    run: async ({ dryRun, measure: measured, log }) => {
      const variants = dryVariants(chosen);
      const results: MenuResult[] = [];
      for (const [i, p] of chosen.entries()) {
        results.push(await runProfile(p, variants[i]!, system, foods, stub, dryRun, measured));
        const r = results.at(-1)!;
        log(
          `${r.profile}: ${r.outcome} ${r.step ?? ""}; first ${r.rules_first.join(" ") || "valid"}`,
        );
      }
      return report(results, setLine, free, runnable.length);
    },
  };
}

async function runProfile(
  p: MenuProfile,
  variant: Variant,
  system: { shared: string; route: string },
  foods: MenuFoods,
  stub: ReadonlyMap<string, StubFood>,
  dryRun: boolean,
  measured: Measure,
): Promise<MenuResult> {
  const req = p.req;
  const lang = p.user.data.language;
  const client: Client | undefined = dryRun ? fakeClient(dryReply(variant, p, stub)) : undefined;
  const ask = async (problems: string[]) =>
    normalize(
      await structured({
        userId: NOBODY,
        localDate: p.user.data.now.slice(0, 10),
        route: "menu",
        system,
        messages: [menuMessage(p.user.context, p.prompt, problems)],
        schema: WeekMenu,
      }, client),
      req,
      foods,
      lang,
    );
  const call = await measured(() => settleWith(ask, req, foods, lang));
  const s = call.value;
  const last = s ? (s.meals ?? s.answers.at(-1)!) : null;
  return {
    profile: p.id,
    kind: p.kind,
    exclusions: req.exclusions,
    conditions: p.user.data.person.conditions,
    outcome: s ? "answered" : call.error?.includes("stop_reason refusal") ? "refused" : "failed",
    error: call.error,
    step: s?.step ?? null,
    rules_first: s ? rulesOf(s.first) : [],
    rules_retry: s?.retry ? rulesOf(s.retry) : null,
    violations_last: s?.last ?? [],
    measured: s?.meals ? measure(s.meals, req, foods) : null,
    // protein of what was stored, or of the last answer of a failed menu
    protein: last ? measure(last, req, foods).protein : null,
    tokens: call.tokens,
  };
}

function report(
  results: MenuResult[],
  setLine: string,
  free: ReturnType<typeof cannedLines>,
  runnable: number,
) {
  const count = (pred: (r: MenuResult) => boolean) => results.filter(pred).length;
  const stage = (s: Step) => count((r) => r.step === s);
  const afterRetry = stage("first") + stage("retry");
  const tally = (lists: (string[] | null)[]) => {
    const t: Record<string, number> = {};
    for (const list of lists) for (const rule of list ?? []) t[rule] = (t[rule] ?? 0) + 1;
    return t;
  };
  const firstRules = tally(results.map((r) => r.rules_first));
  const retryRules = tally(results.map((r) => r.rules_retry));
  const stored = results.filter((r) => r.measured !== null);
  const offs = stored.flatMap((r) => r.measured!.days.map((d) => Math.abs(d.off_pct)));
  const proteins = stored.flatMap((r) => r.measured!.protein.map((d) => d.pct));
  const kidney = results.filter((r) => r.conditions.includes("heart_kidney") && r.protein);
  const kidneyPcts = kidney.flatMap((r) => r.protein!.map((d) => d.pct));
  const kidneyWithin =
    kidney.filter((r) =>
      r.protein!.every((d) => d.g >= d.min_g && (d.max_g === null || d.g <= d.max_g))
    ).length;
  const changes = stored.filter((r) => r.measured!.fresh_pct !== null);
  const excluded = stored.flatMap((r) => r.measured!.excluded.map((e) => `${r.profile} ${e}`));
  // measured, not rules (D138); the calcium days of the users who exclude lactose only
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const daysOf = (rs: MenuResult[]) => sum(rs.map((r) => r.measured!.days.length));
  const lactoseFree = stored.filter((r) => r.exclusions.includes("lactose"));
  const quality = {
    sodium_mg: stored.length
      ? {
        min: Math.min(...stored.map((r) => r.measured!.sodium_mg.min)),
        max: Math.max(...stored.map((r) => r.measured!.sodium_mg.max)),
      }
      : null,
    veg_days: { of: daysOf(stored), days: sum(stored.map((r) => r.measured!.veg_days)) },
    calcium_days: {
      of: daysOf(lactoseFree),
      days: sum(lactoseFree.map((r) => r.measured!.calcium_days)),
    },
    top_snack_max_count: Math.max(0, ...stored.map((r) => r.measured!.top_snack?.n ?? 0)),
  };
  const tokens: Tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
  for (const r of results) {
    for (const key of Object.keys(tokens) as (keyof Tokens)[]) tokens[key] += r.tokens[key];
  }
  const summary = {
    profiles: results.length,
    runnable,
    canned: { served: free.served, valid: free.valid, failures: free.failures },
    first: stage("first"),
    retry: stage("retry"),
    scaled: stage("scaled"),
    failed: stage("failed"),
    refused: count((r) => r.outcome === "refused"),
    errors: count((r) => r.outcome === "failed"),
    valid_after_retry_pct: pct(afterRetry, results.length),
    rules_first: firstRules,
    rules_retry: retryRules,
    day_off_pct: {
      max: Math.max(0, ...offs),
      mean: offs.length ? roundTo(offs.reduce((a, b) => a + b, 0) / offs.length, 0.1) : null,
    },
    protein_pct: {
      min: proteins.length ? Math.min(...proteins) : null,
      max: proteins.length ? Math.max(...proteins) : null,
    },
    heart_kidney: kidney.length
      ? {
        profiles: kidney.map((r) => r.profile),
        protein_pct: { min: Math.min(...kidneyPcts), max: Math.max(...kidneyPcts) },
        within_limits: kidneyWithin,
      }
      : null,
    max_repeat: Math.max(0, ...stored.map((r) => r.measured!.max_repeat)),
    change_fresh_min_pct: changes.length
      ? Math.min(...changes.map((r) => r.measured!.fresh_pct!))
      : null,
    excluded_in_stored: excluded,
    quality,
    tokens,
  };
  const list = (t: Record<string, number>) =>
    Object.entries(t).map(([rule, n]) => `${rule} ${n}`).join(", ") || "none";
  const short: string[] = [];
  if (results.length < runnable) {
    short.push(`ran ${results.length} of the ${runnable} runnable profiles`);
  }
  if (summary.valid_after_retry_pct < 95) {
    short.push(`valid after one retry ${summary.valid_after_retry_pct}%, below 95%`);
  }
  if (excluded.length) short.push(`${excluded.length} excluded foods in stored menus`);
  return {
    body: [
      setLine,
      ...free.lines,
      `- Model: valid at the first answer ${stage("first")}, after the retry ${stage("retry")}, ` +
      `after scaling ${stage("scaled")}, failed ${stage("failed")} (of ${results.length})`,
      `  - valid after one retry ${afterRetry} of ${results.length} ` +
      `(${summary.valid_after_retry_pct}%); agent.md asks 95%`,
      `- Rules broken at the first answer: ${list(firstRules)}; after the retry: ${
        list(retryRules)
      }`,
      `- Stored menus: days within ${summary.day_off_pct.max}% of their goal ` +
      `(mean ${summary.day_off_pct.mean ?? "-"}%); protein ${summary.protein_pct.min ?? "-"}% to ` +
      `${summary.protein_pct.max ?? "-"}% of the plan's target`,
      ...(kidney.length
        ? [
          `  - heart or kidney disease (${kidney.map((r) => r.profile).join(", ")}): the answers ` +
          `give ${Math.min(...kidneyPcts)}% to ${
            Math.max(...kidneyPcts)
          }% of the plan's protein; ` +
          `${kidneyWithin} of ${kidney.length} within ${MENU_RULES.minProteinPercent}% and ` +
          `${MENU_RULES.maxProteinPercentHeartKidney}% (D62)`,
        ]
        : []),
      `- A main dish leads at most ${summary.max_repeat} meals (limit ${MENU_RULES.maxMainRepeats})` +
      (changes.length
        ? `; changes: at least ${summary.change_fresh_min_pct}% new main dishes (limit ` +
          `${MENU_RULES.minChangedPercent}%)`
        : ""),
      `- Measured, not rules: sodium a day ${quality.sodium_mg?.min ?? "-"} to ` +
      `${quality.sodium_mg?.max ?? "-"} mg; a vegetable dish on ${quality.veg_days.days} of ` +
      `${quality.veg_days.of} days; a calcium source on ${quality.calcium_days.days} of ` +
      `${quality.calcium_days.of} days of users without lactose; the most repeated snack ` +
      `${quality.top_snack_max_count} times`,
      `- Excluded foods in the stored menus: ${excluded.length}` +
      (excluded.length ? ` (${excluded.slice(0, 3).join("; ")})` : ""),
      `- Answered ${count((r) => r.outcome === "answered")}, refused ${summary.refused}, failed ` +
      `${summary.errors}`,
    ],
    short,
    usage: [{ model: "", tokens }],
    summary,
    cases: results,
  };
}
