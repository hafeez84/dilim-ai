// The shapes the model must answer in (contracts/agent.md, Routes) and the shared enumerations
// (data-model.md, the types of 0001_core.sql). Each schema goes to the API through the SDK's
// `betaZodOutputFormat`, which sends only what structured outputs accept: limits the API cannot
// express (array lengths, number ranges, string lengths, patterns) are moved into the field's
// description, so the model sees them, and are checked in code when the SDK validates the reply
// against the full schema here. Every field is required and only a few are nullable, to stay
// far inside the API's limits of 24 optional and 16 union-typed parameters per request.

import { z } from "zod";
import { PARAMS } from "./rules.ts";
import type {
  FoodCategory as FoodCategoryT,
  Goal as GoalT,
  HealthCondition as HealthConditionT,
  MealSlot as MealSlotT,
  Sex as SexT,
  Theme as ThemeT,
  WeatherCondition as WeatherConditionT,
  Workouts as WorkoutsT,
} from "./rules.ts";

// Enumerations -------------------------------------------------------------------------------
// `satisfies` keeps each list inside the rules.ts type of the same name; schemas.test.ts checks
// every list against 0001_core.sql.

export const Sex = z.enum(["male", "female", "unspecified"] satisfies SexT[]);
export const Workouts = z.enum(["0-2", "3-5", "6+"] satisfies WorkoutsT[]);
export const Goal = z.enum(["lose", "keep", "gain"] satisfies GoalT[]);
export const HealthCondition = z.enum(
  [
    "diabetes",
    "hypertension",
    "heart_kidney",
    "thyroid",
    "pregnancy_breastfeeding",
    "eating_disorder_history",
  ] satisfies HealthConditionT[],
);
export const Obstacle = z.enum(["consistency", "portions", "eating_out", "sweets", "cooking"]);
export const Exclusion = z.enum(["meat_poultry", "seafood", "gluten", "lactose", "nuts"]);
export const MealSlot = z.enum(
  [
    "breakfast",
    "lunch",
    "snack",
    "dinner",
    "evening_snack",
    "iftar",
    "sahur",
  ] satisfies MealSlotT[],
);
/** The slots of the normal day plan; iftar and sahur belong to Ramadan mode (story 10). */
export const DaySlot = MealSlot.exclude(["iftar", "sahur"]);
export type DaySlot = z.infer<typeof DaySlot>;
export const MealSource = z.enum([
  "photo",
  "menu",
  "barcode",
  "label",
  "search",
  "manual",
  "voice",
]);
export const FoodCategory = z.enum(
  [
    "protein",
    "vegetable",
    "fruit",
    "bread",
    "grain",
    "dairy",
    "fat",
    "sweet",
    "sugary_drink",
    "drink",
    "mixed",
  ] satisfies FoodCategoryT[],
);
export const Verdict = z.enum(["eat_all", "eat_part"]);
export const Theme = z.enum(["auto", "spring", "summer", "autumn", "winter"] satisfies ThemeT[]);
export const Units = z.enum(["metric", "imperial"]);
export const ConsentKind = z.enum(["terms", "health_data", "marketing"]);
export const NoteKind = z.enum(["pattern", "preference", "action"]);
export const SubscriptionStatus = z.enum(["none", "trial", "active", "expired"]);
export const WeatherCondition = z.enum(
  ["clear", "cloudy", "rain", "snow"] satisfies WeatherConditionT[],
);
export const Tone = z.enum(["gentle", "direct"]);

// Model outputs ------------------------------------------------------------------------------

const grams = z.number().min(0);

const PlateItem = z.object({
  name: z.string(), // in the app language
  food_id: z.string().nullable(), // an id from the food list, or null
  portion_label: z.string(), // "1 şiş, yaklaşık 150 g"
  grams,
  category: FoodCategory,
  kcal: z.number().min(0),
  protein_g: grams,
  carbs_g: grams,
  fat_g: grams,
  fiber_g: grams,
  sugar_g: grams,
  sodium_mg: z.number().min(0),
  confidence: z.number().min(0).max(1),
});

const PlateFields = {
  items: z.array(PlateItem),
  proposed: z.array(z.object({ index: z.int().min(0), fraction: z.literal([0, 0.5, 1]) })),
  // At most two sentences; stored as meals.advice_text (at most 300 characters).
  explanation: z.string().max(300),
  // Empty when nothing important is unclear.
  questions: z.array(z.object({
    key: z.string(),
    text: z.string(),
    options: z.array(z.string()).min(2).max(4), // one-tap options
  })).max(PARAMS.maxQuestions),
};

/** A plate photo (route `plate`). */
export const PlateAnalysis = z.object({
  quality: z.enum(["ok", "dark", "blurry", "no_food"]),
  ...PlateFields,
}).refine((p) => p.proposed.every(({ index }) => index < p.items.length), {
  message: "proposed index outside items",
  path: ["proposed"],
});

/** A typed or spoken sentence, or a searched dish name (route `text`, D60): the items named, no
 * advice and no questions, and the meal the words name ("öğlen": lunch; "iftarda": iftar, D80),
 * null when they name none; meal-advice uses it only when it is a meal of the user's day. No
 * items: the words name no food. */
export const TextAnalysis = z.object({
  items: z.array(PlateItem),
  slot: MealSlot.nullable(),
});

/** A photo of a nutrition label (route `label`): the values as printed. Code scales them to the
 * amount eaten and turns salt into sodium (1 g salt = 400 mg sodium). */
export const LabelReading = z.object({
  quality: z.enum(["ok", "dark", "blurry", "no_label"]),
  name: z.string(), // the product name as printed, or "" when none is printed
  category: FoodCategory,
  per_g: z.number().min(1), // the amount the printed values are for (g or ml), usually 100
  package_g: z.number().min(1).nullable(), // net amount or stated portion; null when not printed
  kcal: z.number().min(0),
  protein_g: grams,
  carbs_g: grams,
  sugar_g: grams,
  fat_g: grams,
  fiber_g: grams.nullable(), // optional on Turkish labels
  salt_g: grams,
});

/** A week of menu meals (route `menu`). */
export const WeekMenu = z.object({
  days: z.array(z.object({
    date: z.iso.date(),
    meals: z.array(z.object({
      slot: MealSlot,
      title: z.string().min(1).max(80), // becomes meals.title when logged
      note: z.string().max(200), // menu_meals.note
      items: z.array(z.object({
        food_id: z.string().nullable(),
        name: z.string(),
        portion_label: z.string(),
        grams,
        kcal: z.number().min(0),
        protein_g: grams,
        carbs_g: grams,
        fat_g: grams,
      })).min(1),
    })),
  })),
});

/** The initial pattern keys of agent.md; `prefers_` and `avoids_` take a food group. */
export const PatternKey = z.string().regex(
  /^(dinner_over_budget|lunch_over_budget|breakfast_skipped|sahur_skipped|iftar_over_budget|weekend_logging_drop|late_evening_snacks|low_protein_days|low_water_days|eats_out_often|sweets_frequent|(prefers|avoids)_[a-z_]+)$/,
);

/** The weekly review and its notes (route `review`). Lengths are those of weekly_reviews and
 * dietitian_notes. */
export const WeekReview = z.object({
  went_well: z.array(z.string()).max(2),
  struggled: z.array(z.string()).max(2),
  goal: z.string().min(1).max(120), // one sentence
  notes: z.array(z.object({
    key: PatternKey,
    kind: z.enum(["pattern", "action"]),
    text: z.string().min(1).max(160),
    effect: z.object({
      menu_prefer: z.array(z.string()).optional(),
      menu_avoid: z.array(z.string()).optional(),
    }).nullable(),
  })),
});

export type PlateAnalysis = z.infer<typeof PlateAnalysis>;
export type TextAnalysis = z.infer<typeof TextAnalysis>;
export type LabelReading = z.infer<typeof LabelReading>;
export type WeekMenu = z.infer<typeof WeekMenu>;
export type WeekReview = z.infer<typeof WeekReview>;
