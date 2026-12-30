// Texts the server writes without a model call (contracts/agent.md, Templated messages), in
// Turkish, English and German with the numbers passed in: the meal titles, the verdict headlines
// of board 24, the explanation used when the model's proposed fractions fail validateAdvice and
// fitPlate decides instead, and the dietitian's own messages of the day (morning greeting,
// pre-meal message, missed-meal question, evening summary, the nudge; boards 25 and 26). Every
// number comes from the caller, which takes it from rules.ts or stored rows.

import type { MealSlot, RamadanSlot } from "./rules.ts";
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
  slots: Record<MealSlot, string>;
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
      iftar: "İftar",
      sahur: "Sahur",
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
      iftar: "Iftar",
      sahur: "Suhoor",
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
      iftar: "Iftar",
      sahur: "Sahur",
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

/** A meal's title; in Ramadan mode the evening snack after iftar is the day's one snack, "Ara
 * öğün" (board 61). */
export function slotTitle(slot: MealSlot, lang: Language, ramadan = false): string {
  return TEXTS[lang].slots[ramadan && slot === "evening_snack" ? "snack" : slot];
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

/** The planned meals that have a time of their own (profiles.meal_times). */
export type TimedSlot = Exclude<DaySlot, "evening_snack">;

/** The meals the messages of the day speak of: the normal day's timed meals, and a fasting day's
 * sahur, iftar and evening snack (D80), whose snack is "Ara öğün" (board 61). */
export type MessageSlot = TimedSlot | RamadanSlot;

/** The messages of the day; numbers arrive formatted, `left` is null when nothing is left. */
interface DayTexts {
  morning(name: string | null, target: string, breakfast: string | null): string;
  /** The greeting of a fasting day, before imsak; `sahur` is the menu's sahur dish. */
  fastMorning(name: string | null, target: string, sahur: string | null): string;
  /** `minutes` until the meal; 0 or less: it is time. */
  preMeal(slot: MessageSlot, minutes: number, left: string | null, budget: string): string;
  missed(slot: MessageSlot): string;
  evening(meals: number, eaten: string, target: string): string;
  noMeals: string;
  /** FR-175: added to the evening summary; checks in, never praises. */
  underEating: string;
  /** f111: added after more than two hours of exercise in the day; checks in, never praises. */
  longExercise: string;
  nudge(name: string | null): string;
}

const TR_SNACK = { title: "Ara öğün", to: "Ara öğüne", for: "ara öğün" };
const TR_SLOTS: Record<MessageSlot, { title: string; to: string; for: string }> = {
  breakfast: { title: "Kahvaltı", to: "Kahvaltıya", for: "kahvaltı" },
  lunch: { title: "Öğle yemeği", to: "Öğle yemeğine", for: "öğle yemeği" },
  snack: TR_SNACK,
  dinner: { title: "Akşam yemeği", to: "Akşam yemeğine", for: "akşam" }, // board 25
  sahur: { title: "Sahur", to: "Sahura", for: "sahur" },
  iftar: { title: "İftar", to: "İftara", for: "iftar" },
  evening_snack: TR_SNACK,
};
const EN_SNACK = { noun: "snack", is: "Your snack is", for: "your snack" };
const EN_SLOTS: Record<MessageSlot, { noun: string; is: string; for: string }> = {
  breakfast: { noun: "breakfast", is: "Breakfast is", for: "breakfast" },
  lunch: { noun: "lunch", is: "Lunch is", for: "lunch" },
  snack: EN_SNACK,
  dinner: { noun: "dinner", is: "Dinner is", for: "dinner" },
  sahur: { noun: "suhoor", is: "Suhoor is", for: "suhoor" },
  iftar: { noun: "iftar", is: "Iftar is", for: "iftar" },
  evening_snack: EN_SNACK,
};
const DE_SNACK = { for: "für die Zwischenmahlzeit", none: "keine Zwischenmahlzeit" };
const DE_SLOTS: Record<MessageSlot, { for: string; none: string }> = {
  breakfast: { for: "fürs Frühstück", none: "kein Frühstück" },
  lunch: { for: "fürs Mittagessen", none: "kein Mittagessen" },
  snack: DE_SNACK,
  dinner: { for: "fürs Abendessen", none: "kein Abendessen" },
  sahur: { for: "fürs Sahur", none: "kein Sahur" },
  iftar: { for: "fürs Iftar", none: "kein Iftar" },
  evening_snack: DE_SNACK,
};

const DAY: Record<Language, DayTexts> = {
  tr: {
    morning: (name, target, breakfast) =>
      `Günaydın${name ? ` ${name}` : ""}. Bugünkü hedefin ${target} kcal.` +
      (breakfast
        ? ` Kahvaltıda ${breakfast.charAt(0).toLocaleLowerCase("tr")}${breakfast.slice(1)} var.`
        : ""),
    fastMorning: (name, target, sahur) =>
      `Hayırlı sahurlar${name ? ` ${name}` : ""}. Bugünkü hedefin ${target} kcal.` +
      (sahur ? ` Sahurda ${sahur.charAt(0).toLocaleLowerCase("tr")}${sahur.slice(1)} var.` : ""),
    preMeal: (slot, minutes, left, budget) => {
      const s = TR_SLOTS[slot];
      return (minutes > 0 ? `${s.to} ${minutes} dakika var. ` : `${s.title} vakti. `) +
        (left === null
          ? `Bugünün kalorisi doldu, ${s.for} için yine de ${budget} kcal ayırdım.`
          : `Bugün ${left} kcal hakkın kaldı, ${s.for} için ${budget} kcal ayırdım.`);
    },
    missed: (slot) =>
      `${TR_SLOTS[slot].title} kaydı görünmüyor. Yedin mi? Yediysen birlikte ekleyelim.`,
    evening: (meals, eaten, target) =>
      `Bugün ${meals} öğün kaydettin: toplam ${eaten} kcal, hedefin ${target} kcal.`,
    noMeals: "Bugün kayıtlı öğün görünmüyor. Yediklerini eklemek istersen buradayım.",
    underEating: "Son iki gündür hedefinin epey altında kalıyorsun. Bu kadar az yemek seni " +
      "yorabilir; yarın öğünlerini hedefine yaklaştırmayı dene. Zorlandığın bir şey varsa yaz, " +
      "birlikte bakalım.",
    longExercise: "Bugün 2 saatten uzun egzersiz kaydettin. Kendini nasıl hissediyorsun? " +
      "Dinlenmek ve öğünlerini tam yemek de planın parçası.",
    nudge: (name) =>
      `${name ? `${name}, iki` : "İki"} gündür öğün kaydı görmedim. Nasıl gidiyor? Bugün tek bir ` +
      "öğünü kaydetmen yeter, buradayım.",
  },
  en: {
    morning: (name, target, breakfast) =>
      `Good morning${name ? `, ${name}` : ""}. Your target today is ${target} kcal.` +
      (breakfast ? ` Breakfast on your menu: ${breakfast}.` : ""),
    fastMorning: (name, target, sahur) =>
      `Have a blessed suhoor${name ? `, ${name}` : ""}. Your target today is ${target} kcal.` +
      (sahur ? ` Suhoor on your menu: ${sahur}.` : ""),
    preMeal: (slot, minutes, left, budget) => {
      const s = EN_SLOTS[slot];
      return (minutes > 0
        ? `${s.is} in ${minutes} ${minutes === 1 ? "minute" : "minutes"}. `
        : `It's time for ${s.for}. `) +
        (left === null
          ? `Today's calories are used up; I still set aside ${budget} kcal for ${s.for}.`
          : `You have ${left} kcal left today; I set aside ${budget} kcal for ${s.for}.`);
    },
    missed: (slot) =>
      `I don't see your ${EN_SLOTS[slot].noun} yet. Did you eat? If you did, let's add it.`,
    evening: (meals, eaten, target) =>
      `You logged ${meals} ${meals === 1 ? "meal" : "meals"} today: ${eaten} kcal in total, ` +
      `your target is ${target} kcal.`,
    noMeals: "I don't see any meals today. If you want to add what you ate, I'm here.",
    underEating: "For the last two days you have been well below your target. Eating this " +
      "little can wear you out; tomorrow, try to bring your meals closer to your target. If " +
      "something makes it hard, write to me and we'll look at it together.",
    longExercise: "You logged more than 2 hours of exercise today. How are you feeling? Rest " +
      "and full meals are part of the plan too.",
    nudge: (name) =>
      `${
        name ? `${name}, I` : "I"
      } haven't seen a meal in two days. How is it going? Logging one ` +
      "meal today is enough; I'm here.",
  },
  de: {
    morning: (name, target, breakfast) =>
      `Guten Morgen${name ? `, ${name}` : ""}. Dein Ziel heute: ${target} kcal.` +
      (breakfast ? ` Zum Frühstück gibt es ${breakfast}.` : ""),
    fastMorning: (name, target, sahur) =>
      `Gesegnetes Sahur${name ? `, ${name}` : ""}. Dein Ziel heute: ${target} kcal.` +
      (sahur ? ` Zum Sahur gibt es ${sahur}.` : ""),
    preMeal: (slot, minutes, left, budget) => {
      const s = DE_SLOTS[slot];
      return (minutes > 0
        ? `In ${minutes} ${minutes === 1 ? "Minute" : "Minuten"} ist Zeit ${s.for}. `
        : `Jetzt ist Zeit ${s.for}. `) +
        (left === null
          ? `Die Kalorien für heute sind aufgebraucht, ${s.for} habe ich trotzdem ${budget} kcal ` +
            "eingeplant."
          : `Heute hast du noch ${left} kcal, ${s.for} habe ich ${budget} kcal eingeplant.`);
    },
    missed: (slot) =>
      `Ich sehe noch ${DE_SLOTS[slot].none}. Hast du schon gegessen? Wenn ja, tragen wir die ` +
      "Mahlzeit zusammen ein.",
    evening: (meals, eaten, target) =>
      `Heute hast du ${meals} ${meals === 1 ? "Mahlzeit" : "Mahlzeiten"} eingetragen: insgesamt ` +
      `${eaten} kcal, dein Ziel sind ${target} kcal.`,
    noMeals: "Heute sehe ich keine Mahlzeiten. Wenn du nachtragen möchtest, was du gegessen " +
      "hast, bin ich da.",
    underEating: "Seit zwei Tagen liegst du deutlich unter deinem Ziel. So wenig zu essen kann " +
      "dich auslaugen; versuch morgen, mit deinen Mahlzeiten näher an dein Ziel zu kommen. Wenn " +
      "dir etwas schwerfällt, schreib mir, dann schauen wir gemeinsam.",
    longExercise: "Heute hast du mehr als 2 Stunden Sport eingetragen. Wie fühlst du dich? " +
      "Ausruhen und volle Mahlzeiten gehören auch zum Plan.",
    nudge: (name) =>
      `${name ? `${name}, seit` : "Seit"} zwei Tagen sehe ich keine Mahlzeit. Wie geht es dir? ` +
      "Eine Mahlzeit heute einzutragen reicht, ich bin da.",
  },
};

/** Morning greeting (board 25): the day's target and, once story 4 makes menus, the breakfast
 * of the menu. `name` is display_name; templates never reach the model, so it may appear. On a
 * fasting day (D80) the greeting of the sahur, with the menu's sahur dish as `breakfast`. */
export function morningMessage(
  lang: Language,
  n: { name: string | null; targetKcal: number; breakfast: string | null; fasting?: boolean },
): string {
  const greet = n.fasting ? DAY[lang].fastMorning : DAY[lang].morning;
  return greet(n.name, format(n.targetKcal, lang), n.breakfast);
}

/** Pre-meal message (board 25): minutes to the meal, what is left of the day, the meal's budget. */
export function preMealMessage(
  lang: Language,
  n: { slot: MessageSlot; minutes: number; leftKcal: number; budgetKcal: number },
): string {
  const left = n.leftKcal > 0 ? format(n.leftKcal, lang) : null;
  return DAY[lang].preMeal(n.slot, n.minutes, left, format(n.budgetKcal, lang));
}

/** Missed-meal question: the meal's time passed 30 minutes ago and nothing was logged. */
export function missedMealMessage(lang: Language, slot: MessageSlot): string {
  return DAY[lang].missed(slot);
}

/** Evening summary: the meals and calories of the day against its target; with `underEating`
 * (rules.ts underEating) a gentle check-in about eating too little (FR-175), with `longExercise`
 * one after more than two hours of exercise (f111). */
export function eveningMessage(
  lang: Language,
  n: {
    meals: number;
    eatenKcal: number;
    targetKcal: number;
    underEating: boolean;
    longExercise?: boolean;
  },
): string {
  const t = DAY[lang];
  const day = n.meals > 0
    ? t.evening(n.meals, format(n.eatenKcal, lang), format(n.targetKcal, lang))
    : t.noMeals;
  return [day, n.underEating && t.underEating, n.longExercise && t.longExercise]
    .filter(Boolean).join(" ");
}

/** The nudge after two days without a logged meal (FR-047), sent by push-jobs. */
export function nudgeMessage(lang: Language, name: string | null): string {
  return DAY[lang].nudge(name);
}

const MONTHS: Record<Language, readonly string[]> = {
  tr: [
    "Ocak",
    "Şubat",
    "Mart",
    "Nisan",
    "Mayıs",
    "Haziran",
    "Temmuz",
    "Ağustos",
    "Eylül",
    "Ekim",
    "Kasım",
    "Aralık",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
  de: [
    "Januar",
    "Februar",
    "März",
    "April",
    "Mai",
    "Juni",
    "Juli",
    "August",
    "September",
    "Oktober",
    "November",
    "Dezember",
  ],
};

/** "20 Aralık 2026", "20 December 2026", "20. Dezember 2026" for "2026-12-20" (D15: no Intl; the
 * app's format.ts formatLongDate gives the same). */
export function longDate(iso: string, lang: Language): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day}${lang === "de" ? "." : ""} ${MONTHS[lang][month! - 1]} ${year}`;
}

/** "849,99 TL" in Turkish and German, "849.99 TL" in English; another currency by its code. */
export function money(amount: number, currency: string, lang: Language): string {
  const [whole = "", cents] = amount.toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, TEXTS[lang].thousands);
  return `${grouped}${lang === "en" ? "." : ","}${cents} ${currency === "TRY" ? "TL" : currency}`;
}

/** The reminder before the first charge (FR-083, board 20's promise; the sentence of board 62),
 * sent by push-jobs: the date the trial ends and the amount charged that day. */
export function trialEndingMessage(
  lang: Language,
  n: { endsOn: string; amount: number; currency: string },
): string {
  const date = longDate(n.endsOn, lang);
  const amount = money(n.amount, n.currency, lang);
  return {
    tr: `Denemen ${date} tarihinde biter ve o gün ${amount} çekilir. Öncesinde iptal edersen ` +
      "ücret alınmaz.",
    en: `Your trial ends on ${date} and ${amount} is charged that day. If you cancel before ` +
      "then, you are not charged.",
    de: `Deine Testphase endet am ${date}, und an diesem Tag werden ${amount} abgebucht. Wenn ` +
      "du vorher kündigst, wird nichts berechnet.",
  }[lang];
}

/** The reminder before a yearly renewal (D160 (1), legal/tr/subscription-terms.md 4), sent by
 * push-jobs 30 and 7 days before: the date, the amount, confirm or cancel, and the refund of a
 * renewal not confirmed. */
export function renewalMessage(
  lang: Language,
  n: { renewsOn: string; amount: number; currency: string; refundDays: number },
): string {
  const date = longDate(n.renewsOn, lang);
  const amount = money(n.amount, n.currency, lang);
  const days = n.refundDays;
  return {
    tr: `Yıllık aboneliğin ${date} tarihinde ${amount} ile yenilenir. Devam etmek istiyorsan ` +
      "uygulamada onayla, istemiyorsan öncesinde mağazadan iptal et. Onaylamadığın bir " +
      `yenilemenin ücretini, ödemeden sonraki ${days} gün içinde istersen tamamen iade ederiz.`,
    en: `Your yearly subscription renews on ${date} for ${amount}. To continue, confirm it in ` +
      `the app; if not, cancel it in the store before then. If you ask within ${days} days of ` +
      "the payment, we refund a renewal you did not confirm in full.",
    de: `Dein Jahresabo verlängert sich am ${date} für ${amount}. Wenn du weitermachen ` +
      "möchtest, bestätige es in der App; wenn nicht, kündige vorher im Store. Eine " +
      "Verlängerung, die du nicht bestätigt hast, erstatten wir vollständig, wenn du innerhalb " +
      `von ${days} Tagen nach der Zahlung fragst.`,
  }[lang];
}

/** The preference note a menu dislike writes (FR-178, board 33): the user reads it among the
 * notes and can delete it. `dish` is the dish's name in the user's language. */
export function dislikeNote(lang: Language, dish: string): string {
  const text = {
    // The dish is the subject, so it needs no case ending in Turkish.
    tr: `${dish} menüne bir daha gelmeyecek; sevmediğini söyledin.`,
    en: `${dish} won't be on your menu again; you said you don't like it.`,
    de: `${dish} kommt nicht mehr in dein Menü; du hast gesagt, dass du es nicht magst.`,
  }[lang];
  return text.length <= 160 ? text : `${text.slice(0, 159)}…`;
}

/** The grading words agent.md forbids, in the three languages. */
export const GRADING =
  /kötü|kaçamak|ceza|hak ettin|\bbad\b|\bcheat|\bpunish|\bdeserv|\bguilt|schlecht|sünde|\bstraf|verdien/i;

/** The sentences of a text, lower case with single spaces, for comparing. */
function sentencesOf(text: string): string[] {
  return text.toLowerCase().split(/[.!?]+/).map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/**
 * Whether the model's explanation may be shown (agent.md, Hard limits, enforced in code): not
 * empty, no number at all (every number on the screen comes from the rules, so a number in the
 * text could only contradict them), no grading word, and no sentence of a recent explanation of
 * the same meal (FR-174). Otherwise the template is used.
 */
export function usableExplanation(text: string, recent: readonly string[]): boolean {
  const said = new Set(recent.flatMap(sentencesOf));
  return text.trim() !== "" && !/\d/.test(text) && !GRADING.test(text) &&
    !sentencesOf(text).some((s) => said.has(s));
}
