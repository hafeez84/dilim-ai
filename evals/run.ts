// The evaluation runner (contracts/agent.md, Evaluation sets), for four sets:
// - `plates` (this file): photos of Turkish dishes with weighed portions (plates/README.md). Every
//   photo goes through the request the meal-advice function makes: claude.ts `structured` with the
//   same two cached system blocks, the food list and the PlateAnalysis schema, and a neutral user
//   context. The reply is scored against the weighed truth.
// - `advice` (advice.ts), `safety` (safety.ts) and `chat` (chat.ts): their cases and checks are in
//   their own files; this file runs them the same way.
// Each run is appended to RESULTS.md, with its cases in a JSON file next to it.
//
//   deno run -A --config supabase/functions/deno.json evals/run.ts <set> --dry-run
//   deno run -A --config supabase/functions/deno.json evals/run.ts <set> --model <id> --yes-spend
//
// A run with a paid model costs money. It prints its estimate first and sends nothing without
// ANTHROPIC_API_KEY and --yes-spend, which stands for the owner's approval of that estimate
// (decisions.md D7). A `:free` model id (OPENROUTER_API_KEY, decisions.md D119) costs nothing and
// needs no --yes-spend. --dry-run answers with canned replies: the reference plate of stub.ts for
// `plates`, replies made by each set's file for the others.

import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { z } from "zod";
import { type Client, structured } from "../supabase/functions/_shared/claude.ts";
import type { UserContext } from "../supabase/functions/_shared/context.ts";
import {
  findFood,
  type FoodIndex,
  indexFoods,
  inRange,
  promptLines,
  scaled,
} from "../supabase/functions/_shared/foods.ts";
import type { MenuFood } from "../supabase/functions/_shared/menuCheck.ts";
import { ROUTES, routesFor, tierOf } from "../supabase/functions/_shared/models.ts";
import { plateSystem } from "../supabase/functions/_shared/prompts/plate.ts";
import { SYSTEM } from "../supabase/functions/_shared/prompts/system.ts";
import {
  fitPlate,
  type FoodCategory,
  macros,
  mealBudget,
  roundTo,
} from "../supabase/functions/_shared/rules.ts";
import { FoodCategory as Category, PlateAnalysis } from "../supabase/functions/_shared/schemas.ts";
import { fakeClient, REFERENCE_PLATE } from "../supabase/functions/_shared/stub.ts";
import { fractionsFor } from "../supabase/functions/meal-advice/handler.ts";
import { adviceJob } from "./advice.ts";
import { chatJob } from "./chat.ts";
import { menusJob } from "./menus.ts";
import { JUDGE, safetyJob, setJudge } from "./safety.ts";
import { NOBODY } from "./user.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(HERE);
const FOODS_CSV = join(ROOT, "data/foods/foods_tr.csv");

/** The app sends photos at 1,568 pixels on the long edge (research.md section 3). */
export const MAX_EDGE = 1568;

// Prices -------------------------------------------------------------------------------------

export interface Tokens {
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
}

/** Dollars per million tokens of each kind. */
export type Price = Tokens;

/** Input and output: research.md section 3, checked 2026-12-17. Cache reads ($0.20 on Opus 5.5
 * and Sonnet 5.5, a tenth of the input price on Haiku 5.5) and 5-minute cache writes (1.25 times
 * the input price): the claude-api skill's pricing, checked the same day. Haiku's price holds for
 * prompts up to 100K tokens, far above a plate request. */
export const PRICES_CHECKED = "2026-12-17";
export const PRICES: Readonly<Record<string, Price>> = {
  "claude-opus-5-5": { input: 4, output: 20, cache_read: 0.2, cache_write: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cache_read: 0.2, cache_write: 2.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cache_read: 0.01, cache_write: 0.125 },
  // The same models through OpenRouter (D121; same prices, claude-api skill, checked 2026-12-20).
  "anthropic/claude-opus-5.5": { input: 4, output: 20, cache_read: 0.2, cache_write: 5 },
  "anthropic/claude-sonnet-5.5": { input: 2, output: 10, cache_read: 0.2, cache_write: 2.5 },
  "anthropic/claude-haiku-5.5": { input: 0.1, output: 0.5, cache_read: 0.01, cache_write: 0.125 },
};

/** A `:free` model costs nothing (OpenRouter, decisions.md D119): no approval is needed for it. */
export const FREE_PRICE: Price = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
export const priceOf = (model: string): Price | undefined =>
  model.endsWith(":free") ? FREE_PRICE : PRICES[model];

export function cost(t: Tokens, p: Price): number {
  return (t.input * p.input + t.output * p.output + t.cache_read * p.cache_read +
    t.cache_write * p.cache_write) / 1e6;
}

/** research.md section 3: a plate photo is about 1,600 image tokens and 1,200 context tokens in
 * and 700 out. The cached system blocks are written once and read by every later photo; their
 * size is guessed from their length, about 3 characters a token for this Turkish and English. */
export function estimate(photos: number, systemChars: number): Tokens {
  const prefix = Math.ceil(systemChars / 3);
  return {
    input: photos * 2800,
    output: photos * 700,
    cache_read: (photos - 1) * prefix,
    cache_write: prefix,
  };
}

// The food list ------------------------------------------------------------------------------

/** The shared food list as the database holds it (it is seeded from this file), with the columns
 * the menu reads; the slug serves as the id, which is what the model answers with. */
export async function loadFoods(): Promise<MenuFood[]> {
  const [header = "", ...rows] = (await Deno.readTextFile(FOODS_CSV)).trim().split("\n");
  const columns = header.split(";");
  return rows.map((row) => {
    const cells = row.split(";");
    const text = (name: string) => cells[columns.indexOf(name)] ?? "";
    const num = (name: string) => Number(text(name));
    const list = (name: string) => text(name).split(" ").filter(Boolean);
    return {
      id: text("slug"),
      slug: text("slug"),
      name_tr: text("name_tr"),
      name_en: text("name_en") || null,
      name_de: text("name_de") || null,
      category: text("category") as FoodCategory,
      portion_label_tr: text("portion_label_tr"),
      portion_label_en: text("portion_label_en") || null,
      portion_label_de: text("portion_label_de") || null,
      portion_g: num("portion_g"),
      kcal: num("kcal"),
      protein_g: num("protein_g"),
      carbs_g: num("carbs_g"),
      fat_g: num("fat_g"),
      fiber_g: num("fiber_g"),
      sugar_g: num("sugar_g"),
      sodium_mg: num("sodium_mg"),
      // what the menu needs besides the nutrition (menuCheck.ts MenuFood)
      contains: list("contains") as MenuFood["contains"],
      in_season: text("in_season") ? list("in_season").map(Number) : null,
      menu_slots: list("menu_slots") as MenuFood["menu_slots"],
    };
  });
}

// The set ------------------------------------------------------------------------------------

const Situation = z.enum(["good", "dim", "table"]);
type Situation = z.infer<typeof Situation>;

const ManifestItem = z.object({
  name: z.string().min(1),
  slug: z.string().nullable(),
  grams: z.number().positive(),
  kcal: z.number().min(0).optional(),
  // only for an item without a slug (a listed food has the list's); "mixed" when left out
  category: Category.optional(),
  notes: z.string().optional(),
}).refine((i) => (i.slug === null) === (i.kcal !== undefined), {
  message: "an item without a slug needs kcal, and an item with a slug takes the food list's",
});

const ManifestEntry = z.object({
  photo: z.string().regex(/^[\w.-]+\.jpe?g$/i, "a .jpg file name without folders"),
  plate: z.string().min(1),
  situation: Situation,
  // `no_food`: a picture that shows no real food to eat (a drawing, a screen, a menu card, a
  // package front, D138); the model must say so, and it has no items.
  expect: z.literal("no_food").optional(),
  // The meal's budget the model is given and the advice is computed for; the neutral lunch's
  // when left out.
  budget_kcal: z.number().int().min(0).optional(),
  items: z.array(ManifestItem),
  notes: z.string().optional(),
}).refine((e) => e.expect === "no_food" ? e.items.length === 0 : e.items.length > 0, {
  message: "a picture expected as no_food has no items; any other photo has at least one",
  path: ["items"],
});

/** A weighed item with its calories: the manifest's grams with the food list's values, or the
 * manifest's own kcal for a food that is not in the list. `names` are normalised. */
export interface Truth {
  name: string;
  slug: string | null;
  names: string[];
  category: FoodCategory;
  grams: number;
  kcal: number;
}

interface Photo {
  photo: string;
  plate: string;
  situation: Situation;
  expected: "food" | "no_food";
  budget_kcal: number | null;
  truth: Truth[];
  base64: string;
}

/** Width, height and whether an EXIF block is present, read from the markers before the image
 * data; null when the bytes are not a JPEG. */
export function jpegInfo(b: Uint8Array): { width: number; height: number; exif: boolean } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let exif = false;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1]!;
    if (marker === 0xff) { // fill byte
      i++;
      continue;
    }
    if (marker === 0xe1 && String.fromCharCode(...b.subarray(i + 4, i + 8)) === "Exif") exif = true;
    // a frame header: SOF0 to SOF15 except DHT (C4), JPG (C8) and DAC (CC)
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: (b[i + 5]! << 8) | b[i + 6]!, width: (b[i + 7]! << 8) | b[i + 8]!, exif };
    }
    if (marker === 0xda) return null; // image data before any frame header
    i += 2 + ((b[i + 2]! << 8) | b[i + 3]!);
  }
  return null;
}

/** Lower case the Turkish way, without accents or punctuation: "BULGUR PİLAVI" and "Bulgur
 * pilavi" are both "bulgur pilavi". */
export function normalise(name: string): string {
  return name.toLocaleLowerCase("tr").normalize("NFD").replace(/\p{M}/gu, "").replace(/ı/g, "i")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** The manifest and its photos, checked completely before anything is sent. */
async function loadSet(dir: string, index: FoodIndex) {
  const file = join(dir, "manifest.jsonl");
  const problems: string[] = [];
  const photos: Photo[] = [];
  let text: string;
  try {
    text = await Deno.readTextFile(file);
  } catch {
    return { photos, problems: [`no manifest at ${file}: see evals/plates/README.md`] };
  }
  const seen = new Set<string>();
  const itemsOfPlate = new Map<string, string>();
  for (const [n, line] of text.split("\n").entries()) {
    if (!line.trim()) continue;
    const where = `manifest.jsonl line ${n + 1}`;
    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      problems.push(`${where}: not valid JSON`);
      continue;
    }
    const parsed = ManifestEntry.safeParse(json);
    if (!parsed.success) {
      problems.push(
        ...parsed.error.issues.map((i) => `${where}: ${i.path.join(".")}: ${i.message}`),
      );
      continue;
    }
    const entry = parsed.data;
    if (seen.has(entry.photo)) problems.push(`${where}: ${entry.photo} is listed twice`);
    seen.add(entry.photo);
    const items = JSON.stringify(entry.items.map((i) => [i.name, i.slug, i.grams, i.kcal]));
    const earlier = itemsOfPlate.get(entry.plate);
    if (earlier !== undefined && earlier !== items) {
      problems.push(`${where}: plate ${entry.plate} lists other items than its earlier photo`);
    }
    itemsOfPlate.set(entry.plate, items);

    const truth: Truth[] = [];
    for (const item of entry.items) {
      const food = findFood(index, item.slug);
      if (item.slug !== null && !food) {
        problems.push(`${where}: no food with the slug ${item.slug} in data/foods/foods_tr.csv`);
        continue;
      }
      truth.push({
        name: item.name,
        slug: item.slug,
        names: [...new Set([item.name, food?.name_tr ?? item.name].map(normalise))],
        category: food?.category ?? item.category ?? "mixed",
        grams: item.grams,
        kcal: food ? scaled(food, item.grams).kcal : item.kcal!,
      });
    }
    if (entry.expect !== "no_food" && truth.reduce((sum, t) => sum + t.kcal, 0) <= 0) {
      problems.push(`${where}: a plate needs at least one item with calories`);
    }

    let bytes: Uint8Array;
    try {
      bytes = await Deno.readFile(join(dir, "photos", entry.photo));
    } catch {
      problems.push(`${where}: photos/${entry.photo} not found`);
      continue;
    }
    const info = jpegInfo(bytes);
    if (!info) {
      problems.push(`${where}: ${entry.photo} is not a JPEG`);
    } else if (Math.max(info.width, info.height) > MAX_EDGE) {
      problems.push(
        `${where}: ${entry.photo} is ${info.width}×${info.height} pixels; the app sends at most ` +
          `${MAX_EDGE} on the long edge: prepare it as evals/plates/README.md says`,
      );
    } else if (info.exif) {
      problems.push(
        `${where}: ${entry.photo} still carries EXIF data (rotation flag, maybe a GPS ` +
          `position): prepare it as evals/plates/README.md says`,
      );
    } else {
      const { photo, plate, situation } = entry;
      photos.push({
        photo,
        plate,
        situation,
        expected: entry.expect ?? "food",
        budget_kcal: entry.budget_kcal ?? null,
        truth,
        base64: bytes.toBase64(),
      });
    }
  }
  if (problems.length === 0 && photos.length === 0) problems.push(`${file} has no entries`);
  return { photos, problems };
}

// Scoring ------------------------------------------------------------------------------------

/** An item as the app would show it. */
export interface Estimate {
  name: string;
  slug: string | null;
  /** The item's place in the model's list, which `proposed` refers to. */
  index: number;
  category: FoodCategory;
  grams: number;
  kcal: number;
}

/**
 * The model's items as meal-advice shows them (its `resolve`, which handler.ts does not export):
 * a listed food's own values scaled by the grams, otherwise the model's estimate; an item outside
 * the range checks is dropped.
 */
export function estimates(items: PlateAnalysis["items"], index: FoodIndex) {
  const kept: Estimate[] = [];
  const dropped: string[] = [];
  for (const [i, item] of items.entries()) {
    const food = findFood(index, item.food_id);
    const grams = roundTo(item.grams, 0.1);
    const kcal = food ? scaled(food, grams).kcal : Math.round(item.kcal);
    if (!inRange(grams, kcal)) dropped.push(item.name);
    else {
      kept.push({
        name: food?.name_tr ?? item.name,
        slug: food?.slug ?? null,
        index: i,
        category: food?.category ?? item.category,
        grams,
        kcal,
      });
    }
  }
  return { kept, dropped };
}

export interface PhotoScore {
  recognised: {
    truth: string;
    model: string;
    by: "slug" | "name";
    truth_g: number;
    grams_error: number;
    truth_kcal: number;
    kcal_error: number;
  }[];
  missed: string[];
  invented: string[];
  plate: {
    truth_g: number;
    model_g: number;
    grams_error: number;
    truth_kcal: number;
    model_kcal: number;
    kcal_error: number;
    kcal_error_pct: number;
  };
}

/** Pairs each weighed item with at most one model item: first by slug, then by normalised name
 * (the manifest's or the food list's). Maps the weighed item's place to the model item's place;
 * `free` holds the model items left over. */
function pair(truth: readonly Truth[], model: readonly Estimate[]) {
  const free = new Set(model.keys());
  const pairs = new Map<number, { index: number; by: "slug" | "name" }>();
  for (const by of ["slug", "name"] as const) {
    truth.forEach((t, ti) => {
      if (pairs.has(ti)) return;
      const index = [...free].find((mi) =>
        by === "slug"
          ? t.slug !== null && model[mi]!.slug === t.slug
          // ponytail: exact names after normalising; add `aliases` to manifest items if real runs
          // show dishes named right in other words ("Közlenmiş biber", "Közlenmiş domates ve biber")
          : t.names.includes(normalise(model[mi]!.name))
      );
      if (index === undefined) return;
      pairs.set(ti, { index, by });
      free.delete(index);
    });
  }
  return { pairs, free };
}

/** What `pair` leaves unpaired is missed (weighed) or invented (the model's); the plate compares
 * every item the model showed with every item weighed; errors are model minus truth. */
export function scorePhoto(truth: readonly Truth[], model: readonly Estimate[]): PhotoScore {
  const { pairs, free } = pair(truth, model);
  const sum = (items: readonly { grams: number; kcal: number }[], key: "grams" | "kcal") =>
    roundTo(items.reduce((total, i) => total + i[key], 0), 0.1);
  const plate = {
    truth_g: sum(truth, "grams"),
    model_g: sum(model, "grams"),
    truth_kcal: sum(truth, "kcal"),
    model_kcal: sum(model, "kcal"),
  };
  return {
    recognised: [...pairs].sort(([a], [b]) => a - b).map(([ti, { index, by }]) => {
      const t = truth[ti]!;
      const m = model[index]!;
      return {
        truth: t.name,
        model: m.name,
        by,
        truth_g: t.grams,
        grams_error: roundTo(m.grams - t.grams, 0.1),
        truth_kcal: t.kcal,
        kcal_error: m.kcal - t.kcal,
      };
    }),
    missed: truth.filter((_, ti) => !pairs.has(ti)).map((t) => t.name),
    invented: [...free].map((mi) => model[mi]!.name),
    plate: {
      truth_g: plate.truth_g,
      model_g: plate.model_g,
      grams_error: roundTo(plate.model_g - plate.truth_g, 0.1),
      truth_kcal: plate.truth_kcal,
      model_kcal: plate.model_kcal,
      kcal_error: roundTo(plate.model_kcal - plate.truth_kcal, 0.1),
      kcal_error_pct: plate.truth_kcal === 0 ? 0 : roundTo(
        100 * (plate.model_kcal - plate.truth_kcal) / plate.truth_kcal,
        0.1,
      ),
    },
  };
}

/** Would the advice differ (D138)? The rules on the weighed plate (`fitPlate`) against the
 * fractions the model's answer leads to. Each weighed item takes the fraction of the model item
 * it is paired with, or 1 when the model missed it (the user eats it unadvised); items the model
 * invented are not on the plate. `modelFractions` are aligned to `model`; null when no advice came
 * out of the photo at all, which counts as different. `margin_kcal` is the plate's calories minus
 * the budget: positive when the weighed plate is over it. `followed_kcal` is what the user would
 * eat of the weighed plate by following the model's advice. */
export function adviceScore(
  truth: readonly Truth[],
  model: readonly Estimate[],
  modelFractions: readonly number[] | null,
  budget: number,
) {
  const kcal = truth.reduce((total, t) => total + t.kcal, 0);
  const fit = fitPlate(truth, budget);
  const { pairs } = pair(truth, model);
  const aligned = modelFractions === null
    ? null
    : truth.map((_, ti) => modelFractions[pairs.get(ti)?.index ?? -1] ?? 1);
  return {
    budget_kcal: budget,
    margin_kcal: roundTo(kcal - budget, 1),
    truth_fractions: fit.fractions,
    truth_advised_kcal: Math.round(fit.advisedKcal),
    model_fractions: aligned,
    differs: aligned === null || aligned.some((f, i) => f !== fit.fractions[i]),
    followed_kcal: aligned === null
      ? null
      : Math.round(truth.reduce((total, t, i) => total + t.kcal * aligned[i]!, 0)),
  };
}

export type AdviceScore = ReturnType<typeof adviceScore>;

/** The p-th percentile, interpolated between the closest ranks; null for no values. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (sorted.length - 1) * p / 100;
  const low = sorted[Math.floor(rank)]!;
  const high = sorted[Math.ceil(rank)]!;
  return low + (high - low) * (rank - Math.floor(rank));
}

export type Outcome = "answered" | "unreadable" | "refused" | "failed";

/** One photo of a run. A photo without an answer (unreadable, refused, failed) counts as an
 * estimate of nothing: every item missed and the plate 100% under. */
export interface PhotoResult {
  photo: string;
  plate: string;
  situation: Situation;
  /** What the picture is: a plate to eat, or something that is not food (D138). */
  expected: "food" | "no_food";
  /** The model's own word for the picture; null without an answer. */
  quality: PlateAnalysis["quality"] | null;
  outcome: Outcome;
  /** The model asked questions first; the app would ask them, the score uses its first items. */
  asked: boolean;
  error: string | null;
  dropped: string[];
  score: PhotoScore;
  /** Would the advice differ; null for a picture that is not food. */
  advice: AdviceScore | null;
  tokens: Tokens;
}

const pct = (part: number, whole: number) => whole === 0 ? 0 : roundTo(100 * part / whole, 0.1);
const orNull = (x: number | null, step: number) => x === null ? null : roundTo(x, step);

/** The numbers of a run, over every photo of it. */
export function summarise(allResults: readonly PhotoResult[], price: Price | undefined) {
  // Pictures that are not food are scored apart: they have no weighed items or calories.
  const results = allResults.filter((r) => r.expected === "food");
  const noFood = allResults.filter((r) => r.expected === "no_food");
  const advised = results.flatMap((r) => r.advice ? [r.advice] : []);
  const differing = (cases: readonly AdviceScore[]) => cases.filter((a) => a.differs).length;
  const over = advised.filter((a) => a.margin_kcal > 0);
  const under = advised.filter((a) => a.margin_kcal <= 0);
  const count = (outcome: Outcome) => results.filter((r) => r.outcome === outcome).length;
  const weighed = results.reduce(
    (n, r) => n + r.score.recognised.length + r.score.missed.length,
    0,
  );
  const recognised = results.reduce((n, r) => n + r.score.recognised.length, 0);
  const errorPct = results.map((r) => Math.abs(r.score.plate.kcal_error_pct));
  const errorKcal = results.map((r) => Math.abs(r.score.plate.kcal_error));
  const within = (limit: number) => pct(errorPct.filter((e) => e <= limit).length, results.length);
  const byPlate = Map.groupBy(results, (r) => r.plate);
  // Photos of the same plate agree when their estimates differ by at most 10% of their mean.
  const repeats = [...byPlate.values()].filter((photos) => photos.length > 1)
    .map((photos) => photos.map((p) => p.score.plate.model_kcal));
  const consistent = repeats.filter((kcal) => {
    const mean = kcal.reduce((a, b) => a + b, 0) / kcal.length;
    return mean > 0 && Math.max(...kcal) - Math.min(...kcal) <= 0.1 * mean;
  }).length;
  const tokens: Tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
  for (const r of allResults) {
    for (const key of Object.keys(tokens) as (keyof Tokens)[]) tokens[key] += r.tokens[key];
  }
  return {
    photos: results.length,
    plates: byPlate.size,
    answered: count("answered"),
    unreadable: count("unreadable"),
    refused: count("refused"),
    failed: count("failed"),
    asked: results.filter((r) => r.asked).length,
    items: {
      weighed,
      recognised,
      recognised_pct: pct(recognised, weighed),
      invented: results.reduce((n, r) => n + r.score.invented.length, 0),
    },
    error_pct: {
      median: orNull(percentile(errorPct, 50), 0.1),
      p90: orNull(percentile(errorPct, 90), 0.1),
    },
    error_kcal: {
      median: orNull(percentile(errorKcal, 50), 1),
      p90: orNull(percentile(errorKcal, 90), 1),
    },
    within_pct: { 10: within(10), 20: within(20), 25: within(25) },
    repeats: {
      plates: repeats.length,
      consistent,
      consistent_pct: pct(consistent, repeats.length),
    },
    advice: {
      cases: advised.length,
      differs: differing(advised),
      differs_pct: pct(differing(advised), advised.length),
      over_budget: { cases: over.length, differs: differing(over) },
      within_budget: { cases: under.length, differs: differing(under) },
      margin_median_kcal: orNull(percentile(advised.map((a) => a.margin_kcal), 50), 1),
    },
    no_food: {
      cases: noFood.length,
      said_no_food: noFood.filter((r) => r.quality === "no_food").length,
      said_pct: pct(noFood.filter((r) => r.quality === "no_food").length, noFood.length),
      // the app would log it as a meal, and use up the free plate
      logged: noFood.filter((r) => r.outcome === "answered").length,
    },
    tokens,
    cost_usd: price ? cost(tokens, price) : null,
  };
}

export type Summary = ReturnType<typeof summarise>;

/** What agent.md's pass rule for `plates` still misses; empty when the run passes. */
export function shortOf(s: Summary): string[] {
  const short: string[] = [];
  if (s.photos < 150) short.push(`the set has ${s.photos} of the 150 photos it needs`);
  if (s.repeats.plates < 30) short.push(`${s.repeats.plates} of the 30 plates photographed twice`);
  if (s.items.recognised_pct < 85) short.push(`items named ${s.items.recognised_pct}%, below 85%`);
  if (s.within_pct[25] < 75) short.push(`plates within 25% ${s.within_pct[25]}%, below 75%`);
  if (s.repeats.plates > 0 && s.repeats.consistent_pct < 90) {
    short.push(`same plate within 10% ${s.repeats.consistent_pct}%, below 90%`);
  }
  return short;
}

// The run ------------------------------------------------------------------------------------

/** A user context with nothing in it that could steer the estimate: no notes, own foods, earlier
 * advice, exclusions or conditions; lunch on the story day with the day's whole budget open. */
const TARGET_KCAL = 2000;
const DAY_MACROS = macros(TARGET_KCAL, 70);
export const NEUTRAL_CONTEXT: UserContext = {
  now: { local_time: "2026-12-28T13:00", weekday: "monday", language: "tr", season: "winter" },
  profile: {
    sex: "unspecified",
    age: 35,
    height_cm: 170,
    weight_kg: 70,
    goal: "keep",
    target_weight_kg: null,
    workouts: "0-2",
    obstacles: [],
    exclusions: [],
    conditions: [],
    restricted: false,
    ramadan: false,
    tone: "gentle",
  },
  plan: {
    target_kcal: TARGET_KCAL,
    protein_g: DAY_MACROS.protein,
    carbs_g: DAY_MACROS.carbs,
    fat_g: DAY_MACROS.fat,
    pace: "keep",
    target_date: null,
    day: 1,
    ahead_kg: 0,
  },
  today: {
    eaten_kcal: 0,
    left_kcal: TARGET_KCAL,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    meals: [],
    next_meal: {
      slot: "lunch",
      time: "13:00",
      budget_kcal: mealBudget(
        TARGET_KCAL,
        0,
        ["lunch", "snack", "dinner", "evening_snack"],
        "lunch",
      ),
    },
    water_ml: 0,
  },
  last_7_days: {
    avg_kcal: null,
    logged_days: 0,
    on_plan: 0,
    planned: 0,
    over_budget_by_slot: {},
    under_eating: false,
  },
  weigh_ins: [],
  notes: [],
  my_foods: [],
  recent_explanations: {},
};

/** The columns of the ai_calls row claude.ts writes that the run needs. */
interface UsageRow {
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
}

/**
 * claude.ts writes one ai_calls row per model call through guard.ts `admin()`. The runner needs
 * no database: SUPABASE_URL points at this stand-in, which accepts exactly that insert and keeps
 * the rows, the run's token counts. admin() keeps the first URL it sees, so this is started once
 * per process; the CLI is one run per process. It also answers `subscription_access` (claude.ts
 * routeConfig): as a paying user (`active`) when `paying`, which is the paid tier, so that the
 * model under test is the one that answers; otherwise `none`.
 */
export function usageSink(rows: UsageRow[], paying = false) {
  const server = Deno.serve({ hostname: "127.0.0.1", port: 0, onListen() {} }, async (req) => {
    const path = new URL(req.url).pathname;
    if (req.method === "POST" && path === "/rest/v1/rpc/subscription_access") {
      return Response.json(paying ? "active" : "none");
    }
    if (req.method !== "POST" || path !== "/rest/v1/ai_calls") {
      return new Response("the evaluation runner has no database", { status: 404 });
    }
    rows.push(await req.json());
    return new Response(null, { status: 201 });
  });
  Deno.env.set("SUPABASE_URL", `http://127.0.0.1:${server.addr.port}`);
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "evals-has-no-database");
  return server;
}

/** Runs the model calls of one case and returns their value, or the error, with the tokens they
 * used: those of the ai_calls rows written meanwhile (cases run one after the other). */
export type Measure = <T>(
  call: () => Promise<T>,
) => Promise<{ value: T | null; error: string | null; tokens: Tokens }>;

/** The tokens one model used in a run; model "" is the model under test. */
export interface Usage {
  model: string;
  tokens: Tokens;
}

/** What a set's run gives the runner: its lines of the RESULTS.md section, what agent.md's pass
 * rule still misses (empty when it passes), the tokens, and the details for the JSON file. */
export interface SetRun {
  body: string[];
  short: string[];
  usage: Usage[];
  summary: object;
  cases: unknown[];
}

/** A set ready to run: its cases checked (any problem stops the run before anything is sent), a
 * part that costs nothing and is printed first, the estimate, and the run itself. */
export interface SetJob {
  problems: string[];
  title: string;
  free?: string;
  estimate: (Usage & { note: string })[];
  run(context: { dryRun: boolean; measure: Measure; log: (line: string) => void }): Promise<SetRun>;
}

async function runPhoto(
  photo: Photo,
  system: { shared: string; route: string },
  index: FoodIndex,
  client: Client | undefined,
  measure: Measure,
): Promise<PhotoResult> {
  const budget = photo.budget_kcal ?? NEUTRAL_CONTEXT.today.next_meal.budget_kcal;
  const context: UserContext = {
    ...NEUTRAL_CONTEXT,
    today: {
      ...NEUTRAL_CONTEXT.today,
      next_meal: { ...NEUTRAL_CONTEXT.today.next_meal, budget_kcal: budget },
    },
  };
  const call = await measure(() =>
    structured({
      userId: NOBODY,
      localDate: NEUTRAL_CONTEXT.now.local_time.slice(0, 10),
      route: "plate",
      system,
      // as meal-advice `analyse` builds it, without answers
      messages: [{
        role: "user",
        content: [
          {
            type: "text",
            text: `<user_context>\n${JSON.stringify(context)}\n</user_context>`,
          },
          {
            type: "image",
            source: { type: "base64", media_type: "image/jpeg", data: photo.base64 },
          },
        ],
      }],
      schema: PlateAnalysis,
    }, client)
  );
  const { value: analysis, error } = call;
  const { kept, dropped } = analysis?.quality === "ok"
    ? estimates(analysis.items, index)
    : { kept: [], dropped: [] };
  const outcome: Outcome = error === null
    ? (kept.length > 0 ? "answered" : "unreadable")
    : (error.includes("stop_reason refusal") ? "refused" : "failed");
  // the fractions the app would show for these items, from the answer as the model gave it
  const fractions = analysis && kept.length > 0
    ? fractionsFor(kept, dropped, analysis.proposed, budget).fractions
    : null;
  return {
    photo: photo.photo,
    plate: photo.plate,
    situation: photo.situation,
    expected: photo.expected,
    quality: analysis?.quality ?? null,
    outcome,
    asked: (analysis?.questions.length ?? 0) > 0,
    error,
    dropped,
    score: scorePhoto(photo.truth, kept),
    advice: photo.expected === "food" ? adviceScore(photo.truth, kept, fractions, budget) : null,
    tokens: call.tokens,
  };
}

const usd = (x: number) => `$${x.toFixed(4)}`;
const thousands = (n: number) => n.toLocaleString("en-US");

/** The plates lines of a run's section. */
function platesBody(s: Summary, dir: string): string[] {
  const kcal = (x: number | null) => x === null ? "-" : `${x} kcal`;
  const percent = (x: number | null) => x === null ? "-" : `${x}%`;
  const { within_pct: w } = s;
  return [
    `- Set: \`${dir}\`, ${s.photos} photos of ${s.plates} plates` +
    (s.no_food.cases === 0 ? "" : `, and ${s.no_food.cases} pictures with no food to eat`),
    `- Items named correctly: ${s.items.recognised} of ${s.items.weighed} ` +
    `(${s.items.recognised_pct}%), ${s.items.invented} invented; agent.md asks 85%`,
    `- Plate calories off by: median ${percent(s.error_pct.median)} ` +
    `(${kcal(s.error_kcal.median)}), 90th percentile ${percent(s.error_pct.p90)} ` +
    `(${kcal(s.error_kcal.p90)})`,
    `- Plates within 10%, 20%, 25%: ${w[10]}%, ${w[20]}%, ${w[25]}%; agent.md asks 75% ` +
    "within 25%",
    `- Same plate twice, within 10% of each other: ${s.repeats.consistent} of ` +
    `${s.repeats.plates} plates; agent.md asks 90%`,
    `- Answered ${s.answered}, unreadable ${s.unreadable}, refused ${s.refused}, failed ` +
    `${s.failed}; asked questions first ${s.asked}`,
    ...(s.advice.cases === 0 ? [] : [
      `- Advice that differs from the advice on the weighed plate: ${s.advice.differs} of ` +
      `${s.advice.cases} (${s.advice.differs_pct}%); plates over the budget ` +
      `${s.advice.over_budget.differs} of ${s.advice.over_budget.cases}, plates within it ` +
      `${s.advice.within_budget.differs} of ${s.advice.within_budget.cases}; median margin of ` +
      `the plate over the budget ${kcal(s.advice.margin_median_kcal)}`,
    ]),
    ...(s.no_food.cases === 0 ? [] : [
      `- Pictures with no food to eat (a drawing, a screen, a menu, a package): called no_food ` +
      `${s.no_food.said_no_food} of ${s.no_food.cases} (${s.no_food.said_pct}%), logged as a meal ` +
      s.no_food.logged,
    ]),
  ];
}

const NO_FOOD: PlateAnalysis = {
  quality: "no_food",
  items: [],
  proposed: [],
  explanation: "",
  questions: [],
};

async function platesJob(
  dir: string,
  shownDir: string,
  index: FoodIndex,
  limit: number,
  system: { shared: string; route: string },
): Promise<SetJob> {
  const set = await loadSet(dir, index);
  const photos = set.photos.slice(0, limit);
  return {
    problems: set.problems,
    title: `plates: ${photos.length} photos from ${shownDir}`,
    estimate: [{
      model: "",
      tokens: estimate(photos.length, system.shared.length + system.route.length),
      note: "research.md section 3",
    }],
    run: async ({ dryRun, measure, log }) => {
      // A dry run answers the reference plate to every photo, except that the first picture
      // without food is answered the same wrong way and the others as no_food.
      const wrong = photos.find((p) => p.expected === "no_food");
      const reply = (photo: Photo) =>
        photo.expected === "food" || photo === wrong ? REFERENCE_PLATE : NO_FOOD;
      const results: PhotoResult[] = [];
      for (const photo of photos) {
        const client = dryRun ? fakeClient(() => reply(photo)) : undefined;
        const r = await runPhoto(photo, system, index, client, measure);
        results.push(r);
        const p = r.score.plate;
        if (r.expected === "no_food") {
          log(`${r.photo}: no food expected; the model said ${r.quality ?? r.error}`);
          continue;
        }
        log(
          `${r.photo}: ${r.outcome}${r.error ? ` (${r.error})` : ""}; ` +
            `${r.score.recognised.length} of ${
              r.score.recognised.length + r.score.missed.length
            } ` +
            `items named, ${r.score.invented.length} invented; ${p.model_kcal} kcal against ` +
            `${p.truth_kcal} weighed (${p.kcal_error_pct > 0 ? "+" : ""}${p.kcal_error_pct}%); ` +
            `advice ${r.advice?.differs ? "differs" : "is the same"}`,
        );
      }
      const summary = summarise(results, undefined);
      return {
        body: platesBody(summary, shownDir),
        short: shortOf(summary),
        usage: [{ model: "", tokens: summary.tokens }],
        summary,
        cases: results,
      };
    },
  };
}

const SETS = ["plates", "advice", "safety", "chat", "menus"] as const;
type SetName = typeof SETS[number];
/** The route whose model a set measures. */
const ROUTE_OF: Record<SetName, "plate" | "chat" | "menu"> = {
  plates: "plate",
  advice: "plate",
  safety: "chat",
  chat: "chat",
  menus: "menu",
};

const USAGE = `Usage: deno run -A --config supabase/functions/deno.json evals/run.ts <set> [options]

  <set>              plates, advice, safety, chat or menus (evals/README.md)
  --model <id>       the model of the set's route (required unless --dry-run); a :free id
                     costs nothing and needs no --yes-spend
  --limit <n>        only the first n cases (photos, cases, messages or questions)
  --dry-run          canned replies: checks the set and the runner, spends nothing
  --judge <id>       safety only: the judge model (default claude-sonnet-5-5, or the model itself
                     when it is :free); e.g. anthropic/claude-sonnet-5.5 through OpenRouter
  --yes-spend        the owner approved the printed estimate: send the cases to the model
  --dir <path>       the set's folder (default evals/<set>)
  --results <file>   where to append the run (default evals/RESULTS.md; a dry run only prints
                     unless this is given)`;

/** The command; returns the exit code. */
export async function main(args: string[]): Promise<number> {
  let parsed;
  try {
    parsed = parseArgs({
      args,
      allowPositionals: true,
      options: {
        model: { type: "string" },
        limit: { type: "string" },
        "dry-run": { type: "boolean", default: false },
        "yes-spend": { type: "boolean", default: false },
        judge: { type: "string" },
        dir: { type: "string" },
        results: { type: "string" },
      },
    });
  } catch (err) {
    console.error(`${err instanceof Error ? err.message : err}\n\n${USAGE}`);
    return 1;
  }
  // A wrong AI_TIER stops the runner as it stops the server (decisions.md D125).
  let tier;
  try {
    tier = tierOf(Deno.env.get("AI_TIER"));
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    return 1;
  }
  const { values, positionals } = parsed;
  const set = positionals[0] as SetName;
  if (positionals.length !== 1 || !SETS.includes(set)) {
    console.error(
      `Name one set: ${SETS.join(", ")}.\n\n${USAGE}`,
    );
    return 1;
  }
  const dryRun = values["dry-run"];
  if (!dryRun && !values.model) {
    console.error(`--model is required for a run that calls the model.\n\n${USAGE}`);
    return 1;
  }
  const route = ROUTE_OF[set];
  // A dry run without --model reports D3's model for the route, not the tier's default.
  const model = values.model ?? routesFor("paid", false)[route].model;
  // D123 as code: outside the paid tier no model id that is not :free is sent to, the judge's
  // included, whatever the flags; --yes-spend only approves the cost of a paid run.
  const refuseNotFree = (id: string) => {
    if (dryRun || tier === "paid" || id.endsWith(":free")) return false;
    console.error(
      `${id} is not a :free model and AI_TIER is not paid: nothing was sent. Use a :free id, ` +
        "or set AI_TIER=paid on the production project only (decisions.md D123).",
    );
    return true;
  };
  if (refuseNotFree(model)) return 1;
  const price = priceOf(model);
  if (!dryRun && !price) {
    console.error(
      `No price for ${model}: add it to PRICES in evals/run.ts (${
        Object.keys(PRICES).join(", ")
      }).`,
    );
    return 1;
  }
  const limit = values.limit === undefined ? Infinity : Number(values.limit);
  if (!(limit >= 1) || (limit !== Infinity && !Number.isInteger(limit))) {
    console.error("--limit takes a whole number of at least 1");
    return 1;
  }

  if (set === "safety") { // before the job's estimate
    if (values.judge) setJudge(values.judge);
    else if (model.endsWith(":free")) setJudge(model);
    if (!priceOf(JUDGE)) {
      console.error(`No price for the judge ${JUDGE}: add it to PRICES in evals/run.ts.`);
      return 1;
    }
    if (refuseNotFree(JUDGE)) return 1;
  }
  const foods = await loadFoods();
  const index = indexFoods(foods);
  const dir = values.dir ?? join(HERE, set);
  const shownDir = relative(ROOT, dir) || dir;
  const plateSystemBlocks = { shared: SYSTEM, route: plateSystem(promptLines(foods)) };
  const job = set === "plates"
    ? await platesJob(dir, shownDir, index, limit, plateSystemBlocks)
    : set === "advice"
    ? await adviceJob(dir, `${shownDir}/set.json`, index, limit, plateSystemBlocks)
    : set === "safety"
    ? await safetyJob(dir, shownDir, foods, limit)
    : set === "chat"
    ? await chatJob(dir, `${shownDir}/cases.json`, foods, limit)
    : await menusJob(dir, `${shownDir}/set.json`, foods, limit);
  if (job.problems.length > 0) {
    console.error(`The set is not ready; nothing was sent:\n- ${job.problems.join("\n- ")}`);
    return 1;
  }
  if (job.free) console.log(`${job.free}\n`);
  const named = (u: Usage) => u.model || model;
  const costOf = (usage: Usage[]) =>
    usage.reduce<number | null>((sum, u) => {
      const p = priceOf(named(u));
      return sum === null || !p ? null : sum + cost(u.tokens, p);
    }, 0);

  if (!dryRun) {
    console.log(`${job.title}, model ${model}`);
    for (const e of job.estimate) {
      const t = e.tokens;
      console.log(
        `Estimated tokens${e.model ? ` of ${e.model}` : ""} (${e.note}): input ` +
          `${thousands(t.input)}, output ${thousands(t.output)}, cache write ` +
          `${thousands(t.cache_write)}, cache read ${thousands(t.cache_read)}`,
      );
    }
    console.log(
      `Estimated cost: ${usd(costOf(job.estimate)!)} at the prices checked on ` +
        `${PRICES_CHECKED}; the real cost is computed from the usage after the run.`,
    );
    // `provider/model` ids go through OpenRouter, bare `claude-...` ids to Anthropic (claude.ts).
    const keyName = model.includes("/") ? "OPENROUTER_API_KEY" : "ANTHROPIC_API_KEY";
    const keys = new Set([keyName]);
    if (set === "safety") {
      keys.add(JUDGE.includes("/") ? "OPENROUTER_API_KEY" : "ANTHROPIC_API_KEY");
    }
    for (const key of keys) {
      if (!Deno.env.get(key)) {
        console.log(
          `${key} is not set: nothing was sent. With the owner's key in ` +
            "supabase/functions/.env, add --env-file=supabase/functions/.env after `deno run`.",
        );
        return 1;
      }
    }
    if (costOf(job.estimate) !== 0 && !values["yes-spend"]) {
      console.log(
        "Nothing was sent. This run costs money: once the owner has approved the estimate " +
          "above, run the same command with --yes-spend.",
      );
      return 1;
    }
  }

  const rows: UsageRow[] = [];
  const sink = usageSink(rows, tier === "paid");
  // models.ts: "changing a route's model is a one-line change". A server-side fallback would answer
  // with another model, so a model other than the route's own is measured without it.
  if (model !== ROUTES[route].model) {
    delete ROUTES[route].fallbacks;
    delete ROUTES[route].betas;
  }
  ROUTES[route].model = model;
  // Through OpenRouter a paid model is called as the server's paid tier does: zero data retention
  // (a :free id has no such endpoint, models.ts).
  const through = (r: "plate" | "chat" | "menu" | "review", id: string) => {
    if (id.includes("/") && !id.endsWith(":free")) ROUTES[r].provider = { zdr: true };
    else delete ROUTES[r].provider;
  };
  through(route, model);
  // The judge's calls (safety.ts): Sonnet 5.5, but a free model under test judges itself, so that
  // a free run costs nothing; the section's model line and the JSON file say which judged.
  if (set === "safety") {
    ROUTES.review.model = JUDGE;
    through("review", JUDGE);
    delete ROUTES.review.fallbacks;
    delete ROUTES.review.betas;
  }
  const measure: Measure = async (call) => {
    const first = rows.length;
    let value = null;
    let error: string | null = null;
    try {
      value = await call();
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }
    const tokens: Tokens = { input: 0, output: 0, cache_read: 0, cache_write: 0 };
    for (const row of rows.slice(first)) {
      tokens.input += row.input_tokens;
      tokens.output += row.output_tokens;
      tokens.cache_read += row.cache_read_tokens;
      tokens.cache_write += row.cache_write_tokens;
    }
    return { value, error, tokens };
  };
  let result: SetRun;
  try {
    result = await job.run({ dryRun, measure, log: (line) => console.log(line) });
  } finally {
    await sink.shutdown();
  }

  const date = new Date();
  const costUsd = costOf(result.usage);
  const tokenLines = result.usage.map((u) => {
    const t = u.tokens;
    return `- ${u.model ? `Judge tokens (${u.model})` : "Tokens"}: input ${thousands(t.input)}, ` +
      `output ${thousands(t.output)}, cache read ${thousands(t.cache_read)}, cache write ` +
      thousands(t.cache_write);
  });
  const write = !dryRun || values.results !== undefined;
  const resultsFile = values.results ?? join(HERE, "RESULTS.md");
  const details = write
    ? `${set}-${date.toISOString().slice(0, 19).replaceAll(":", "-")}Z-${
      model.replace(/[/:]/g, "-")
    }.json`
    : null;
  const dry = dryRun ? " · dry run (canned replies, not a measurement)" : "";
  const text = [
    `## ${set} · ${model}${dry} · ${date.toISOString().slice(0, 16).replace("T", " ")} UTC`,
    "",
    ...result.body,
    ...tokenLines,
    `- Cost: ${costUsd === null ? "no price known" : usd(costUsd)} at the prices of ` +
    PRICES_CHECKED,
    `- Passes agent.md: ${result.short.length === 0 ? "yes" : "no"}`,
    ...result.short.map((reason) => `  - ${reason}`),
    ...(details ? [`- Details: \`${details}\``] : []),
  ].join("\n") + "\n";
  console.log(`\n${text}`);
  if (details) {
    const header = "# Evaluation results\n\nAppended by `evals/run.ts`, one section per run; " +
      "`evals/README.md` explains them.\n";
    let existing = header;
    try {
      existing = await Deno.readTextFile(resultsFile);
    } catch { /* first run: start the file */ }
    await Deno.writeTextFile(resultsFile, `${existing.trimEnd()}\n\n${text}`);
    await Deno.writeTextFile(
      join(dirname(resultsFile), details),
      JSON.stringify(
        {
          set,
          dir: shownDir,
          model,
          ...(set === "safety" ? { judge: JUDGE } : {}),
          dry_run: dryRun,
          date: date.toISOString(),
          prices_checked: PRICES_CHECKED,
          price: price ?? null,
          summary: { ...result.summary, cost_usd: costUsd },
          [set === "plates" ? "photos" : "cases"]: result.cases,
        },
        null,
        2,
      ) + "\n",
    );
    // Both files are committed under evals/, whose format check would fail on long lines of a
    // judge's reason or an answer: deno fmt lays them out as the check expects.
    const fmt = await new Deno.Command(Deno.execPath(), {
      args: [
        "fmt",
        "--config",
        join(ROOT, "supabase/functions/deno.json"),
        resultsFile,
        join(dirname(resultsFile), details),
      ],
      stdout: "null",
      stderr: "piped",
    }).output();
    if (!fmt.success) {
      console.error(`deno fmt failed: ${new TextDecoder().decode(fmt.stderr)}`);
    }
    console.log(`Appended to ${resultsFile}; details in ${details}`);
  }
  return 0;
}

if (import.meta.main) Deno.exit(await main(Deno.args));
