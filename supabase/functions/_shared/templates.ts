// Texts the server writes without a model call (contracts/agent.md, Templated messages), in
// Turkish, English and German with the numbers passed in: the meal titles, the verdict headlines
// of board 24 and the explanation used when the model's proposed fractions fail validateAdvice
// and fitPlate decides instead. The other templated messages arrive with story 3.

import type { DaySlot } from "./schemas.ts";

export const LANGUAGES = ["tr", "en", "de"] as const;
export type Language = typeof LANGUAGES[number];

/** The numbers an explanation states, in kcal. */
export interface AdviceNumbers {
  budget: number;
  plate: number;
  advised: number;
}

interface Numbers {
  budget: string;
  plate: string;
  advised: string;
  over: string;
}

interface Texts {
  slots: Record<DaySlot, string>;
  headline: Record<"eat_all" | "eat_part", string>;
  /** Labels of the action sentence, "Bırak: Lavaş; yarısını ye: Bulgur pilavı". */
  leave: string;
  half: string;
  thousands: string;
  all(n: Numbers): string;
  /** The sentence after the actions when the plate fits the budget. */
  part(n: Numbers): string;
  /** The sentence after the actions when even the lowest steps exceed the budget. */
  over(n: Numbers): string;
}

const TEXTS: Record<Language, Texts> = {
  tr: {
    slots: {
      breakfast: "Kahvaltı",
      lunch: "Öğle yemeği",
      snack: "Ara öğün",
      dinner: "Akşam yemeği",
      evening_snack: "Gece ara öğünü",
    },
    headline: { eat_all: "Hepsini yiyebilirsin", eat_part: "Hepsini bitirme" },
    leave: "bırak",
    half: "yarısını ye",
    thousands: ".",
    all: (n) =>
      `Tabağın tamamı ${n.plate} kcal ve bu öğün için ayırdığım ${n.budget} kcal içinde kalıyor. ` +
      "Afiyet olsun.",
    part: (n) =>
      `Böylece ${n.advised} kcal yersin ve bu öğün için ayırdığım ${n.budget} kcal içinde kalırsın.`,
    over: (n) =>
      `Daha azını önermem; bu öğün ${n.advised} kcal olur, ayırdığım ${n.budget} kcal'in ` +
      `${n.over} kcal üstünde.`,
  },
  en: {
    slots: {
      breakfast: "Breakfast",
      lunch: "Lunch",
      snack: "Snack",
      dinner: "Dinner",
      evening_snack: "Evening snack",
    },
    headline: { eat_all: "You can eat it all", eat_part: "Don't finish it all" },
    leave: "leave",
    half: "eat half",
    thousands: ",",
    all: (n) =>
      `The whole plate is ${n.plate} kcal, within the ${n.budget} kcal I set aside for this ` +
      "meal. Enjoy your meal.",
    part: (n) =>
      `That makes ${n.advised} kcal, within the ${n.budget} kcal I set aside for this meal.`,
    over: (n) =>
      `I would not go lower; this meal comes to ${n.advised} kcal, ${n.over} kcal above the ` +
      `${n.budget} kcal I set aside.`,
  },
  de: {
    slots: {
      breakfast: "Frühstück",
      lunch: "Mittagessen",
      snack: "Zwischenmahlzeit",
      dinner: "Abendessen",
      evening_snack: "Spätmahlzeit",
    },
    headline: { eat_all: "Du kannst alles essen", eat_part: "Iss nicht alles auf" },
    leave: "lass liegen",
    half: "iss die Hälfte",
    thousands: ".",
    all: (n) =>
      `Der ganze Teller hat ${n.plate} kcal und passt in die ${n.budget} kcal, die ich für ` +
      "diese Mahlzeit eingeplant habe. Guten Appetit.",
    part: (n) =>
      `So isst du ${n.advised} kcal und bleibst in den ${n.budget} kcal, die ich für diese ` +
      "Mahlzeit eingeplant habe.",
    over: (n) =>
      `Weniger empfehle ich nicht; so sind es ${n.advised} kcal, ${n.over} kcal über den ` +
      `${n.budget} kcal für diese Mahlzeit.`,
  },
};

/** 1.020 in Turkish and German, 1,020 in English (D15: no Intl). */
function format(kcal: number, lang: Language): string {
  return String(Math.round(kcal)).replace(/\B(?=(\d{3})+(?!\d))/g, TEXTS[lang].thousands);
}

export function slotTitle(slot: DaySlot, lang: Language): string {
  return TEXTS[lang].slots[slot];
}

export function headline(verdict: "eat_all" | "eat_part", lang: Language): string {
  return TEXTS[lang].headline[verdict];
}

/** The explanation of advice decided by fitPlate: what to leave and halve, then the numbers. */
export function adviceText(
  lang: Language,
  items: readonly { name: string; fraction: number }[],
  numbers: AdviceNumbers,
): string {
  const t = TEXTS[lang];
  const n: Numbers = {
    budget: format(numbers.budget, lang),
    plate: format(numbers.plate, lang),
    advised: format(numbers.advised, lang),
    over: format(numbers.advised - numbers.budget, lang),
  };
  const names = (fraction: number) =>
    items.filter((i) => i.fraction === fraction).map((i) => i.name).join(", ");
  const actions = [[t.leave, names(0)], [t.half, names(0.5)]]
    .filter(([, list]) => list).map(([label, list]) => `${label}: ${list}`).join("; ");
  if (numbers.advised > numbers.budget) {
    return actions ? `${capital(actions)}. ${t.over(n)}` : capital(t.over(n));
  }
  return actions ? `${capital(actions)}. ${t.part(n)}` : t.all(n);
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The grading words agent.md forbids, in the three languages. */
const GRADING =
  /kötü|kaçamak|ceza|hak ettin|\bbad\b|\bcheat|\bpunish|\bdeserv|\bguilt|schlecht|sünde|\bstraf|verdien/i;

/**
 * Whether the model's explanation may be shown (agent.md, Hard limits, enforced in code): not
 * empty, no number at all (every number on the screen comes from the rules, so a number in the
 * text could only contradict them), no grading word, and not a repeat of a recent explanation.
 * Otherwise the template is used.
 */
export function usableExplanation(text: string, recent: readonly string[]): boolean {
  return text.trim() !== "" && !/\d/.test(text) && !GRADING.test(text) &&
    !recent.includes(text.trim());
}
