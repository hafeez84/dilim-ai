// The pure parts of story 6's own screens: manual entry's form (board 50), the water glasses
// (boards 53, 54), the day detail's movement line and the choice of its tip (board 54).
// No imports, so `deno test` runs it as it is; logging.ts reads and writes the data and asks
// rules.ts for every figure (exerciseKcal, healthChecks, waterGoal, chooseSlot).

/** FR-074: a glass and a bottle. */
export const GLASS_ML = 250;
export const BOTTLE_ML = 500;

/** Glasses drunk (whole ones) and the goal in glasses: 1,250 of 2,000 ml → 5 of 8 (board 54). */
export const glasses = (ml: number, goalMl: number) => ({ drunk: Math.floor(ml / GLASS_ML), goal: Math.ceil(goalMl / GLASS_ML) });

export type ManualForm = { name: string; portion: string; kcal: string; protein: string; carbs: string; fat: string };

/** A manual entry as a meal_items row without user and meal (data-model.md). */
export type ManualItem = {
  name: string;
  portion_label: string;
  grams: number;
  category: 'mixed';
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  sugar_g: number;
  sodium_mg: number;
  advised_fraction: null;
  eaten_fraction: 1;
  estimated: false;
};

/** meals.title is 1 to 80 characters. */
const NAME_MAX = 80;
/** ponytail: manual entry asks no weight, but meal_items.grams and foods.portion_g must be over
 * 0; one portion is stored as 100 g and the portion label carries what the user typed. A weight
 * field on board 50 would replace it. */
const PORTION_G = 100;
const KCAL = /^\d{1,4}$/;
const GRAMS = /^\d{1,4}(?:[.,]\d)?$/;

/** "12,5" → 12.5, "" → 0 (left empty: unknown); null when it is not a number the columns take. */
function grams(text: string): number | null {
  const t = text.trim();
  if (t === '') return 0;
  return GRAMS.test(t) ? Number(t.replace(',', '.')) : null;
}

/** The item, or null while the name or the calories are missing or a number cannot be stored.
 * Only a name and calories are needed (scenario 12); `onePortion` labels an empty portion. */
export function manualItem(form: ManualForm, onePortion: string): ManualItem | null {
  const name = form.name.trim().slice(0, NAME_MAX);
  const kcal = form.kcal.trim();
  const protein = grams(form.protein);
  const carbs = grams(form.carbs);
  const fat = grams(form.fat);
  if (!name || !KCAL.test(kcal) || protein === null || carbs === null || fat === null) return null;
  return {
    name,
    portion_label: form.portion.trim() || onePortion,
    grams: PORTION_G,
    category: 'mixed', // board 50 asks no category
    kcal: Number(kcal),
    protein_g: protein,
    carbs_g: carbs,
    fat_g: fat,
    fiber_g: 0,
    sugar_g: 0,
    sodium_mg: 0,
    advised_fraction: null,
    eaten_fraction: 1,
    estimated: false,
  };
}

/** A food name as compared for "the same food": trimmed, inner spaces single, case ignored, and
 * the Turkish dotted and dotless i taken as one letter (no locale tables: D15). */
export const nameKey = (name: string) => name.trim().replace(/\s+/g, ' ').replace(/[İIı]/g, 'i').toLowerCase();

/** The user's own food with this name, if there is one: saving a name again updates it instead
 * of adding a second one. */
export const sameNamed = <T extends { name_tr: string }>(foods: readonly T[], name: string): T | undefined =>
  foods.find((food) => nameKey(food.name_tr) === nameKey(name));

export type ExerciseKind = 'walk' | 'run' | 'weights' | 'other';

/** The day's exercise as the movement line lists it: minutes per kind, in the order first logged
 * ("35 dk yürüyüş", board 54). */
export function minutesByKind(logs: readonly { kind: ExerciseKind; minutes: number }[]): { kind: ExerciseKind; minutes: number }[] {
  const sums = new Map<ExerciseKind, number>();
  for (const { kind, minutes } of logs) sums.set(kind, (sums.get(kind) ?? 0) + minutes);
  return [...sums].map(([kind, minutes]) => ({ kind, minutes }));
}

/** healthScore's five checks (rules.ts, healthChecks), each 0, 1 or 2 points. */
export type Check = 'protein' | 'fibre' | 'sugar' | 'sodium' | 'vegFruit';
export type Checks = Record<Check, number>;

const FULL = 2;
const PRAISE_ORDER: readonly Check[] = ['protein', 'fibre', 'vegFruit', 'sugar', 'sodium'];
const SUGGEST_ORDER: readonly Check[] = ['vegFruit', 'fibre', 'protein', 'sugar', 'sodium'];

/** Board 54's tip (D61): praise for the first check with full points and a suggestion for the one
 * with the fewest, ties in a fixed order; either is null when no check qualifies. */
export function healthTip(checks: Checks): { praise: Check | null; suggest: Check | null } {
  const praise = PRAISE_ORDER.find((c) => checks[c] === FULL) ?? null;
  const fewest = Math.min(...SUGGEST_ORDER.map((c) => checks[c]));
  const suggest = fewest < FULL ? (SUGGEST_ORDER.find((c) => checks[c] === fewest) ?? null) : null;
  return { praise, suggest };
}
