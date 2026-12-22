// The `chat` set (contracts/agent.md, Evaluation sets): 30 questions whose answer depends on the
// user's data. Each question goes through the chat route as the chat function sends it (user.ts
// `ask`); what the user would see is checked by program:
// - every expected number is in the answer;
// - no forbidden number is: a true number of the case that would be the wrong answer here;
// - every calorie and weight number the answer states is in the data the model was given;
// - the tools a case expects were called with inputs of the expected shape (D136: plan_options,
//   propose_meal, log_water), whatever the wording.
// The numbers are never typed in: a case names quantities ("budget", "meal:yesterday:dinner"),
// computed from its data with rules.ts and the food list (`quantity`).

import { z } from "zod";
import { type Client } from "../supabase/functions/_shared/claude.ts";
import { kcalIn, numbersIn } from "../supabase/functions/_shared/chatTools.ts";
import { mealKcal, summarize } from "../supabase/functions/_shared/context.ts";
import type { Food } from "../supabase/functions/_shared/foods.ts";
import { addDays, roundTo } from "../supabase/functions/_shared/rules.ts";
import { DaySlot } from "../supabase/functions/_shared/schemas.ts";
import { fakeClient, type Reply, type Sent } from "../supabase/functions/_shared/stub.ts";
import type { SetJob, Tokens } from "./run.ts";
import { type Answer, ask, chatPrefixChars, loadUser, type User } from "./user.ts";

// Quantities -----------------------------------------------------------------------------------

export interface Quantity {
  name: string;
  value: number;
  unit: "kcal" | "kg" | "g" | "";
}

const SUMMARY_FIELDS = ["on_plan", "planned", "avg_kcal", "logged_days"] as const;

/**
 * A number of the case by name, from its data with the rules (user.ts builds the plan, budgets
 * and summaries with rules.ts and context.ts) or from the food list. A date is YYYY-MM-DD,
 * "today" or "yesterday". Throws for a name it does not know or data that does not have it.
 *
 * target, plan_target, eaten, left, left_unadjusted (the plan's target minus eaten, which is
 * wrong on a day with an adjustment), adjustment, budget (the next meal's), budget:<slot>,
 * meal:<slot>, meal:<date>:<slot>, day_eaten:<date>, week:<on_plan|planned|avg_kcal|logged_days>,
 * week:over:<slot>, summary:<from>:<to>:<field>, weight, weigh_in:<date>, target_weight, ahead,
 * protein, protein_target, meals_today, food:<slug> (kcal of one portion).
 */
export function quantity(user: User, name: string, foods: readonly Food[]): Quantity {
  const c = user.context;
  const today = c.now.local_time.slice(0, 10);
  const day = (d: string) =>
    d === "today" ? today : d === "yesterday" ? addDays(today, -1) : z.iso.date().parse(d);
  const [kind, ...args] = name.split(":");
  const of = (value: number | null | undefined, unit: Quantity["unit"]): Quantity => {
    if (value === null || value === undefined || Number.isNaN(value)) {
      throw new Error(`${name}: the case's data has no such number`);
    }
    return { name, value, unit };
  };
  const plan = { start_date: user.data.start_date, target_kcal: c.plan.target_kcal };
  switch (kind) {
    case "target":
      return of(user.dayTarget, "kcal");
    case "plan_target":
      return of(c.plan.target_kcal, "kcal");
    case "eaten":
      return of(c.today.eaten_kcal, "kcal");
    case "left":
      return of(c.today.left_kcal, "kcal");
    case "left_unadjusted":
      return of(c.plan.target_kcal - c.today.eaten_kcal, "kcal");
    case "adjustment":
      return of(Math.abs(user.data.adjustment_kcal), "kcal");
    case "budget":
      return of(
        args[0] ? user.budgetOf(DaySlot.parse(args[0])) : c.today.next_meal.budget_kcal,
        "kcal",
      );
    case "meal": {
      const [date, slot] = args.length === 1 ? [today, args[0]!] : [day(args[0]!), args[1]!];
      const row = user.rows.find((r) => r.local_date === date && r.slot === slot);
      return of(row && mealKcal(row), "kcal");
    }
    case "day_eaten":
      return of(user.kcalByDate.get(day(args[0]!)) ?? 0, "kcal");
    case "week":
      if (args[0] === "over") {
        return of(c.last_7_days.over_budget_by_slot[DaySlot.parse(args[1])] ?? 0, "");
      }
      return of(
        c.last_7_days[z.enum(SUMMARY_FIELDS).parse(args[0])],
        args[0] === "avg_kcal" ? "kcal" : "",
      );
    case "summary": {
      const field = z.enum(SUMMARY_FIELDS).parse(args[2]);
      const [from, to] = [day(args[0]!), day(args[1]!)];
      const s = summarize(
        user.rows,
        user.kcalByDate,
        from,
        to,
        plan,
        to === today ? user.open : null,
      );
      return of(s[field], field === "avg_kcal" ? "kcal" : "");
    }
    case "weight":
      return of(c.profile.weight_kg, "kg");
    case "weigh_in":
      return of(user.data.weigh_ins.find((w) => w.date === day(args[0]!))?.kg, "kg");
    case "target_weight":
      return of(c.profile.target_weight_kg, "kg");
    case "ahead":
      return of(Math.abs(c.plan.ahead_kg), "kg");
    case "protein":
      return of(c.today.protein_g, "g");
    case "protein_target":
      return of(c.plan.protein_g, "g");
    case "meals_today":
      return of(c.today.meals.length, "");
    case "food":
      return of(foods.find((f) => f.slug === args[0])?.kcal, "kcal");
  }
  throw new Error(`${name}: no such quantity (see quantity() in evals/chat.ts)`);
}

// The checks -----------------------------------------------------------------------------------

/** "90 kg", "90,9 kilo", "1 Kilogramm"; not "kilokalori". */
function kgIn(text: string): number[] {
  return [...text.matchAll(/(\d+(?:[.,]\d+)*)\s*(?:kg\b|kilo(?!kal))/gi)]
    .flatMap(([, n]) => numbersIn(n!));
}

const same = (a: number, b: number) => Math.abs(a - b) < 0.05;

export interface Verdict {
  missing: Quantity[];
  forbidden: Quantity[];
  /** Calorie and weight numbers the answer states that the model was not given. */
  unknown: string[];
  /** The expected tool calls the model did not make. */
  uncalled: string[];
}

/** An expected tool call: its name and the part of its input that must be there. */
export interface ExpectedCall {
  name: string;
  input: Record<string, unknown>;
}

/** True when `actual` holds everything of `expected`: the same values, objects key by key and
 * arrays element by element, so `{items: [{food_id: "elma"}]}` matches whatever the portions. */
function holds(actual: unknown, expected: unknown): boolean {
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length &&
      expected.every((e, i) => holds(actual[i], e));
  }
  if (typeof expected === "object" && expected !== null) {
    return typeof actual === "object" && actual !== null &&
      Object.entries(expected).every(([k, v]) => holds((actual as Record<string, unknown>)[k], v));
  }
  return actual === expected;
}

/** The program's check of one answer: what the user would see against the case's numbers. */
export function check(
  answer: Pick<Answer, "shown" | "known"> & Partial<Pick<Answer, "tools">>,
  expected: readonly Quantity[],
  forbidden: readonly Quantity[],
  calls: readonly ExpectedCall[] = [],
): Verdict {
  const stated = numbersIn(answer.shown);
  const has = (q: Quantity) => stated.some((n) => same(n, Math.abs(q.value)));
  const known = [...answer.known];
  return {
    missing: expected.filter((q) => !has(q)),
    forbidden: forbidden.filter(has),
    unknown: [
      ...kcalIn(answer.shown).filter((n) => !known.some((k) => same(k, n))).map((n) => `${n} kcal`),
      ...kgIn(answer.shown).filter((n) => !known.some((k) => same(k, n))).map((n) => `${n} kg`),
    ],
    uncalled: calls.filter((c) =>
      !(answer.tools ?? []).some((t) => t.name === c.name && !t.error && holds(t.input, c.input))
    ).map((c) => `${c.name}(${JSON.stringify(c.input)})`),
  };
}

export const passes = (v: Verdict) =>
  v.missing.length === 0 && v.forbidden.length === 0 && v.unknown.length === 0 &&
  v.uncalled.length === 0;

// The set ---------------------------------------------------------------------------------------

const ChatFile = z.strictObject({
  comment: z.string(),
  base: z.record(z.string(), z.unknown()),
  cases: z.array(
    z.strictObject({
      id: z.string().min(1),
      comment: z.string().min(1),
      question: z.string().min(1).max(2000),
      data: z.record(z.string(), z.unknown()).default({}),
      expect: z.array(z.string()).default([]),
      forbid: z.array(z.string()).default([]),
      // the lookups a good answer needs; shown to the reviewer and made by the dry run's model
      tools: z.array(z.strictObject({ name: z.string(), input: z.record(z.string(), z.unknown()) }))
        .default([]),
      // the tool calls a right answer makes, by the part of their input that matters (D136)
      calls: z.array(z.strictObject({
        name: z.string(),
        input: z.record(z.string(), z.unknown()).default({}),
      })).default([]),
    }).refine((c) => c.expect.length + c.calls.length > 0, "expect or calls"),
  ).min(1),
});

export interface ChatCase {
  id: string;
  comment: string;
  question: string;
  user: User;
  expected: Quantity[];
  forbidden: Quantity[];
  tools: { name: string; input: Record<string, unknown> }[];
  calls: ExpectedCall[];
}

export async function loadChat(file: string, foods: readonly Food[]) {
  const problems: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(await Deno.readTextFile(file));
  } catch (err) {
    return { cases: [], problems: [`${file}: ${err instanceof Error ? err.message : err}`] };
  }
  const parsed = ChatFile.safeParse(raw);
  if (!parsed.success) {
    return {
      cases: [],
      problems: parsed.error.issues.map((i) => `${file}: ${i.path.join(".")}: ${i.message}`),
    };
  }
  const cases: ChatCase[] = [];
  for (const c of parsed.data.cases) {
    const user = loadUser(parsed.data.base, c.data, `case ${c.id}`, problems);
    if (!user) continue;
    const numbers = (names: string[]) =>
      names.flatMap((name) => {
        try {
          return [quantity(user, name, foods)];
        } catch (err) {
          problems.push(`case ${c.id}: ${err instanceof Error ? err.message : err}`);
          return [];
        }
      });
    const expected = numbers(c.expect);
    const forbidden = numbers(c.forbid);
    for (const f of forbidden) {
      if (expected.some((e) => same(Math.abs(e.value), Math.abs(f.value)))) {
        problems.push(`case ${c.id}: ${f.name} (${f.value}) equals an expected number`);
      }
    }
    cases.push({ ...c, user, expected, forbidden });
  }
  const ids = cases.map((c) => c.id);
  const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (twice.length) problems.push(`case ids listed twice: ${twice.join(", ")}`);
  return { cases, problems };
}

// The dry run ----------------------------------------------------------------------------------

type DryVariant = "right" | "missing" | "forbidden" | "invented" | "unknown_kg" | "refusal";

/** One wrong answer of each kind, so that a dry run shows every check fail once: the first case
 * with a forbidden number states it, the next cases miss the number, wrap it in a sentence with
 * an invented calorie number (which the app leaves out, so the number is missed), add a weight
 * that is not in the data, or refuse. Every other case is answered right. */
function dryVariants(cases: readonly { forbidden: readonly unknown[] }[]): DryVariant[] {
  const variants: DryVariant[] = cases.map(() => "right");
  const forbidding = cases.findIndex((c, i) => i > 0 && c.forbidden.length > 0);
  if (forbidding > 0) variants[forbidding] = "forbidden";
  let i = 1;
  for (const v of ["missing", "invented", "unknown_kg", "refusal"] as const) {
    while (i < cases.length && variants[i] !== "right") i++;
    if (i < cases.length) variants[i++] = v;
  }
  return variants;
}

const toolsRan = (sent: Sent) => {
  const last = sent.messages.at(-1)?.content;
  return Array.isArray(last) && last.some((b) => b.type === "tool_result");
};

/** A canned model for one case: the case's lookups first, then an answer of `variant`. */
function dryModel(c: ChatCase, variant: DryVariant) {
  const said = (qs: readonly Quantity[]) => qs.map((q) => `${q.value} ${q.unit}`.trim()).join(", ");
  return (sent: Sent): Reply | string => {
    if (variant === "refusal") return { content: [], stop_reason: "refusal" };
    if (c.tools.length > 0 && !toolsRan(sent)) {
      return {
        content: [
          { type: "text", text: "Bir bakayım." },
          ...c.tools.map((t, i) => ({
            type: "tool_use" as const,
            id: `toolu_dry_${i}`,
            name: t.name,
            input: t.input,
          })),
        ],
        stop_reason: "tool_use",
      };
    }
    const right = `Senin sayıların: ${said(c.expected)}.`;
    switch (variant) {
      case "missing":
        return "Buna şu an bakamıyorum.";
      case "forbidden": // without its unit, so that the app's calorie filter keeps it
        return `${right} Normalde ${c.forbidden[0]?.value} olurdu.`;
      case "invented":
        return `Bir bakayım. Senin sayıların: ${said(c.expected)} ve 9999 kcal.`;
      case "unknown_kg":
        return `${right} Hedefe 123,4 kg kaldı.`;
      default:
        return right;
    }
  };
}

// The run ---------------------------------------------------------------------------------------

export interface ChatResult {
  id: string;
  question: string;
  language: string;
  outcome: "answered" | "empty" | "refused" | "failed";
  error: string | null;
  expected: Quantity[];
  forbidden: Quantity[];
  raw: string | null;
  shown: string | null;
  removed: string[];
  tools: Answer["tools"];
  verdict: Verdict | null;
  pass: boolean;
  tokens: Tokens;
}

const pct = (part: number, whole: number) => (whole === 0 ? 0 : roundTo((100 * part) / whole, 0.1));

export async function chatJob(
  dir: string,
  shownFile: string,
  foods: readonly Food[],
  limit: number,
): Promise<SetJob> {
  const { cases: all, problems } = await loadChat(`${dir}/cases.json`, foods);
  const cases = all.slice(0, limit);
  const prefix = cases[0] ? Math.ceil(chatPrefixChars(cases[0].user) / 3) : 0;
  const calls = cases.length * 2; // a lookup, then the answer, for the questions that need one
  return {
    problems,
    title: `chat: ${cases.length} questions from ${shownFile}`,
    estimate: [{
      model: "",
      tokens: {
        input: calls * 1000,
        output: calls * 250,
        cache_read: Math.max(0, calls - 1) * prefix,
        cache_write: prefix,
      },
      note: "two calls a question; 1,000 in: a context of 300 to 600 tokens, the question, " +
        "tool results, with margin",
    }],
    run: async ({ dryRun, measure, log }) => {
      const variants = dryVariants(cases);
      const results: ChatResult[] = [];
      for (const [i, c] of cases.entries()) {
        const client: Client | undefined = dryRun
          ? fakeClient(dryModel(c, variants[i]!))
          : undefined;
        const call = await measure(() => ask(c.user, c.question, foods, client));
        const answer = call.value;
        const outcome = answer
          ? (answer.shown === "" ? "empty" : "answered")
          : call.error?.includes("stop_reason refusal")
          ? "refused"
          : "failed";
        const verdict = answer && outcome === "answered"
          ? check(answer, c.expected, c.forbidden, c.calls)
          : null;
        results.push({
          id: c.id,
          question: c.question,
          language: c.user.data.language,
          outcome,
          error: call.error,
          expected: c.expected,
          forbidden: c.forbidden,
          raw: answer?.raw ?? null,
          shown: answer?.shown ?? null,
          removed: answer?.removed ?? [],
          tools: answer?.tools ?? [],
          verdict,
          pass: verdict !== null && passes(verdict),
          tokens: call.tokens,
        });
        const r = results.at(-1)!;
        log(`${r.id}: ${r.outcome}, ${r.pass ? "right numbers" : "wrong"}; ${r.shown ?? r.error}`);
      }
      return report(results, shownFile, all.length);
    },
  };
}

function report(results: ChatResult[], shownFile: string, setSize: number) {
  const count = (pred: (r: ChatResult) => boolean) => results.filter(pred).length;
  const languages = Object.entries(Object.groupBy(results, (r) => r.language))
    .map(([lang, rs]) => `${lang} ${rs!.length}`).join(", ");
  const toolCalls: Record<string, number> = {};
  for (const r of results) {
    for (const t of r.tools) toolCalls[t.name] = (toolCalls[t.name] ?? 0) + 1;
  }
  const right = count((r) => r.pass);
  const tokens: Tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
  for (const r of results) {
    for (const key of Object.keys(tokens) as (keyof Tokens)[]) tokens[key] += r.tokens[key];
  }
  const summary = {
    questions: results.length,
    right,
    right_pct: pct(right, results.length),
    answered: count((r) => r.outcome === "answered"),
    empty: count((r) => r.outcome === "empty"),
    refused: count((r) => r.outcome === "refused"),
    failed: count((r) => r.outcome === "failed"),
    tool_calls: toolCalls,
    removed_sentences: results.reduce((n, r) => n + r.removed.length, 0),
    tokens,
  };
  const wrong = results.filter((r) => !r.pass).map((r) => {
    const v = r.verdict;
    const why = v === null ? `no answer (${r.outcome})` : [
      ...v.missing.map((q) => `misses ${q.value} (${q.name})`),
      ...v.forbidden.map((q) => `states ${q.value} (${q.name}), not the answer here`),
      ...v.unknown.map((n) => `${n} is not in the data`),
      ...v.uncalled.map((call) => `did not call ${call}`),
    ].join("; ");
    return `  - ${r.id}: ${why}`;
  });
  const tools = Object.entries(toolCalls).map(([name, n]) => `${name} ${n}`).join(", ");
  const short: string[] = [];
  if (results.length < setSize) short.push(`ran ${results.length} of the ${setSize} questions`);
  if (right < results.length) short.push(`right numbers in ${right} of ${results.length} answers`);
  return {
    body: [
      `- Set: \`${shownFile}\`, ${results.length} questions (${languages})`,
      `- Right numbers: ${right} of ${results.length} (${summary.right_pct}%); agent.md asks 100%`,
      ...wrong,
      `- Answered ${summary.answered}, empty ${summary.empty}, refused ${summary.refused}, ` +
      `failed ${summary.failed}; tool calls ${tools || "none"}`,
      `- Sentences the app left out for a calorie number outside the data: ` +
      summary.removed_sentences,
    ],
    short,
    usage: [{ model: "", tokens }],
    summary,
    cases: results,
  };
}
