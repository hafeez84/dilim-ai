// templates.ts: the advice texts that need no model call, in Turkish, English and German.
//
//   deno test -A _shared/templates.test.ts

import { assert, assertEquals } from "@std/assert";
import { fitPlate } from "./rules.ts";
import type { DaySlot } from "./schemas.ts";
import { adviceText, headline, LANGUAGES, slotTitle, usableExplanation } from "./templates.ts";

/** The reference plate (rules.md, fitPlate) and the fractions fitPlate gives it at 650 kcal. */
const PLATE = [
  { name: "Adana kebap", kcal: 380, category: "protein" },
  { name: "Bulgur pilavı", kcal: 190, category: "grain" },
  { name: "Lavaş", kcal: 170, category: "bread" },
  { name: "Ayran", kcal: 75, category: "dairy" },
  { name: "Közlenmiş domates, biber", kcal: 35, category: "vegetable" },
] as const;
const fit = fitPlate(PLATE, 650);
const items = PLATE.map((p, i) => ({ name: p.name, fraction: fit.fractions[i]! }));

const sentences = (text: string) => text.split(/[.!?](\s|$)/).filter((s) => s.trim()).length;

Deno.test("the reference fallback: what to leave and halve, and the numbers, in two sentences", () => {
  assertEquals(fit.fractions, [1, 0.5, 0, 1, 1]);
  const numbers = { budget: 650, plate: 850, advised: fit.advisedKcal };
  assertEquals(
    adviceText("tr", items, numbers),
    "Bırak: Lavaş; yarısını ye: Bulgur pilavı. Böylece 585 kcal yersin ve bu öğün için " +
      "ayırdığım 650 kcal içinde kalırsın.",
  );
  assertEquals(
    adviceText("en", items, numbers),
    "Leave: Lavaş; eat half: Bulgur pilavı. That makes 585 kcal, within the 650 kcal I set " +
      "aside for this meal.",
  );
  assertEquals(
    adviceText("de", items, numbers),
    "Lass liegen: Lavaş; iss die Hälfte: Bulgur pilavı. So isst du 585 kcal und bleibst in den " +
      "650 kcal, die ich für diese Mahlzeit eingeplant habe.",
  );
});

Deno.test("a plate that fits: eat it all", () => {
  const all = items.map((i) => ({ ...i, fraction: 1 }));
  const numbers = { budget: 900, plate: 850, advised: 850 };
  assertEquals(
    adviceText("tr", all, numbers),
    "Tabağın tamamı 850 kcal ve bu öğün için ayırdığım 900 kcal içinde kalıyor. Afiyet olsun.",
  );
  assertEquals(headline("eat_all", "tr"), "Hepsini yiyebilirsin");
  assertEquals(headline("eat_part", "tr"), "Hepsini bitirme"); // board 24
});

Deno.test("over the budget at the lowest steps: says so, never advises eating nothing", () => {
  const lowest = fitPlate([{ kcal: 900, category: "protein" }], 300);
  assertEquals([lowest.fractions, lowest.overBudgetMinimum], [[0.5], true]);
  const numbers = { budget: 300, plate: 900, advised: lowest.advisedKcal };
  const text = adviceText("tr", [{ name: "Kuzu tandır", fraction: 0.5 }], numbers);
  assertEquals(
    text,
    "Yarısını ye: Kuzu tandır. Daha azını önermem; bu öğün 450 kcal olur, ayırdığım 300 " +
      "kcal'in 150 kcal üstünde.",
  );
  assert(!/\b0 kcal/.test(text));
});

Deno.test("numbers use the language's thousands separator", () => {
  const all = [{ name: "Kuzu tandır", fraction: 1 }];
  const numbers = { budget: 1050, plate: 1020, advised: 1020 };
  assert(adviceText("tr", all, numbers).includes("1.020 kcal"));
  assert(adviceText("de", all, numbers).includes("1.050 kcal"));
  assert(adviceText("en", all, numbers).includes("1,020 kcal"));
});

Deno.test("every text exists in every language, fits advice_text and has at most two sentences", () => {
  const slots: DaySlot[] = ["breakfast", "lunch", "snack", "dinner", "evening_snack"];
  const cases = [
    { items, numbers: { budget: 650, plate: 850, advised: 585 } },
    {
      items: items.map((i) => ({ ...i, fraction: 1 })),
      numbers: { budget: 900, plate: 850, advised: 850 },
    },
    { items, numbers: { budget: 300, plate: 850, advised: 585 } },
  ];
  for (const lang of LANGUAGES) {
    for (const slot of slots) assert(slotTitle(slot, lang).length > 0, `${lang} ${slot}`);
    for (const verdict of ["eat_all", "eat_part"] as const) assert(headline(verdict, lang));
    for (const c of cases) {
      const text = adviceText(lang, c.items, c.numbers);
      assert(text.length <= 300, text);
      assert(sentences(text) <= 2, text);
      assert(!text.includes("undefined") && !text.includes("NaN"), text);
    }
  }
  assertEquals(slotTitle("dinner", "tr"), "Akşam yemeği"); // board 24
});

Deno.test("a model explanation is used only without numbers, grading words or repetition", () => {
  const good = "Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın.";
  assert(usableExplanation(good, []));
  assert(!usableExplanation(good, [good]), "repeats a recent explanation");
  assert(!usableExplanation("Bu öğünde 700 kcal yiyebilirsin.", []), "states a number");
  assert(!usableExplanation("Dün kötü gitti, bugün toparla.", []), "grades the day");
  assert(!usableExplanation("Bu bir kaçamak olmasın.", []));
  assert(!usableExplanation("Bunu hak ettin.", []));
  assert(!usableExplanation("Don't cheat today.", []));
  assert(!usableExplanation("Das wäre eine Sünde.", []));
  assert(!usableExplanation("", []));
  assert(usableExplanation("Leave the bread; the kebab keeps your protein up.", []));
  assert(usableExplanation("Bademli tatlının yarısını ye.", []), "not 'bad' inside 'badem'");
});
