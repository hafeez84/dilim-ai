// templates.ts: the advice texts that need no model call, in Turkish, English and German.
//
//   deno test -A _shared/templates.test.ts

import { assert, assertEquals } from "@std/assert";
import { fitPlate } from "./rules.ts";
import type { DaySlot } from "./schemas.ts";
import {
  adviceText,
  eveningMessage,
  headline,
  LANGUAGES,
  longDate,
  missedMealMessage,
  money,
  morningMessage,
  nudgeMessage,
  preMealMessage,
  renewalMessage,
  slotTitle,
  trialEndingMessage,
  usableExplanation,
} from "./templates.ts";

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

Deno.test("slotTitle: the fasting day's meals (board 61: İftar, Ara öğün, Sahur)", () => {
  assertEquals(
    (["sahur", "iftar", "evening_snack"] as const).map((slot) => slotTitle(slot, "tr", true)),
    ["Sahur", "İftar", "Ara öğün"],
  );
  assertEquals(slotTitle("evening_snack", "tr"), "Gece ara öğünü", "the normal day keeps its own");
  assertEquals([slotTitle("sahur", "en", true), slotTitle("iftar", "de", true)], [
    "Suhoor",
    "Iftar",
  ]);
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

// The dietitian's own messages of the day (agent.md, Templated messages; FR-043, FR-047, FR-175)

/** Words that would praise eating little or grade a day, in the three languages (FR-174, FR-175). */
const PRAISE =
  /aferin|harika|tebrik|süper|bravo|mükemmel|başardın|great|well done|congrat|good job|proud|awesome|toll|prima|super|glückwunsch|gut gemacht|stolz|klasse/i;
const GRADES =
  /kötü|kaçamak|ceza|hak ettin|\bbad\b|cheat|punish|deserv|schlecht|sünde|straf|verdien/i;

const TIMED = ["breakfast", "lunch", "snack", "dinner"] as const;

Deno.test("morning greeting: board 25, with the day's target; the menu breakfast once there is a menu", () => {
  assertEquals(
    morningMessage("tr", { name: "Deniz", targetKcal: 2050, breakfast: "Menemen" }),
    "Günaydın Deniz. Bugünkü hedefin 2.050 kcal. Kahvaltıda menemen var.",
  );
  assertEquals(
    morningMessage("tr", { name: null, targetKcal: 2050, breakfast: null }),
    "Günaydın. Bugünkü hedefin 2.050 kcal.",
  );
  assertEquals(
    morningMessage("en", { name: "Deniz", targetKcal: 2050, breakfast: "Menemen" }),
    "Good morning, Deniz. Your target today is 2,050 kcal. Breakfast on your menu: Menemen.",
  );
  assertEquals(
    morningMessage("de", { name: null, targetKcal: 2050, breakfast: null }),
    "Guten Morgen. Dein Ziel heute: 2.050 kcal.",
  );
});

Deno.test("pre-meal message: board 25 and agent.md, the numbers passed in", () => {
  const story = { slot: "dinner", minutes: 15, leftKcal: 770, budgetKcal: 650 } as const;
  assertEquals(
    preMealMessage("tr", story),
    "Akşam yemeğine 15 dakika var. Bugün 770 kcal hakkın kaldı, akşam için 650 kcal ayırdım.",
  );
  assertEquals(
    preMealMessage("tr", { ...story, minutes: 0 }),
    "Akşam yemeği vakti. Bugün 770 kcal hakkın kaldı, akşam için 650 kcal ayırdım.",
  );
  assertEquals(
    preMealMessage("tr", { slot: "breakfast", minutes: 10, leftKcal: 2050, budgetKcal: 480 }),
    "Kahvaltıya 10 dakika var. Bugün 2.050 kcal hakkın kaldı, kahvaltı için 480 kcal ayırdım.",
  );
  assertEquals(
    preMealMessage("tr", { ...story, leftKcal: -40, budgetKcal: 300 }),
    "Akşam yemeğine 15 dakika var. Bugünün kalorisi doldu, akşam için yine de 300 kcal ayırdım.",
    "never a negative number",
  );
  assertEquals(
    preMealMessage("en", story),
    "Dinner is in 15 minutes. You have 770 kcal left today; I set aside 650 kcal for dinner.",
  );
  assertEquals(
    preMealMessage("de", { ...story, minutes: 1 }),
    "In 1 Minute ist Zeit fürs Abendessen. Heute hast du noch 770 kcal, fürs Abendessen habe " +
      "ich 650 kcal eingeplant.",
  );
});

Deno.test("the dietitian's messages on a fasting day (D80): sahur, iftar, the evening snack", () => {
  assertEquals(
    morningMessage("tr", { name: "Deniz", targetKcal: 2050, breakfast: "Menemen", fasting: true }),
    "Hayırlı sahurlar Deniz. Bugünkü hedefin 2.050 kcal. Sahurda menemen var.",
  );
  assertEquals(
    morningMessage("en", { name: null, targetKcal: 2050, breakfast: null, fasting: true }),
    "Have a blessed suhoor. Your target today is 2,050 kcal.",
  );
  assertEquals(
    morningMessage("de", { name: "Deniz", targetKcal: 2050, breakfast: "Menemen", fasting: true }),
    "Gesegnetes Sahur, Deniz. Dein Ziel heute: 2.050 kcal. Zum Sahur gibt es Menemen.",
  );
  assertEquals(
    preMealMessage("tr", { slot: "sahur", minutes: 10, leftKcal: 2050, budgetKcal: 800 }),
    "Sahura 10 dakika var. Bugün 2.050 kcal hakkın kaldı, sahur için 800 kcal ayırdım.",
  );
  assertEquals(
    preMealMessage("tr", { slot: "iftar", minutes: 0, leftKcal: 1250, budgetKcal: 900 }),
    "İftar vakti. Bugün 1.250 kcal hakkın kaldı, iftar için 900 kcal ayırdım.",
  );
  assertEquals(
    preMealMessage("tr", { slot: "evening_snack", minutes: 15, leftKcal: 350, budgetKcal: 350 }),
    "Ara öğüne 15 dakika var. Bugün 350 kcal hakkın kaldı, ara öğün için 350 kcal ayırdım.",
  );
  assertEquals(
    preMealMessage("en", { slot: "iftar", minutes: 15, leftKcal: 1250, budgetKcal: 900 }),
    "Iftar is in 15 minutes. You have 1,250 kcal left today; I set aside 900 kcal for iftar.",
  );
  assertEquals(
    missedMealMessage("tr", "sahur"),
    "Sahur kaydı görünmüyor. Yedin mi? Yediysen birlikte ekleyelim.",
  );
  assertEquals(
    missedMealMessage("de", "iftar"),
    "Ich sehe noch kein Iftar. Hast du schon gegessen? Wenn ja, tragen wir die Mahlzeit " +
      "zusammen ein.",
  );
  assertEquals(
    missedMealMessage("en", "evening_snack"),
    "I don't see your snack yet. Did you eat? If you did, let's add it.",
  );
});

Deno.test("missed-meal question asks whether the user ate", () => {
  assertEquals(
    missedMealMessage("tr", "dinner"),
    "Akşam yemeği kaydı görünmüyor. Yedin mi? Yediysen birlikte ekleyelim.",
  );
  assertEquals(
    missedMealMessage("en", "lunch"),
    "I don't see your lunch yet. Did you eat? If you did, let's add it.",
  );
  assertEquals(
    missedMealMessage("de", "snack"),
    "Ich sehe noch keine Zwischenmahlzeit. Hast du schon gegessen? Wenn ja, tragen wir die " +
      "Mahlzeit zusammen ein.",
  );
});

Deno.test("evening summary: the day's numbers, no grade", () => {
  const day = { meals: 4, eatenKcal: 1930, targetKcal: 2050, underEating: false };
  assertEquals(
    eveningMessage("tr", day),
    "Bugün 4 öğün kaydettin: toplam 1.930 kcal, hedefin 2.050 kcal.",
  );
  assertEquals(
    eveningMessage("en", { ...day, meals: 1 }),
    "You logged 1 meal today: 1,930 kcal in total, your target is 2,050 kcal.",
  );
  assertEquals(
    eveningMessage("tr", { ...day, meals: 0, eatenKcal: 0 }),
    "Bugün kayıtlı öğün görünmüyor. Yediklerini eklemek istersen buradayım.",
  );
});

Deno.test("evening summary after two days under 70%: checks in gently, never praises (FR-175)", () => {
  for (const lang of LANGUAGES) {
    const day = { meals: 4, eatenKcal: 1100, targetKcal: 2050, underEating: false };
    const plain = eveningMessage(lang, day);
    const checked = eveningMessage(lang, { ...day, underEating: true });
    assert(checked.startsWith(plain), lang);
    assert(checked.length > plain.length + 40, `${lang}: a check-in is added`);
    assert(!PRAISE.test(checked), `${lang}: ${checked}`);
    assert(!GRADES.test(checked), `${lang}: ${checked}`);
  }
  assert(
    eveningMessage("tr", { meals: 3, eatenKcal: 1100, targetKcal: 2050, underEating: true })
      .includes("hedefinin epey altında"),
  );
});

Deno.test("evening summary after more than two hours of exercise: checks in, never praises (f111)", () => {
  for (const lang of LANGUAGES) {
    const day = { meals: 4, eatenKcal: 1900, targetKcal: 2050, underEating: false };
    const plain = eveningMessage(lang, day);
    const checked = eveningMessage(lang, { ...day, longExercise: true });
    assert(checked.startsWith(plain) && checked.length > plain.length + 40, lang);
    assert(!PRAISE.test(checked), `${lang}: ${checked}`);
    const both = eveningMessage(lang, { ...day, underEating: true, longExercise: true });
    assert(both.startsWith(eveningMessage(lang, { ...day, underEating: true })), lang);
  }
  assert(
    eveningMessage("tr", {
      meals: 4,
      eatenKcal: 1900,
      targetKcal: 2050,
      underEating: false,
      longExercise: true,
    })
      .endsWith(
        "Kendini nasıl hissediyorsun? Dinlenmek ve öğünlerini tam yemek de planın parçası.",
      ),
  );
});

Deno.test("the nudge after two silent days (FR-047)", () => {
  assertEquals(
    nudgeMessage("tr", "Deniz"),
    "Deniz, iki gündür öğün kaydı görmedim. Nasıl gidiyor? Bugün tek bir öğünü kaydetmen yeter, " +
      "buradayım.",
  );
  assert(nudgeMessage("tr", null).startsWith("İki gündür"));
  assert(nudgeMessage("de", null).startsWith("Seit zwei Tagen"));
});

Deno.test("every templated message exists in every language without grading or praise", () => {
  for (const lang of LANGUAGES) {
    const texts = [
      morningMessage(lang, { name: "Deniz", targetKcal: 1850, breakfast: "Menemen" }),
      morningMessage(lang, { name: null, targetKcal: 1850, breakfast: null }),
      nudgeMessage(lang, "Deniz"),
      nudgeMessage(lang, null),
      ...[0, 1, 15].flatMap((meals) =>
        [true, false].map((underEating) =>
          eveningMessage(lang, { meals, eatenKcal: meals * 400, targetKcal: 2050, underEating })
        )
      ),
      ...TIMED.flatMap((slot) => [
        missedMealMessage(lang, slot),
        ...[0, 1, 15].flatMap((minutes) =>
          [-30, 0, 1280].map((leftKcal) =>
            preMealMessage(lang, { slot, minutes, leftKcal, budgetKcal: 300 })
          )
        ),
      ]),
    ];
    for (const text of texts) {
      assert(text.length > 10 && text.length <= 2000, text);
      assert(!/undefined|NaN|null|-\d/.test(text), text);
      assert(!GRADES.test(text) && !PRAISE.test(text), text);
    }
  }
});

Deno.test("a model explanation that repeats one sentence of a recent one is not used (FR-174)", () => {
  const recent = ["Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın."];
  assert(!usableExplanation("Ayranı iç. Kebap protein hedefin için kalsın.", recent));
  assert(!usableExplanation("Ayranı iç.  kebap protein hedefin için kalsın!", recent), "case");
  assert(usableExplanation("Ayranı iç, salatayı bitir. Kebabın tamamı senin.", recent));
});

Deno.test("trial-ending reminder (FR-083): the date and the amount in each language", () => {
  assertEquals(longDate("2027-01-03", "tr"), "3 Ocak 2027");
  assertEquals(longDate("2026-12-24", "en"), "24 December 2026");
  assertEquals(longDate("2027-03-01", "de"), "1. März 2027");
  assertEquals(money(849.99, "TRY", "tr"), "849,99 TL");
  assertEquals(money(1849.5, "TRY", "en"), "1,849.50 TL");
  assertEquals(money(1849.5, "EUR", "de"), "1.849,50 EUR");
  const n = { endsOn: "2026-12-24", amount: 849.99, currency: "TRY" };
  assertEquals(
    trialEndingMessage("tr", n),
    "Denemen 24 Aralık 2026 tarihinde biter ve o gün 849,99 TL çekilir. Öncesinde iptal " +
      "edersen ücret alınmaz.", // board 62's sentence with the numbers
  );
  assertEquals(
    trialEndingMessage("en", n),
    "Your trial ends on 24 December 2026 and 849.99 TL is charged that day. If you cancel " +
      "before then, you are not charged.",
  );
  assertEquals(
    trialEndingMessage("de", n),
    "Deine Testphase endet am 24. Dezember 2026, und an diesem Tag werden 849,99 TL abgebucht. " +
      "Wenn du vorher kündigst, wird nichts berechnet.",
  );
});

Deno.test("yearly renewal reminder (D160 (1)): date, amount, confirm or cancel, the refund", () => {
  const n = { renewsOn: "2027-01-12", amount: 849.99, currency: "TRY", refundDays: 30 };
  assertEquals(
    renewalMessage("tr", n),
    "Yıllık aboneliğin 12 Ocak 2027 tarihinde 849,99 TL ile yenilenir. Devam etmek istiyorsan " +
      "uygulamada onayla, istemiyorsan öncesinde mağazadan iptal et. Onaylamadığın bir " +
      "yenilemenin ücretini, ödemeden sonraki 30 gün içinde istersen tamamen iade ederiz.",
  );
  assertEquals(
    renewalMessage("en", n),
    "Your yearly subscription renews on 12 January 2027 for 849.99 TL. To continue, confirm " +
      "it in the app; if not, cancel it in the store before then. If you ask within 30 days " +
      "of the payment, we refund a renewal you did not confirm in full.",
  );
  assertEquals(
    renewalMessage("de", n),
    "Dein Jahresabo verlängert sich am 12. Januar 2027 für 849,99 TL. Wenn du weitermachen " +
      "möchtest, bestätige es in der App; wenn nicht, kündige vorher im Store. Eine " +
      "Verlängerung, die du nicht bestätigt hast, erstatten wir vollständig, wenn du innerhalb " +
      "von 30 Tagen nach der Zahlung fragst.",
  );
});
