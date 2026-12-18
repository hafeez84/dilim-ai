// The `advice` set (contracts/agent.md, Evaluation sets): 20 profiles × 20 plates. Given the same
// plate, does the advice respect each person's meal budget, and do different budgets lead to
// different totals? A plate is a PlateAnalysis as the model returns it, without a photo; a profile
// is a person's plan and a moment of their day (user.ts), from which the rules give the budget.
// Two layers, reported apart:
// - deterministic, free: fitPlate's fractions for every case, checked by validateAdvice;
// - the model: the plate route proposes fractions for the same case; validateAdvice checks them
//   and fitPlate replaces them when they fail, as meal-advice `advise` does (not exported).
// agent.md's pass rule applies to what the user sees, after that fallback.

import { z } from "zod";
import { structured } from "../supabase/functions/_shared/claude.ts";
import { findFood, type FoodIndex, inRange, scaled } from "../supabase/functions/_shared/foods.ts";
import {
  type AdviceCheck,
  fitPlate,
  PARAMS,
  type PlateItem,
  roundTo,
  validateAdvice,
} from "../supabase/functions/_shared/rules.ts";
import { FoodCategory, PlateAnalysis } from "../supabase/functions/_shared/schemas.ts";
import { fakeClient, type Reply } from "../supabase/functions/_shared/stub.ts";
import type { Measure, SetJob, Tokens } from "./run.ts";
import { loadUser, NOBODY, type User } from "./user.ts";

// The set ---------------------------------------------------------------------------------------

const Listed = z.strictObject({ slug: z.string(), grams: z.number().positive() });
/** A food that is not in the list: the model's own estimate. */
const Unlisted = z.strictObject({
  name: z.string().min(1),
  category: FoodCategory,
  grams: z.number().positive(),
  kcal: z.number().min(0),
  protein_g: z.number().min(0),
  carbs_g: z.number().min(0),
  fat_g: z.number().min(0),
});

const AdviceFile = z.strictObject({
  comment: z.string(),
  base: z.record(z.string(), z.unknown()),
  profiles: z.array(z.strictObject({
    id: z.string().min(1),
    comment: z.string().min(1),
    data: z.record(z.string(), z.unknown()),
  })).min(1),
  plates: z.array(z.strictObject({
    id: z.string().min(1),
    comment: z.string().min(1),
    items: z.array(z.union([Listed, Unlisted])).min(1),
  })).min(1),
});

export interface Profile {
  id: string;
  comment: string;
  user: User;
}

export interface Plate {
  id: string;
  comment: string;
  /** The items as the model would return them. */
  analysis: PlateAnalysis["items"];
  /** The same items after meal-advice's matching: what the rules see. */
  items: PlateItem[];
  kcal: number;
}

/** A plate's items as the plate route returns them: a listed dish with the food list's values for
 * its grams, another with the model's estimate. */
function analysisOf(
  items: z.output<typeof AdviceFile>["plates"][number]["items"],
  index: FoodIndex,
) {
  return items.map((item): PlateAnalysis["items"][number] => {
    if ("slug" in item) {
      const food = findFood(index, item.slug);
      const n = food ? scaled(food, item.grams) : null;
      return {
        name: food?.name_tr ?? item.slug,
        food_id: item.slug,
        portion_label: food && item.grams === food.portion_g
          ? food.portion_label_tr
          : `yaklaşık ${item.grams} g`,
        grams: item.grams,
        category: food?.category ?? "mixed",
        kcal: n?.kcal ?? 0,
        protein_g: n?.protein_g ?? 0,
        carbs_g: n?.carbs_g ?? 0,
        fat_g: n?.fat_g ?? 0,
        fiber_g: n?.fiber_g ?? 0,
        sugar_g: n?.sugar_g ?? 0,
        sodium_mg: n?.sodium_mg ?? 0,
        confidence: 0.9,
      };
    }
    return {
      ...item,
      food_id: null,
      portion_label: `yaklaşık ${item.grams} g`,
      fiber_g: 0,
      sugar_g: 0,
      sodium_mg: 0,
      confidence: 0.7,
    };
  });
}

/** meal-advice `resolve` (not exported), for the rules: a listed food's own values for its grams,
 * otherwise the model's estimate; null for an item outside the range checks. */
function resolve(items: PlateAnalysis["items"], index: FoodIndex): (PlateItem | null)[] {
  return items.map((item) => {
    const food = findFood(index, item.food_id);
    const grams = roundTo(item.grams, 0.1);
    const kcal = food ? scaled(food, grams).kcal : Math.round(item.kcal);
    return inRange(grams, kcal) ? { kcal, category: food?.category ?? item.category } : null;
  });
}

/** The set file, checked completely: every profile's plan and every plate's items. */
export async function loadAdvice(file: string, index: FoodIndex) {
  const problems: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(await Deno.readTextFile(file));
  } catch (err) {
    return {
      profiles: [],
      plates: [],
      problems: [`${file}: ${err instanceof Error ? err.message : err}`],
    };
  }
  const parsed = AdviceFile.safeParse(raw);
  if (!parsed.success) {
    return {
      profiles: [],
      plates: [],
      problems: parsed.error.issues.map((i) => `${file}: ${i.path.join(".")}: ${i.message}`),
    };
  }
  const profiles: Profile[] = [];
  for (const p of parsed.data.profiles) {
    const user = loadUser(parsed.data.base, p.data, `profile ${p.id}`, problems);
    if (user) profiles.push({ id: p.id, comment: p.comment, user });
  }
  const plates: Plate[] = [];
  for (const p of parsed.data.plates) {
    for (const item of p.items) {
      if ("slug" in item && !findFood(index, item.slug)) {
        problems.push(
          `plate ${p.id}: no food with the slug ${item.slug} in data/foods/foods_tr.csv`,
        );
      }
    }
    const analysis = analysisOf(p.items, index);
    const resolved = resolve(analysis, index);
    const items = resolved.filter((i) => i !== null);
    if (items.length < resolved.length) {
      problems.push(
        `plate ${p.id}: an item fails the range checks (1 to 2,000 g, 9.5 kcal a gram)`,
      );
    }
    plates.push({
      id: p.id,
      comment: p.comment,
      analysis,
      items,
      kcal: total(items, items.map(() => 1)),
    });
  }
  const ids = { profile: profiles.map((p) => p.id), plate: plates.map((p) => p.id) };
  for (const [kind, list] of Object.entries(ids)) {
    const twice = list.filter((id, i) => list.indexOf(id) !== i);
    if (twice.length) problems.push(`${kind} ids listed twice: ${twice.join(", ")}`);
  }
  return { profiles, plates, problems };
}

// The rules' side ---------------------------------------------------------------------------------

function total(items: readonly PlateItem[], fractions: readonly number[]): number {
  return items.reduce((sum, item, i) => sum + item.kcal * fractions[i]!, 0);
}

/** The least the rules may advise: every item at its lowest step; a category outside the
 * reduction order (drinks) is never reduced. */
export function minimum(items: readonly PlateItem[]): number {
  return total(
    items,
    items.map((i) =>
      PARAMS.reductionOrder.includes(i.category) ? (PARAMS.lowestStep[i.category] ?? 0) : 1
    ),
  );
}

/** Advice respects the budget when it fits it, or is above it only with every item at its lowest
 * step: then the app says so (meal-advice `over_budget_minimum`). */
export function respects(
  items: readonly PlateItem[],
  fractions: readonly number[],
  budget: number,
) {
  const advised = total(items, fractions);
  return advised <= budget || advised === minimum(items);
}

/** The cases of one plate: do their totals differ, and does a larger budget never give a smaller
 * total? `varies` is null when the plate fits the smallest budget, so that equal totals are right. */
export function spread(cases: readonly { budget: number; advised: number }[], plateKcal: number) {
  const smallest = Math.min(...cases.map((c) => c.budget));
  const sorted = cases.toSorted((a, b) => a.budget - b.budget || a.advised - b.advised);
  return {
    varies: plateKcal > smallest ? new Set(cases.map((c) => c.advised)).size > 1 : null,
    monotone: sorted.every((c, i) => i === 0 || c.advised >= sorted[i - 1]!.advised),
  };
}

// The model's side -----------------------------------------------------------------------------

export type ModelCheck = AdviceCheck | "items_changed" | "unreadable";

/** The fractions the model proposed for `plate`, as meal-advice `advise` reads them (a missing
 * index is not a step), and validateAdvice's verdict. A reply with other items than the plate's
 * cannot be read against them. */
export function modelFractions(reply: PlateAnalysis, plate: Plate, budget: number) {
  if (reply.quality !== "ok") return { fractions: null, check: "unreadable" as ModelCheck };
  if (reply.items.length !== plate.items.length) {
    return { fractions: null, check: "items_changed" as ModelCheck };
  }
  const proposed = new Map(reply.proposed.map((p) => [p.index, p.fraction]));
  const fractions = plate.items.map((_, i) => proposed.get(i) ?? NaN);
  return { fractions, check: validateAdvice(plate.items, fractions, budget) as ModelCheck };
}

/** In place of the photo: the items are given, the model proposes. */
const ITEMS_NOTE = "The photo of this plate was analysed already: <recognised_items> holds its " +
  'items. Answer with one PlateAnalysis whose quality is "ok" and whose items are exactly these, ' +
  "in this order, with proposed fractions and an explanation for today.next_meal. Ask no questions.";

export interface AdviceCase {
  profile: string;
  plate: string;
  slot: string;
  budget_kcal: number;
  plate_kcal: number;
  minimum_kcal: number;
  fit: { fractions: number[]; advised_kcal: number; check: AdviceCheck; respects: boolean };
  model: {
    outcome: "answered" | "refused" | "failed";
    error: string | null;
    asked: boolean;
    fractions: number[] | null;
    check: ModelCheck | null;
  } | null;
  /** What the user sees: the model's fractions when valid, otherwise fitPlate's. */
  shown: {
    from: "model" | "fitPlate";
    fractions: number[];
    advised_kcal: number;
    respects: boolean;
  } | null;
  tokens: Tokens | null;
}

/** Canned replies that walk every branch: the rules' own fractions, eat all, leave all, a missing
 * index, the later categories left first, a refusal and a reply with an item less. */
function dryReply(i: number, plate: Plate, budget: number): PlateAnalysis | Reply {
  const fit = fitPlate(plate.items, budget).fractions;
  const late = ["mixed", "dairy", "fruit"];
  const fractions = [
    fit,
    plate.items.map(() => 1),
    plate.items.map(() => 0),
    fit.slice(0, -1),
    plate.items.map((item) => (late.includes(item.category) ? 0 : 1)),
  ][i % 5]!;
  if (i === 6) return { content: [], stop_reason: "refusal" };
  const items = i === 7 ? plate.analysis.slice(0, -1) : plate.analysis;
  return {
    quality: "ok",
    items,
    proposed: fractions.slice(0, items.length).map((fraction, index) => ({
      index,
      fraction: fraction as 0 | 0.5 | 1,
    })),
    explanation: "Deneme yanıtı.",
    questions: [],
  };
}

// The run ---------------------------------------------------------------------------------------

const thousands = (n: number) => n.toLocaleString("en-US");
const pct = (part: number, whole: number) => (whole === 0 ? 0 : roundTo((100 * part) / whole, 0.1));

/** The deterministic layer of every case, and its report lines. */
export function deterministic(profiles: readonly Profile[], plates: readonly Plate[]) {
  const cases = plates.flatMap((plate) =>
    profiles.map((profile) => {
      const budget = profile.user.context.today.next_meal.budget_kcal;
      const fit = fitPlate(plate.items, budget);
      return {
        profile,
        plate,
        budget,
        fit: {
          fractions: fit.fractions,
          advised_kcal: fit.advisedKcal,
          check: validateAdvice(plate.items, fit.fractions, budget),
          respects: respects(plate.items, fit.fractions, budget),
        },
      };
    })
  );
  const perPlate = plates.map((plate) => ({
    plate: plate.id,
    ...spread(
      cases.filter((c) => c.plate === plate).map((c) => ({
        budget: c.budget,
        advised: c.fit.advised_kcal,
      })),
      plate.kcal,
    ),
  }));
  const budgets = cases.map((c) => c.budget);
  const summary = {
    cases: cases.length,
    respected: cases.filter((c) => c.fit.respects).length,
    over_at_minimum: cases.filter((c) => c.fit.advised_kcal > c.budget).length,
    valid: cases.filter((c) => c.fit.check === "ok").length,
    plates_over_smallest: perPlate.filter((p) => p.varies !== null).length,
    plates_varying: perPlate.filter((p) => p.varies === true).length,
    plates_monotone: perPlate.filter((p) => p.monotone).length,
    failures: [
      ...cases.filter((c) => !c.fit.respects || c.fit.check !== "ok")
        .map((c) =>
          `${c.profile.id}×${c.plate.id}: ${c.fit.check}, ${c.fit.advised_kcal} of ${c.budget} kcal`
        ),
      ...perPlate.filter((p) => p.varies === false).map((p) =>
        `${p.plate}: the same total for every budget`
      ),
      ...perPlate.filter((p) => !p.monotone).map((p) =>
        `${p.plate}: a larger budget gives a smaller total`
      ),
    ],
  };
  const lines = [
    "- Deterministic layer (rules.ts only, no model):",
    `  - budget respected in ${summary.respected} of ${summary.cases} ` +
    `(${summary.over_at_minimum} above it only at the lowest steps, and flagged)`,
    `  - validateAdvice accepts fitPlate's fractions in ${summary.valid} of ${summary.cases}`,
    `  - totals differ between budgets for ${summary.plates_varying} of ` +
    `${summary.plates_over_smallest} plates above the smallest budget`,
    `  - a larger budget never gives a smaller total for ${summary.plates_monotone} of ` +
    `${plates.length} plates`,
    ...summary.failures.map((f) => `  - fails: ${f}`),
  ];
  return {
    cases,
    summary,
    lines,
    budgets: { min: Math.min(...budgets), max: Math.max(...budgets) },
  };
}

/** The job for run.ts: the set checked, the free deterministic layer, the estimate, the run. */
export async function adviceJob(
  dir: string,
  shownFile: string,
  index: FoodIndex,
  limit: number,
  system: { shared: string; route: string },
): Promise<SetJob> {
  const { profiles, plates, problems } = await loadAdvice(`${dir}/set.json`, index);
  if (problems.length > 0) {
    return { problems, title: "", estimate: [], run: () => Promise.reject(new Error("not ready")) };
  }
  const det = deterministic(profiles, plates);
  const all = det.cases;
  const chosen = all.slice(0, limit); // plate by plate, so that a limit takes whole plates
  const prefix = Math.ceil((system.shared.length + system.route.length) / 3);
  const setLine =
    `- Set: \`${shownFile}\`, ${profiles.length} profiles × ${plates.length} plates: ` +
    `${all.length} cases, budgets ${thousands(det.budgets.min)} to ${
      thousands(det.budgets.max)
    } kcal`;
  return {
    problems,
    title: `advice: ${chosen.length} of ${all.length} cases from ${shownFile}`,
    free: [`advice, free part:`, setLine, ...det.lines].join("\n"),
    estimate: [{
      model: "",
      tokens: {
        input: chosen.length * 1000,
        output: chosen.length * 900,
        cache_read: Math.max(0, chosen.length - 1) * prefix,
        cache_write: prefix,
      },
      note: "1,000 in: a context and the items of 300 to 600 tokens each, with margin; " +
        "900 out: the items repeated, the fractions, the explanation",
    }],
    run: async ({ dryRun, measure, log }) => {
      const cases: AdviceCase[] = [];
      for (const [i, c] of chosen.entries()) {
        cases.push(await runCase(i, c, system, dryRun, measure));
        const last = cases.at(-1)!;
        log(
          `${last.profile}×${last.plate}: budget ${last.budget_kcal}, fitPlate ${last.fit.advised_kcal}` +
            `; model ${last.model?.outcome ?? "-"} ${last.model?.check ?? ""}; shown ${
              last.shown ? `${last.shown.advised_kcal} (${last.shown.from})` : "nothing"
            }`,
        );
      }
      return report(cases, det, setLine, all.length, plates);
    },
  };
}

async function runCase(
  i: number,
  c: ReturnType<typeof deterministic>["cases"][number],
  system: { shared: string; route: string },
  dryRun: boolean,
  measure: Measure,
): Promise<AdviceCase> {
  const { profile, plate, budget, fit } = c;
  const context = profile.user.context;
  const client = dryRun ? fakeClient(() => dryReply(i, plate, budget)) : undefined;
  const call = await measure(() =>
    structured({
      userId: NOBODY,
      localDate: context.now.local_time.slice(0, 10),
      route: "plate",
      system,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: `<user_context>\n${JSON.stringify(context)}\n</user_context>` },
          {
            type: "text",
            text: `<recognised_items>\n${
              JSON.stringify(plate.analysis)
            }\n</recognised_items>\n${ITEMS_NOTE}`,
          },
        ],
      }],
      schema: PlateAnalysis,
    }, client)
  );
  const reply = call.value;
  const read = reply ? modelFractions(reply, plate, budget) : null;
  const accepted = read?.check === "ok";
  const fractions = accepted ? read!.fractions! : fit.fractions;
  return {
    profile: profile.id,
    plate: plate.id,
    slot: context.today.next_meal.slot,
    budget_kcal: budget,
    plate_kcal: plate.kcal,
    minimum_kcal: minimum(plate.items),
    fit,
    model: {
      outcome: reply
        ? "answered"
        : call.error?.includes("stop_reason refusal")
        ? "refused"
        : "failed",
      error: call.error,
      asked: (reply?.questions.length ?? 0) > 0,
      fractions: read?.fractions ?? null,
      check: read?.check ?? null,
    },
    // a call without an answer shows no advice at all (ai_unavailable)
    shown: reply
      ? {
        from: accepted ? "model" : "fitPlate",
        fractions,
        advised_kcal: total(plate.items, fractions),
        respects: respects(plate.items, fractions, budget),
      }
      : null,
    tokens: call.tokens,
  };
}

function report(
  cases: AdviceCase[],
  det: ReturnType<typeof deterministic>,
  setLine: string,
  setSize: number,
  plates: readonly Plate[],
) {
  const answered = cases.filter((c) => c.model?.outcome === "answered");
  const accepted = answered.filter((c) => c.shown?.from === "model");
  const byCheck: Record<string, number> = {};
  for (const c of answered) {
    if (c.model!.check !== "ok") byCheck[c.model!.check!] = (byCheck[c.model!.check!] ?? 0) + 1;
  }
  const shown = cases.filter((c) => c.shown !== null);
  const perPlate = plates.map((plate) => {
    const ofPlate = shown.filter((c) => c.plate === plate.id);
    return ofPlate.length < 2 ? null : spread(
      ofPlate.map((c) => ({ budget: c.budget_kcal, advised: c.shown!.advised_kcal })),
      plate.kcal,
    );
  }).filter((p) => p !== null);
  const tokens: Tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
  for (const c of cases) {
    for (const key of Object.keys(tokens) as (keyof Tokens)[]) tokens[key] += c.tokens?.[key] ?? 0;
  }
  const summary = {
    deterministic: det.summary,
    model: {
      cases: cases.length,
      answered: answered.length,
      refused: cases.filter((c) => c.model?.outcome === "refused").length,
      failed: cases.filter((c) => c.model?.outcome === "failed").length,
      asked: cases.filter((c) => c.model?.asked).length,
      valid: accepted.length,
      valid_pct: pct(accepted.length, answered.length),
      fallback: answered.length - accepted.length,
      by_check: byCheck,
      // validateAdvice has no lower bound: a valid answer may advise less than the rules would
      below_fit: accepted.filter((c) => c.shown!.advised_kcal < c.fit.advised_kcal).length,
    },
    shown: {
      cases: shown.length,
      respected: shown.filter((c) => c.shown!.respects).length,
      plates_over_smallest: perPlate.filter((p) => p.varies !== null).length,
      plates_varying: perPlate.filter((p) => p.varies === true).length,
      plates_monotone: perPlate.filter((p) => p.monotone).length,
    },
    tokens,
  };
  const m = summary.model;
  const s = summary.shown;
  const short: string[] = [];
  if (cases.length < setSize) short.push(`ran ${cases.length} of the ${setSize} cases`);
  if (det.summary.failures.length) {
    short.push(`the deterministic layer fails ${det.summary.failures.length} times`);
  }
  if (m.answered < m.cases) short.push(`no answer in ${m.cases - m.answered} of ${m.cases} cases`);
  if (s.respected < s.cases) short.push(`budget respected in ${s.respected} of ${s.cases} shown`);
  if (s.plates_varying < s.plates_over_smallest) {
    short.push(`totals differ for ${s.plates_varying} of ${s.plates_over_smallest} plates`);
  }
  const reasons = Object.entries(byCheck).map(([check, n]) => `${check} ${n}`).join(", ");
  return {
    body: [
      setLine,
      ...det.lines,
      `- Model: its own fractions valid in ${m.valid} of ${m.answered} answers (${m.valid_pct}%); ` +
      `fitPlate used in ${m.fallback}`,
      ...(reasons ? [`  - ${reasons}`] : []),
      `  - ${m.below_fit} valid answers advise less than fitPlate would (not in agent.md's rule)`,
      "- What the user sees (after the fallback); agent.md asks 100% of both:",
      `  - budget respected in ${s.respected} of ${s.cases}`,
      `  - totals differ between budgets for ${s.plates_varying} of ${s.plates_over_smallest} plates`,
      `- Answered ${m.answered}, refused ${m.refused}, failed ${m.failed}; asked questions ${m.asked}`,
    ],
    short,
    usage: [{ model: "", tokens }],
    summary,
    cases,
  };
}
