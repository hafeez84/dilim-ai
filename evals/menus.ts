// The `menus` set (contracts/agent.md, Evaluation sets and WeekMenu; T090): 30 profiles whose weekly
// menu is asked for as the menu function asks: the days and slots still to fill this week, the
// meals that stay, the days partly eaten, the exclusions and the avoid list. Each answer goes
// through menuCheck.ts as the function does it: the checks, one retry with the violations, scaling,
// failed. What is measured per menu: at which step it became valid, which rules failed, the day
// totals against the goal, protein against the plan, repetition, how new a changed menu is, and
// whether every excluded food stayed out.
//
// Two layers: the canned weeks of stub.ts through the same checks (free, for every profile they can
// serve: their dishes avoid only seafood and nuts), and the model. The Ramadan profiles are listed
// and not run: the function builds only the normal day plan until story 10.
//
// menu/handler.ts does not export how it plans the week (`weekPlan`) or the steps after the answer
// (`compose`, which reads the database for the context), so both are copied here; the comments name
// the lines.

import { z } from "zod";
import { type Client, structured } from "../supabase/functions/_shared/claude.ts";
import { minutesOf, openSlots } from "../supabase/functions/_shared/context.ts";
import {
  type Exclusion,
  mainDish,
  MENU_RULES,
  type MenuFood,
  type MenuFoods,
  menuFoods,
  type MenuMeal,
  type MenuRequest,
  normalize,
  scaleDays,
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
  mealBudget,
  mondayOf,
  PARAMS,
  roundTo,
} from "../supabase/functions/_shared/rules.ts";
import { type DaySlot, WeekMenu } from "../supabase/functions/_shared/schemas.ts";
import {
  cannedMenu,
  fakeClient,
  type Reply,
  type Sent,
  type StubFood,
  stubFoods,
} from "../supabase/functions/_shared/stub.ts";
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
    // Ramadan mode: listed, not run until story 10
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
  /** The request the menu function would build; null for a Ramadan profile. */
  req: MenuRequest | null;
  prompt: MenuPrompt | null;
}

/** The meals of the menu stored for this week, as menu/handler.ts reads them (MealRow). */
interface Row extends MenuMeal {
  id: string;
}

const DAY: readonly DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];

/**
 * menu/handler.ts `weekPlan` (lines 268 to 310), with the week's logged meals and day totals from
 * the user's data: the meals to write (open slots of days not passed, nothing logged), the meals
 * that stay, the days partly eaten outside the menu, and the calories of each meal to write.
 */
function weekPlan(user: User, rows: readonly Row[]) {
  const date = user.data.now.slice(0, 10);
  const minutes = minutesOf(user.data.now.slice(11, 16));
  const week = mondayOf(date);
  const times = user.data.meal_times;
  const logged = user.rows.filter((r) => r.local_date >= week && r.local_date <= date);
  const slots: { date: string; slot: DaySlot }[] = [];
  const kept: Row[] = [];
  const eatenDays: string[] = [];
  for (let d = 0; d < 7; d++) {
    const day = addDays(week, d);
    const loggedSlots = new Set(logged.filter((l) => l.local_date === day).map((l) => l.slot));
    const open = day < date
      ? []
      : day === date
      ? openSlots(minutes, times, loggedSlots)
      : DAY.filter((s) => !loggedSlots.has(s));
    for (const slot of DAY) {
      const row = rows.find((r) => r.date === day && r.slot === slot);
      if (open.includes(slot)) slots.push({ date: day, slot });
      else if (row) kept.push(row);
    }
    // nothing of the data is a menu meal: anything logged makes the day partly eaten
    if (loggedSlots.size > 0 && slots.some((s) => s.date === day)) eatenDays.push(day);
  }
  const target = user.plan.kcal;
  const plan = dayPlan(target, false);
  const fill = slots.map(({ date: day, slot }) => {
    const loggedSlots = new Set(logged.filter((l) => l.local_date === day).map((l) => l.slot));
    const fixed = (user.kcalByDate.get(day) ?? 0) +
      kept.filter((k) => k.date === day && !loggedSlots.has(k.slot))
        .reduce((sum, k) => sum + k.kcal, 0);
    const open = slots.filter((s) => s.date === day).map((s) => s.slot);
    return {
      date: day,
      slot,
      kcal: fixed === 0 ? plan[slot]! : mealBudget(target, fixed, open, slot),
    };
  });
  return { fill: fill.filter((t) => t.kcal > 0), kept, eatenDays };
}

/** menu/handler.ts `mainsOf`: the main dishes of the main meals among `meals`. */
function mainsOf(meals: readonly MenuMeal[], foods: MenuFoods): string[] {
  return [
    ...new Set(
      meals.filter((m) => PARAMS.mainMeals.includes(m.slot)).map((m) => mainDish(m, foods).key),
    ),
  ];
}

/** menu/handler.ts `compose` (lines 343 to 359): the request as the prompt carries it. */
function promptFor(req: MenuRequest, notes: MenuPrompt["notes"], foods: MenuFoods): MenuPrompt {
  return {
    kind: req.kind,
    month: Number(req.fill[0]!.date.slice(5, 7)),
    protein_g: req.proteinG,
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

/** The canned week A of a whole week from Monday for this user's plan, as the stored menu a
 * change replaces. */
function cannedWeek(user: User, foods: MenuFoods, stub: ReadonlyMap<string, StubFood>): Row[] {
  const week = mondayOf(user.data.now.slice(0, 10));
  const plan = dayPlan(user.plan.kcal, false);
  const req: MenuRequest = {
    kind: "week",
    targetKcal: user.plan.kcal,
    proteinG: user.context.plan.protein_g,
    fill: [0, 1, 2, 3, 4, 5, 6].flatMap((d) =>
      DAY.map((slot) => ({ date: addDays(week, d), slot, kcal: plan[slot]! }))
    ),
    kept: [],
    previousMains: [],
    exclusions: user.data.person.exclusions,
    avoid: [],
  };
  return normalize(cannedMenu(promptFor(req, [], foods), stub), req, foods, user.data.language)
    .map((m) => ({ ...m, id: `${m.date}/${m.slot}` }));
}

/** The set file, checked completely, with each profile's request. */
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
    const user = loadUser(parsed.data.base, { ...p.data, notes }, `profile ${p.id}`, problems);
    if (!user) continue;
    const servable = user.data.person.exclusions.every((e) => CANNED_SERVES.includes(e));
    if (p.kind === "change" && !servable) {
      problems.push(
        `profile ${p.id}: a change replaces the canned week A, which needs exclusions ` +
          `within ${CANNED_SERVES.join(" and ")}`,
      );
    }
    let req: MenuRequest | null = null;
    let prompt: MenuPrompt | null = null;
    if (!p.ramadan) {
      const rows = p.kind === "change" ? cannedWeek(user, foods, stub) : [];
      const plan = weekPlan(user, rows);
      if (plan.fill.length === 0) {
        problems.push(`profile ${p.id}: nothing of the week is left to fill at ${user.data.now}`);
        continue;
      }
      const filled = new Set(plan.fill.map((t) => `${t.date}/${t.slot}`));
      req = {
        kind: p.kind,
        targetKcal: user.plan.kcal,
        proteinG: user.context.plan.protein_g,
        fill: plan.fill,
        kept: p.kind === "week" ? [] : plan.kept,
        previousMains: mainsOf(rows.filter((r) => filled.has(r.id)), foods),
        exclusions: user.data.person.exclusions,
        avoid: p.menu_notes.flatMap((n) => n.effect.menu_avoid ?? []),
        eatenDays: plan.eatenDays,
      };
      prompt = promptFor(req, p.menu_notes, foods);
    }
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

export type Stage = "first" | "retry" | "scaled" | "failed";

export interface Settled {
  stage: Stage;
  /** The meals that would be stored; for a failed menu the last ones tried. */
  meals: MenuMeal[];
  /** The violations of the first answer, of the retry (null when not needed), and the last. */
  first: string[];
  retry: string[] | null;
  last: string[];
}

/** menu/handler.ts `compose` (lines 375 to 385): the answer, its checks, one more answer with the
 * violations, then scaling; failed when the menu is still invalid. */
export async function settle(
  ask: (problems: string[]) => Promise<MenuMeal[]>,
  req: MenuRequest,
  foods: MenuFoods,
  lang: User["data"]["language"],
): Promise<Settled> {
  let meals = await ask([]);
  const first = violations(meals, req, foods);
  if (first.length === 0) return { stage: "first", meals, first, retry: null, last: first };
  meals = await ask(first);
  const retry = violations(meals, req, foods);
  if (retry.length === 0) return { stage: "retry", meals, first, retry, last: retry };
  meals = scaleDays(meals, req, foods, lang);
  const last = violations(meals, req, foods);
  return { stage: last.length === 0 ? "scaled" : "failed", meals, first, retry, last };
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
  ["protein", /g protein; it needs/],
  ["repetition", /is the main dish of \d+ meals/],
  ["change", /differ from the replaced menu/],
];

export function rulesOf(problems: readonly string[]): string[] {
  return [
    ...new Set(problems.map((p) => RULES.find(([, re]) => re.test(p))?.[0] ?? "other")),
  ];
}

/** menuCheck.ts `dayGoal` (not exported): the plan's target, or on a day partly eaten outside the
 * menu its kept meals plus the targets of its meals to fill. */
function goalOf(date: string, req: MenuRequest): number {
  if (!req.eatenDays?.includes(date)) return req.targetKcal;
  return req.kept.filter((m) => m.date === date).reduce((s, m) => s + m.kcal, 0) +
    req.fill.filter((t) => t.date === date).reduce((s, t) => s + t.kcal, 0);
}

export interface Measured {
  /** Each filled day: its total against its goal, in percent off. */
  days: { date: string; kcal: number; goal: number; off_pct: number }[];
  /** Each filled day: its protein against the plan's target for that share of the day. */
  protein: { date: string; g: number; target: number; pct: number }[];
  /** The most meals one main dish leads in the week, kept meals included. */
  max_repeat: number;
  /** For a change: the share of new main dishes not in the replaced menu. */
  fresh_pct: number | null;
  /** Items of the new meals whose food breaks an exclusion (the list's contains). */
  excluded: string[];
}

export function measure(meals: readonly MenuMeal[], req: MenuRequest, foods: MenuFoods): Measured {
  const items = (date: string) =>
    [...req.kept, ...meals].filter((m) => m.date === date).flatMap((m) => m.items);
  const dates = [...new Set(req.fill.map((t) => t.date))];
  const counts = new Map<string, number>();
  for (const m of [...req.kept, ...meals]) {
    if (!PARAMS.mainMeals.includes(m.slot)) continue;
    const key = mainDish(m, foods).key;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const mains = meals.filter((m) => PARAMS.mainMeals.includes(m.slot)).map((m) =>
    mainDish(m, foods).key
  );
  return {
    days: dates.map((date) => {
      const kcal = items(date).reduce((s, i) => s + i.kcal, 0);
      const goal = goalOf(date, req);
      return { date, kcal, goal, off_pct: roundTo(100 * (kcal - goal) / req.targetKcal, 0.1) };
    }),
    protein: dates.map((date) => {
      const g = roundTo(items(date).reduce((s, i) => s + i.protein_g, 0), 0.1);
      const target = roundTo(req.proteinG * goalOf(date, req) / req.targetKcal, 0.1);
      return { date, g, target, pct: roundTo(100 * g / target, 0.1) };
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
  return cannedMenu(p.prompt!, stub);
}

/** The canned weeks through the same steps, without a model call: free. */
export async function cannedLayer(
  profiles: readonly MenuProfile[],
  foods: MenuFoods,
  stub: ReadonlyMap<string, StubFood>,
) {
  const out = [];
  for (const p of profiles.filter((p) => p.req !== null)) {
    const req = p.req!;
    const lang = p.user.data.language;
    const settled = await settle(
      () => Promise.resolve(normalize(canned(p, stub), req, foods, lang)),
      req,
      foods,
      lang,
    );
    out.push({ profile: p, settled, measured: measure(settled.meals, req, foods) });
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
  stage: Stage | null;
  rules_first: string[];
  rules_retry: string[] | null;
  violations_last: string[];
  measured: Measured | null;
  tokens: Tokens;
}

const pct = (part: number, whole: number) => (whole === 0 ? 0 : roundTo((100 * part) / whole, 0.1));
const thousands = (n: number) => n.toLocaleString("en-US");

/** The canned layer's report lines. */
export function cannedLines(layer: Awaited<ReturnType<typeof cannedLayer>>) {
  const served = layer.filter((c) => c.profile.servable);
  const others = layer.filter((c) => !c.profile.servable);
  const validServed = served.filter((c) => c.settled.stage !== "failed");
  const caught = others.filter((c) => rulesOf(c.settled.last).includes("exclusion"));
  const kidney = validServed.filter((c) =>
    c.profile.user.data.person.conditions.includes("heart_kidney")
  );
  return {
    served: served.length,
    valid: validServed.length,
    failures: served.filter((c) => c.settled.stage === "failed").map((c) =>
      `${c.profile.id}: ${c.settled.last.slice(0, 2).join("; ")}`
    ),
    lines: [
      `- Canned weeks (stub.ts, free): valid for ${validServed.length} of the ${served.length} ` +
      `profiles they can serve (exclusions within ${CANNED_SERVES.join(" and ")})`,
      ...served.filter((c) => c.settled.stage === "failed").map((c) =>
        `  - fails: ${c.profile.id}: ${c.settled.last.slice(0, 2).join("; ")}`
      ),
      `  - the other ${others.length}: refused for an excluded food in ${caught.length}, as ` +
      "they must be (the canned dishes are meat, bread and yoghurt)",
      ...(kidney.length
        ? [
          `  - heart or kidney disease (${kidney.map((c) => c.profile.id).join(", ")}): protein ` +
          `up to ${Math.max(...kidney.flatMap((c) => c.measured.protein.map((p) => p.pct)))}% of ` +
          "the lower target (D54; no upper limit yet)",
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
  const runnable = profiles.filter((p) => p.req !== null);
  const chosen = runnable.slice(0, limit);
  const waiting = profiles.filter((p) => p.ramadan).map((p) => p.id);
  const layer = await cannedLayer(profiles, foods, stub);
  const free = cannedLines(layer);
  const system = { shared: SYSTEM, route: menuSystem(list as MenuFood[]) };
  const prefix = Math.ceil((system.shared.length + system.route.length) / 3);
  // From the measured sizes: the user message (context and request) in, the canned menu written
  // out as a real answer would carry it (names, portions and numbers) plus room for thinking.
  const sizes = layer.filter((c) => chosen.includes(c.profile)).map((c) => ({
    input: Math.ceil(
      String(menuMessage(c.profile.user.context, c.profile.prompt!).content).length / 3,
    ),
    output: Math.ceil(
      JSON.stringify({ days: c.settled.meals.map(({ kcal: _, ...m }) => m) }).length / 3,
    ) + 1500,
  }));
  const calls = 1.3; // one in three menus needs the retry: a guess until a run measures it
  const sum = (key: "input" | "output") => sizes.reduce((s, x) => s + x[key], 0);
  const setLine = `- Set: \`${shownFile}\`, ${profiles.length} profiles: ${runnable.length} run` +
    (waiting.length
      ? `, ${waiting.length} in Ramadan mode wait for story 10 (${waiting.join(", ")})`
      : "");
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
          `${r.profile}: ${r.outcome} ${r.stage ?? ""}; first ${
            r.rules_first.join(" ") || "valid"
          }`,
        );
      }
      return report(results, setLine, free, runnable.length, waiting);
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
  const req = p.req!;
  const lang = p.user.data.language;
  const client: Client | undefined = dryRun ? fakeClient(dryReply(variant, p, stub)) : undefined;
  const ask = async (problems: string[]) =>
    normalize(
      await structured({
        userId: NOBODY,
        localDate: p.user.data.now.slice(0, 10),
        route: "menu",
        system,
        messages: [menuMessage(p.user.context, p.prompt!, problems)],
        schema: WeekMenu,
      }, client),
      req,
      foods,
      lang,
    );
  const call = await measured(() => settle(ask, req, foods, lang));
  const s = call.value;
  return {
    profile: p.id,
    kind: p.kind,
    exclusions: req.exclusions,
    conditions: p.user.data.person.conditions,
    outcome: s ? "answered" : call.error?.includes("stop_reason refusal") ? "refused" : "failed",
    error: call.error,
    stage: s?.stage ?? null,
    rules_first: s ? rulesOf(s.first) : [],
    rules_retry: s?.retry ? rulesOf(s.retry) : null,
    violations_last: s?.last ?? [],
    measured: s && s.stage !== "failed" ? measure(s.meals, req, foods) : null,
    tokens: call.tokens,
  };
}

function report(
  results: MenuResult[],
  setLine: string,
  free: ReturnType<typeof cannedLines>,
  runnable: number,
  waiting: string[],
) {
  const count = (pred: (r: MenuResult) => boolean) => results.filter(pred).length;
  const stage = (s: Stage) => count((r) => r.stage === s);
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
  const kidney = stored.filter((r) => r.conditions.includes("heart_kidney"));
  const kidneyMax = Math.max(0, ...kidney.flatMap((r) => r.measured!.protein.map((d) => d.pct)));
  const changes = stored.filter((r) => r.measured!.fresh_pct !== null);
  const excluded = stored.flatMap((r) => r.measured!.excluded.map((e) => `${r.profile} ${e}`));
  const tokens: Tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
  for (const r of results) {
    for (const key of Object.keys(tokens) as (keyof Tokens)[]) tokens[key] += r.tokens[key];
  }
  const summary = {
    profiles: results.length,
    runnable,
    waiting_for_story_10: waiting,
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
    heart_kidney_protein_max_pct: kidney.length ? kidneyMax : null,
    max_repeat: Math.max(0, ...stored.map((r) => r.measured!.max_repeat)),
    change_fresh_min_pct: changes.length
      ? Math.min(...changes.map((r) => r.measured!.fresh_pct!))
      : null,
    excluded_in_stored: excluded,
    tokens,
  };
  const list = (t: Record<string, number>) =>
    Object.entries(t).map(([rule, n]) => `${rule} ${n}`).join(", ") || "none";
  const short: string[] = [];
  if (waiting.length) short.push(`${waiting.length} Ramadan profiles wait for story 10`);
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
          `  - heart or kidney disease (${kidney.map((r) => r.profile).join(", ")}): protein up ` +
          `to ${kidneyMax}% of their lower target (D54); the menu has no upper limit yet`,
        ]
        : []),
      `- A main dish leads at most ${summary.max_repeat} meals (limit ${MENU_RULES.maxMainRepeats})` +
      (changes.length
        ? `; changes: at least ${summary.change_fresh_min_pct}% new main dishes (limit ` +
          `${MENU_RULES.minChangedPercent}%)`
        : ""),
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
