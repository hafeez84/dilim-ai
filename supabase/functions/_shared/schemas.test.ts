// schemas.ts: the examples of the contracts parse, wrong values are rejected, the enumerations
// are those of 0001_core.sql, and what the SDK sends to the API stays inside the limits of
// structured outputs (API reference, "JSON Schema limitations" and "Schema complexity limits").

import { assert, assertEquals } from "@std/assert";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import * as S from "./schemas.ts";

const kebab = {
  name: "Adana kebap",
  food_id: null,
  portion_label: "1 şiş, yaklaşık 150 g",
  grams: 150,
  category: "protein",
  kcal: 380,
  protein_g: 30,
  carbs_g: 2,
  fat_g: 28,
  fiber_g: 0,
  sugar_g: 0,
  sodium_mg: 620,
  confidence: 0.9,
};

const plate = {
  quality: "ok",
  items: [kebab, { ...kebab, name: "Pilav", portion_label: "1 kase", category: "grain" }],
  proposed: [{ index: 0, fraction: 1 }, { index: 1, fraction: 0.5 }],
  explanation: "Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın.",
  questions: [{
    key: "rice_fat",
    text: "Pilav neyle pişti?",
    options: ["Tereyağı", "Sıvı yağ", "Yağsız", "Bilmiyorum"],
  }],
};

const label = {
  quality: "ok",
  name: "Sade süzme yoğurt",
  category: "dairy",
  per_g: 100,
  package_g: 500,
  kcal: 98,
  protein_g: 6.5,
  carbs_g: 4.2,
  sugar_g: 4.2,
  fat_g: 6,
  fiber_g: null,
  salt_g: 0.1,
};

const menu = {
  days: [{
    date: "2026-12-28",
    meals: [{
      slot: "dinner",
      title: "Izgara tavuk, bulgur pilavı, çoban salata",
      note: "Tavuğu bir gece önceden yoğurtla marine et.",
      items: [{
        food_id: null,
        name: "Izgara tavuk",
        portion_label: "1 porsiyon, yaklaşık 150 g",
        grams: 150,
        kcal: 250,
        protein_g: 45,
        carbs_g: 0,
        fat_g: 7,
      }],
    }],
  }],
};

const review = {
  went_well: ["Yedi günün yedisinde kayıt tuttun."],
  struggled: ["Akşam yemekleri üç kez bütçeyi aştı."],
  goal: "Bu hafta akşam yemeğinde pilavı yarım porsiyona indir.",
  notes: [
    {
      key: "dinner_over_budget",
      kind: "pattern",
      text: "Akşam yemeklerinde porsiyonu aşmaya yatkın (12 günde 4 kez).",
      effect: null,
    },
    {
      key: "prefers_chicken",
      kind: "pattern",
      text: "Tavuğu kırmızı ete tercih ediyor.",
      effect: { menu_prefer: ["chicken"] },
    },
  ],
};

/** D60: the text route answers the items and the meal the words name, never a question. */
const text = { items: plate.items, slot: "lunch" };

const accepts = (schema: z.ZodType, value: unknown) =>
  assert(schema.safeParse(value).success, JSON.stringify(schema.safeParse(value).error?.issues));
const rejects = (schema: z.ZodType, value: unknown) => assert(!schema.safeParse(value).success);

Deno.test("the examples of the contracts parse", () => {
  accepts(S.PlateAnalysis, plate);
  accepts(S.PlateAnalysis, { ...plate, questions: [] });
  accepts(S.TextAnalysis, text);
  accepts(S.LabelReading, label);
  accepts(S.WeekMenu, menu);
  accepts(S.WeekReview, review);
});

Deno.test("wrong values are rejected", () => {
  const item = (change: object) => ({ ...plate, items: [{ ...kebab, ...change }] });
  const proposed = (fraction: number, index = 0) => ({ ...plate, proposed: [{ index, fraction }] });
  const questions = (n: number, options = plate.questions[0]!.options) => ({
    ...plate,
    questions: Array.from({ length: n }, () => ({ ...plate.questions[0], options })),
  });
  rejects(S.PlateAnalysis, { ...plate, quality: "great" });
  rejects(S.PlateAnalysis, item({ category: "meat" }));
  rejects(S.PlateAnalysis, item({ confidence: 1.5 }));
  rejects(S.PlateAnalysis, item({ kcal: -10 }));
  rejects(S.PlateAnalysis, item({ food_id: undefined }));
  rejects(S.PlateAnalysis, proposed(0.25));
  rejects(S.PlateAnalysis, proposed(1, 5)); // no item 5
  rejects(S.PlateAnalysis, proposed(1, 0.5));
  accepts(S.PlateAnalysis, questions(1));
  rejects(S.PlateAnalysis, questions(2)); // at most one (D138)
  rejects(S.PlateAnalysis, questions(3));
  rejects(S.PlateAnalysis, questions(1, ["Evet"])); // two to four options
  rejects(S.PlateAnalysis, questions(1, ["a", "b", "c", "d", "e"]));
  rejects(S.PlateAnalysis, { ...plate, explanation: "x".repeat(301) });
  accepts(S.TextAnalysis, { ...text, slot: null });
  // D80: the words may name iftar or sahur (meal-advice uses them only in Ramadan mode)
  accepts(S.TextAnalysis, { ...text, slot: "iftar" });
  accepts(S.TextAnalysis, { ...text, slot: "sahur" });
  rejects(S.TextAnalysis, { ...text, slot: "brunch" });
  rejects(S.TextAnalysis, { items: plate.items }); // the slot is required, null when not named

  rejects(S.LabelReading, { ...label, quality: "no_food" });
  rejects(S.LabelReading, { ...label, per_g: 0 });
  rejects(S.LabelReading, { ...label, salt_g: -1 });

  const meal = menu.days[0]!.meals[0]!;
  const withMeal = (change: object) => ({
    days: [{ ...menu.days[0], meals: [{ ...meal, ...change }] }],
  });
  rejects(S.WeekMenu, { days: [{ ...menu.days[0], date: "28.12.2026" }] });
  rejects(S.WeekMenu, withMeal({ slot: "brunch" }));
  rejects(S.WeekMenu, withMeal({ title: "x".repeat(81) }));
  rejects(S.WeekMenu, withMeal({ note: "x".repeat(201) }));
  rejects(S.WeekMenu, withMeal({ items: [] }));

  const note = review.notes[0]!;
  rejects(S.WeekReview, { ...review, went_well: ["a", "b", "c"] });
  rejects(S.WeekReview, { ...review, struggled: ["a", "b", "c"] });
  rejects(S.WeekReview, { ...review, goal: "x".repeat(121) });
  rejects(S.WeekReview, { ...review, notes: [{ ...note, key: "drinks too much" }] });
  // the fasting day's patterns (D80)
  accepts(S.WeekReview, { ...review, notes: [{ ...note, key: "sahur_skipped" }] });
  accepts(S.WeekReview, { ...review, notes: [{ ...note, key: "iftar_over_budget" }] });
  rejects(S.WeekReview, { ...review, notes: [{ ...note, kind: "preference" }] });
  rejects(S.WeekReview, { ...review, notes: [{ ...note, text: "x".repeat(161) }] });
  rejects(S.WeekReview, { ...review, notes: [{ ...note, effect: { menu_prefer: "chicken" } }] });
});

Deno.test("the enumerations are those of 0001_core.sql", async () => {
  const sql = await Deno.readTextFile(
    new URL("../../migrations/0001_core.sql", import.meta.url),
  );
  const types = Object.fromEntries(
    [...sql.matchAll(/create type public\.(\w+) as enum \(([^)]*)\)/g)].map(([, name, list]) => [
      name,
      [...list!.matchAll(/'([^']*)'/g)].map(([, value]) => value),
    ]),
  );
  const ours: Record<string, z.ZodEnum> = {
    sex: S.Sex,
    workouts: S.Workouts,
    goal: S.Goal,
    health_condition: S.HealthCondition,
    obstacle: S.Obstacle,
    exclusion: S.Exclusion,
    meal_slot: S.MealSlot,
    meal_source: S.MealSource,
    food_category: S.FoodCategory,
    verdict: S.Verdict,
    theme: S.Theme,
    units: S.Units,
    consent_kind: S.ConsentKind,
    note_kind: S.NoteKind,
    subscription_status: S.SubscriptionStatus,
    weather_condition: S.WeatherCondition,
    tone: S.Tone,
  };
  assertEquals(Object.keys(ours).sort(), Object.keys(types).sort());
  for (const [name, schema] of Object.entries(ours)) {
    assertEquals(schema.options, types[name], name);
  }
});

// Keywords structured outputs rejects (or, for minItems, accepts only as 0 or 1).
const UNSUPPORTED = [
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "multipleOf",
  "minLength",
  "maxLength",
  "maxItems",
  "uniqueItems",
  "pattern",
  "oneOf",
  "not",
];

function audit(node: unknown, counts = { optional: 0, union: 0 }) {
  if (Array.isArray(node)) node.forEach((n) => audit(n, counts));
  if (typeof node !== "object" || node === null) return counts;
  const schema = node as Record<string, unknown>;
  for (const key of UNSUPPORTED) assert(!(key in schema), `${key} in ${JSON.stringify(schema)}`);
  if ("minItems" in schema) assert(schema.minItems === 0 || schema.minItems === 1);
  if ("anyOf" in schema || Array.isArray(schema.type)) counts.union++;
  if (schema.type === "object") {
    assertEquals(schema.additionalProperties, false);
    const properties = Object.keys(schema.properties as object);
    const required = (schema.required ?? []) as string[];
    counts.optional += properties.filter((p) => !required.includes(p)).length;
  }
  for (const [key, value] of Object.entries(schema)) {
    if (key !== "enum" && key !== "required") audit(value, counts);
  }
  return counts;
}

Deno.test("what the SDK sends stays inside the limits of structured outputs", () => {
  for (
    const schema of [S.PlateAnalysis, S.TextAnalysis, S.LabelReading, S.WeekMenu, S.WeekReview]
  ) {
    const counts = audit(betaZodOutputFormat(schema).schema);
    assert(counts.optional <= 24, `optional parameters: ${counts.optional}`);
    assert(counts.union <= 16, `union-typed parameters: ${counts.union}`);
  }
});
