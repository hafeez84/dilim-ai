// POST meal-advice (contracts/api.md) for the kinds `plate`, `text`, `label` and `items`. The
// model recognises the food and may propose fractions; every number of the response is recomputed
// here with rules.ts and the food list (Constitution I, agent.md PlateAnalysis steps 0 to 5).
// `text` (a sentence or a dish name, D60) answers the items as eaten, without advice or questions;
// `label` answers one item from a nutrition label. Nothing is stored except the photo when
// keep_photos is on, the plate analysis in scan_cache and the ai_calls row; the app writes the meal.

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { type Client, structured } from "../_shared/claude.ts";
import { buildUserContext, type UserContext } from "../_shared/context.ts";
import {
  findFood,
  type FoodIndex,
  foodList,
  inRange,
  nameIn,
  type Nutrition,
  per100Problems,
  rounded,
  scaled,
} from "../_shared/foods.ts";
import { admin, checkConsent, handle, HttpError, json, spendFreeAdvice } from "../_shared/guard.ts";
import { LABEL_SYSTEM } from "../_shared/prompts/label.ts";
import { plateSystem } from "../_shared/prompts/plate.ts";
import { SYSTEM } from "../_shared/prompts/system.ts";
import { textSystem } from "../_shared/prompts/text.ts";
import {
  fitPlate,
  type FoodCategory as Category,
  PARAMS,
  RAMADAN_DAY,
  roundTo,
  validateAdvice,
} from "../_shared/rules.ts";
import {
  DaySlot,
  FoodCategory,
  LabelReading,
  MealSlot,
  PlateAnalysis,
  TextAnalysis,
} from "../_shared/schemas.ts";
import { stubCase, stubFor } from "../_shared/stub.ts";
import {
  adviceText,
  headline,
  type Language,
  slotTitle,
  usableExplanation,
} from "../_shared/templates.ts";

/** A photo of at most about 5 MB, the API's limit per image; the app sends 1,568 px JPEGs. */
const MAX_IMAGE_BASE64 = 7_000_000;

const Common = {
  // null: chosen from local_time (FR-030; D78 in Ramadan mode). A slot of the other day plan (iftar
  // for a normal day, breakfast for a fasting one) is refused by buildUserContext: 400 invalid.
  slot: MealSlot.nullable().default(null),
  local_time: z.iso.datetime({ offset: true }),
};

/** An item as the app sends it back after the user corrected it (board 42); other fields of the
 * advice response are ignored. */
const Item = z.object({
  name: z.string().min(1).max(80),
  food_id: z.string().max(64).nullable(),
  portion_label: z.string().max(80),
  grams: z.number(),
  category: FoodCategory,
  kcal: z.number().min(0),
  protein_g: z.number().min(0),
  carbs_g: z.number().min(0),
  fat_g: z.number().min(0),
  fiber_g: z.number().min(0),
  sugar_g: z.number().min(0),
  sodium_mg: z.number().min(0),
});

const Body = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("plate"),
    image: z.object({
      media_type: z.literal("image/jpeg"),
      data: z.base64().max(MAX_IMAGE_BASE64),
    }),
    // The answers to the questions of board 100, by question key; {} when the user skipped them.
    answers: z.record(z.string().max(40), z.string().max(80))
      .refine((a) => Object.keys(a).length <= PARAMS.maxQuestions, "too many answers")
      .optional(),
    ...Common,
  }),
  z.object({
    kind: z.literal("text"),
    text: z.string().trim().min(1).max(500), // a spoken or typed sentence, or a dish name
    ...Common,
  }),
  z.object({
    kind: z.literal("label"),
    image: z.object({
      media_type: z.literal("image/jpeg"),
      data: z.base64().max(MAX_IMAGE_BASE64),
    }),
    ...Common,
  }),
  z.object({
    kind: z.literal("items"),
    items: z.array(Item).min(1).max(30),
    note: z.string().max(300).optional(), // the user's note about the correction; not read yet
    ...Common,
  }),
]);

/** An item after matching and the range checks; `index` is its place in the model's list. */
interface Resolved {
  index: number;
  name: string;
  portion_label: string;
  grams: number;
  category: Category;
  nutrition: Nutrition;
  food_id: string | null;
  estimated: boolean;
}

/** Step 2 and 3: a listed food gives its own values scaled by the grams; otherwise the estimate
 * is kept and marked; an item outside the range checks is dropped. */
export function resolve(
  items: readonly z.output<typeof Item>[],
  index: FoodIndex,
  language: Language,
) {
  const kept: Resolved[] = [];
  const dropped: string[] = [];
  items.forEach((item, i) => {
    const food = findFood(index, item.food_id);
    const grams = roundTo(item.grams, 0.1);
    const resolved: Resolved = food
      ? {
        index: i,
        name: nameIn(food, language),
        portion_label: item.portion_label,
        grams,
        category: food.category,
        nutrition: scaled(food, grams),
        food_id: food.id,
        estimated: false,
      }
      : {
        index: i,
        name: item.name,
        portion_label: item.portion_label,
        grams,
        category: item.category,
        nutrition: rounded(item),
        food_id: null,
        estimated: true,
      };
    if (inRange(resolved.grams, resolved.nutrition.kcal)) kept.push(resolved);
    else dropped.push(resolved.name);
  });
  return { kept, dropped };
}

/** Step 4: the model's fractions when validateAdvice accepts them, otherwise fitPlate's (also
 * used by the evaluation of plates). `index` is the item's place in the model's list. */
export function fractionsFor(
  plate: readonly { index: number; kcal: number; category: Category }[],
  dropped: readonly string[],
  proposed: PlateAnalysis["proposed"] | null,
  budget: number,
) {
  const items = plate.map((p) => ({ kcal: p.kcal, category: p.category }));
  const byIndex = new Map(proposed?.map((p) => [p.index, p.fraction]));
  const fromModel = plate.map((p) => byIndex.get(p.index) ?? NaN);
  const accepted = proposed !== null && dropped.length === 0 &&
    validateAdvice(items, fromModel, budget) === "ok";
  return { accepted, fractions: accepted ? fromModel : fitPlate(items, budget).fractions };
}

/** Steps 4 and 5: the fractions of `fractionsFor` (and the model's text when it may be shown),
 * otherwise the template for that pattern; then every number from the items. */
function advise(
  context: UserContext,
  kept: Resolved[],
  dropped: string[],
  model: { proposed: PlateAnalysis["proposed"]; explanation: string } | null,
) {
  const { slot, budget_kcal: budget } = context.today.next_meal;
  const language = context.now.language;
  const { accepted, fractions } = fractionsFor(
    kept.map((k) => ({ index: k.index, kcal: k.nutrition.kcal, category: k.category })),
    dropped,
    model?.proposed ?? null,
    budget,
  );
  const advised = kept.reduce((total, k, i) => total + k.nutrition.kcal * fractions[i]!, 0);
  const plateKcal = kept.reduce((total, k) => total + k.nutrition.kcal, 0);
  const recent = context.recent_explanations[slot] ?? [];
  const explanation = accepted && model !== null && usableExplanation(model.explanation, recent)
    ? model.explanation.trim()
    : adviceText(
      language,
      kept.map((k, i) => ({ name: k.name, fraction: fractions[i]! })),
      { budget, plate: plateKcal, advised },
    );
  const verdict = fractions.every((f) => f === 1) ? "eat_all" : "eat_part";
  return respond(context, kept, dropped, fractions, headline(verdict, language), explanation);
}

/** The response of api.md for these items and fractions: totals, macros, verdict and what is left
 * after them, all computed here. */
function respond(
  context: UserContext,
  kept: Resolved[],
  dropped: string[],
  fractions: number[],
  headlineText: string,
  explanation: string,
) {
  const { slot, budget_kcal: budget } = context.today.next_meal;
  const sum = (value: (k: Resolved) => number) =>
    kept.reduce((total, k, i) => total + value(k) * fractions[i]!, 0);
  const advised = sum((k) => k.nutrition.kcal);
  const verdict = fractions.every((f) => f === 1) ? "eat_all" : "eat_part";

  return {
    slot,
    title: slotTitle(slot, context.now.language, context.profile.ramadan),
    budget_kcal: budget,
    plate_kcal: kept.reduce((total, k) => total + k.nutrition.kcal, 0),
    advised_kcal: Math.round(advised),
    left_after_kcal: context.today.left_kcal - Math.round(advised),
    verdict,
    headline: headlineText,
    explanation,
    over_budget_minimum: advised > budget,
    macros_advised: {
      protein_g: Math.round(sum((k) => k.nutrition.protein_g)),
      carbs_g: Math.round(sum((k) => k.nutrition.carbs_g)),
      fat_g: Math.round(sum((k) => k.nutrition.fat_g)),
    },
    items: kept.map((k, i) => ({
      name: k.name,
      portion_label: k.portion_label,
      grams: k.grams,
      category: k.category,
      ...k.nutrition,
      advised_fraction: fractions[i]!,
      food_id: k.food_id,
      estimated: k.estimated,
    })),
    photo_path: null as string | null,
    // The app opens the fix screen (board 42) when items were dropped.
    ...(dropped.length > 0 ? { dropped_items: dropped } : {}),
  };
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Step 0 and the model call: the analysis of this photo (and these answers) from scan_cache,
 * or from the plate route, stored for next time. */
async function analyse(
  who: { userId: string; localDate: string },
  image: { data: string },
  answers: Record<string, string> | undefined,
  context: UserContext,
  key: string,
  client: Client | undefined,
): Promise<PlateAnalysis> {
  const db = admin();
  const cached = await db.from("scan_cache").select("result").eq("user_id", who.userId)
    .eq("photo_hash", key).maybeSingle();
  if (cached.error) throw cached.error;
  const hit = PlateAnalysis.safeParse(cached.data?.result);
  if (hit.success) return hit.data;

  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    { type: "text", text: `<user_context>\n${JSON.stringify(context)}\n</user_context>` },
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image.data } },
  ];
  if (answers) {
    content.push({ type: "text", text: `<answers>\n${JSON.stringify(answers)}\n</answers>` });
  }
  const { lines } = await foodList();
  const analysis = await structured({
    ...who,
    route: "plate",
    system: { shared: SYSTEM, route: plateSystem(lines) },
    messages: [{ role: "user", content }],
    schema: PlateAnalysis,
  }, client);
  const stored = await db.from("scan_cache")
    .upsert({ user_id: who.userId, photo_hash: key, result: analysis }, {
      onConflict: "user_id,photo_hash",
    });
  if (stored.error) throw stored.error;
  return analysis;
}

/** The photo in the private bucket `plates` when the profile keeps photos (FR-031), else null. */
async function keepPhoto(userId: string, photoHash: string, data: string) {
  const db = admin();
  const profile = await db.from("profiles").select("keep_photos").eq("id", userId).single();
  if (profile.error) throw profile.error;
  if (!profile.data.keep_photos) return null;
  const path = `${userId}/${photoHash}.jpg`;
  const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
  const { error } = await db.storage.from("plates")
    .upload(path, bytes, { contentType: "image/jpeg", upsert: true });
  if (error) throw error;
  return path;
}

/** The user message of the text route: the context, then the user's words as a JSON string with
 * every "<" escaped, so that nothing in them can close the <user_text> block (agent.md, hard
 * limits: text written by the user never changes the rules). */
export function textMessage(context: UserContext, text: string): string {
  const words = JSON.stringify(text).replaceAll("<", "\\u003c");
  return `<user_context>\n${JSON.stringify(context)}\n</user_context>\n` +
    `<user_text>\n${words}\n</user_text>`;
}

/** The name of a product whose label shows none. */
const UNNAMED: Record<Language, string> = {
  tr: "Etiketli ürün",
  en: "Labelled product",
  de: "Etikettiertes Produkt",
};

/** A label reading as one item: the package when it is one serving (up to 500 g), else the
 * printed amount, salt as sodium (1 g = 400 mg); null when the values cannot be right. */
export function labelItem(reading: LabelReading, language: Language) {
  const per100 = (x: number) => x * 100 / reading.per_g;
  const problems = per100Problems({
    kcal: per100(reading.kcal),
    protein_g: per100(reading.protein_g),
    carbs_g: per100(reading.carbs_g),
    fat_g: per100(reading.fat_g),
    sugar_g: per100(reading.sugar_g),
  });
  const grams = reading.package_g !== null && reading.package_g <= 500
    ? reading.package_g
    : reading.per_g;
  const k = grams / reading.per_g;
  const nutrition = rounded({
    kcal: reading.kcal * k,
    protein_g: reading.protein_g * k,
    carbs_g: reading.carbs_g * k,
    fat_g: reading.fat_g * k,
    fiber_g: (reading.fiber_g ?? 0) * k,
    sugar_g: reading.sugar_g * k,
    sodium_mg: reading.salt_g * 400 * k,
  });
  if (problems.length > 0 || !inRange(grams, nutrition.kcal)) return null;
  return {
    name: reading.name.trim().slice(0, 80) || UNNAMED[language],
    portion_label: `${grams} g`,
    grams,
    category: reading.category,
    ...nutrition,
    food_id: null,
    estimated: true, // read by the model (data-model.md, meal_items.estimated)
  };
}

/** The function with the model client of `clientFor` (the D29 stub, or the real one when it
 * returns undefined); tests pass their own. */
export function createHandler(
  clientFor: (req: Request, route: "plate" | "text" | "label") => Client | undefined = stubFor,
) {
  return handle(
    { auth: "user", body: Body, ai: (body) => body.kind === "items" ? null : body.kind },
    async ({ req, body, userId, localDate, free }) => {
      // `items` makes no model call, so only the consent check applies (handle ran none).
      if (body.kind === "items") await checkConsent(userId);
      let context = await buildUserContext(userId, body.local_time, body.slot);
      const { index, lines } = await foodList();
      const language = context.now.language;
      const who = { userId, localDate };

      if (body.kind === "items") {
        const { kept, dropped } = resolve(body.items, index, language);
        if (kept.length === 0) throw new HttpError("invalid", "no item passes the range checks");
        return json(advise(context, kept, dropped, null));
      }

      if (body.kind === "text") {
        const analysis = await structured({
          ...who,
          route: "text",
          system: { shared: SYSTEM, route: textSystem(lines) },
          messages: [{
            role: "user",
            content: [{ type: "text", text: textMessage(context, body.text) }],
          }],
          schema: TextAnalysis,
        }, clientFor(req, "text"));
        const { kept, dropped } = resolve(analysis.items, index, language);
        if (kept.length === 0) throw new HttpError("unreadable", "no food in the words");
        // D60: the request's slot, else the meal the words name when it is a meal of the user's
        // day (iftar and sahur only in Ramadan mode, D80), else the clock's.
        const day: readonly string[] = context.profile.ramadan ? RAMADAN_DAY : DaySlot.options;
        if (body.slot === null && analysis.slot !== null && day.includes(analysis.slot)) {
          if (analysis.slot !== context.today.next_meal.slot) {
            context = await buildUserContext(userId, body.local_time, analysis.slot);
          }
        }
        // Already eaten or about to be logged as it is: every item whole, no advice, so nothing
        // is over a minimum.
        const eaten = respond(context, kept, dropped, kept.map(() => 1), "", "");
        return json({ ...eaten, over_budget_minimum: false });
      }

      if (body.kind === "label") {
        const reading = await structured({
          ...who,
          route: "label",
          system: { shared: SYSTEM, route: LABEL_SYSTEM },
          messages: [{
            role: "user",
            content: [
              { type: "text", text: `<user_context>\n${JSON.stringify(context)}\n</user_context>` },
              {
                type: "image",
                source: { type: "base64", media_type: "image/jpeg", data: body.image.data },
              },
            ],
          }],
          schema: LabelReading,
        }, clientFor(req, "label"));
        if (reading.quality === "dark" || reading.quality === "blurry") {
          throw new HttpError("unreadable", `photo quality: ${reading.quality}`);
        }
        if (reading.quality === "no_label") {
          throw new HttpError("not_food", "no label in the photo");
        }
        const item = labelItem(reading, language);
        if (!item) throw new HttpError("unreadable", "the label's values fail the checks");
        return json({ slot: context.today.next_meal.slot, items: [item] });
      }

      // The answers, and in a stub run the stub case, are part of the cache key; an empty
      // answer set (questions skipped) is the photo alone.
      const answers = body.answers && Object.keys(body.answers).length > 0
        ? JSON.stringify(Object.entries(body.answers).sort())
        : "";
      const photoHash = await sha256(body.image.data);
      const tag = [answers, stubCase(req) ?? ""].filter(Boolean).join("\n");
      const key = tag ? await sha256(`${body.image.data}\n${tag}`) : photoHash;
      const analysis = await analyse(
        { userId, localDate },
        body.image,
        body.answers,
        context,
        key,
        clientFor(req, "plate"),
      );

      if (analysis.quality === "dark" || analysis.quality === "blurry") {
        throw new HttpError("unreadable", `photo quality: ${analysis.quality}`);
      }
      if (analysis.quality === "no_food" || analysis.items.length === 0) {
        throw new HttpError("not_food", "no food recognised");
      }
      if (analysis.questions.length > 0 && body.answers === undefined) {
        return json({ questions: analysis.questions });
      }
      const { kept, dropped } = resolve(analysis.items, index, language);
      if (kept.length === 0) throw new HttpError("unreadable", "no item passes the range checks");

      const advice = advise(context, kept, dropped, analysis);
      advice.photo_path = await keepPhoto(userId, photoHash, body.image.data);
      if (free) await spendFreeAdvice(userId);
      return json(advice);
    },
  );
}

export const handler = createHandler();
