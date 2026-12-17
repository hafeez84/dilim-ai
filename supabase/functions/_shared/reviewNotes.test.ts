// reviewNotes.ts: every note of the weekly review checked against the statistics sheet.
//
//   deno test -A _shared/reviewNotes.test.ts

import { assertEquals } from "@std/assert";
import { type ActiveNote, MAX_NOTES, planNotes, sheetForModel, storedKey } from "./reviewNotes.ts";
import type { WeekReview } from "./schemas.ts";
import type { StatsSheet as Sheet } from "./stats.ts";

type Note = WeekReview["notes"][number];

/** The reference user's twelve days (D39): four dinners over budget. */
const SHEET: Sheet = {
  dinner_over_budget: { count: 4, period_days: 12 },
  weekend_logging_drop: { count: 3, period_days: 12 },
  late_evening_snacks: { count: 2, period_days: 12 },
};

const DINNER: Note = {
  key: "dinner_over_budget",
  kind: "pattern",
  text: "Akşam yemeklerinde porsiyonu aşmaya yatkınsın.",
  effect: null,
};
const DINNER_ACTION: Note = {
  key: "dinner_over_budget",
  kind: "action",
  text: "Akşam yemeğinden 15 dakika önce hatırlatıyorum.",
  effect: null,
};
const WEEKEND: Note = {
  key: "weekend_logging_drop",
  kind: "pattern",
  text: "Hafta sonları öğün kaydın azalıyor.",
  effect: null,
};

const active = (id: string, key: string, created_at = "2026-12-21T09:00:00+00:00"): ActiveNote => ({
  id,
  kind: key.startsWith("action_") ? "action" : "pattern",
  key,
  created_at,
});

const none = new Set<string>();

Deno.test("a note whose key is not in the sheet, or below a count of 3, is dropped", () => {
  const plan = planNotes(SHEET, none, [], [
    { ...DINNER, key: "sweets_frequent" }, // not in the sheet
    { ...DINNER, key: "late_evening_snacks" }, // count 2
    DINNER,
  ]);
  assertEquals(plan.insert.map((n) => n.key), ["dinner_over_budget"]);
});

Deno.test("evidence is copied from the sheet, nothing else of the line", () => {
  const sheet = { dinner_over_budget: { count: 4, period_days: 12, extra: 1 } } as Sheet;
  const plan = planNotes(sheet, none, [], [DINNER, DINNER_ACTION]);
  assertEquals(plan.insert, [
    { ...DINNER, evidence: { count: 4, period_days: 12 } },
    { ...DINNER_ACTION, key: "action_dinner_over_budget", evidence: { count: 4, period_days: 12 } },
  ]);
});

Deno.test("a deleted pattern key returns neither its note nor its action; a deleted action only that", () => {
  assertEquals(planNotes(SHEET, new Set(["dinner_over_budget"]), [], [DINNER, DINNER_ACTION]), {
    insert: [],
    update: [],
    retire: [],
  });
  const plan = planNotes(SHEET, new Set(["action_dinner_over_budget"]), [], [
    DINNER,
    DINNER_ACTION,
  ]);
  assertEquals(plan.insert.map((n) => n.key), ["dinner_over_budget"]);
  // The model does not see the deleted pattern at all.
  assertEquals(Object.keys(sheetForModel(SHEET, new Set(["dinner_over_budget"]))), [
    "weekend_logging_drop",
    "late_evening_snacks",
  ]);
});

Deno.test("an existing note with the same key is updated, not duplicated", () => {
  const plan = planNotes(SHEET, none, [active("a", "dinner_over_budget")], [
    { ...DINNER, text: "Akşamları porsiyonlar büyüyor." },
  ]);
  assertEquals(plan.insert, []);
  assertEquals(plan.update, [{
    id: "a",
    fields: {
      text: "Akşamları porsiyonlar büyüyor.",
      evidence: { count: 4, period_days: 12 },
      effect: null,
    },
  }]);
});

Deno.test("a note the model did not repeat keeps its place with the new evidence", () => {
  const plan = planNotes(SHEET, none, [active("w", "weekend_logging_drop")], [DINNER]);
  assertEquals(plan.update, [{ id: "w", fields: { evidence: { count: 3, period_days: 12 } } }]);
  assertEquals(plan.retire, []);
});

Deno.test("a pattern that left the sheet retires its notes; preferences are never touched", () => {
  const preference: ActiveNote = { ...active("p", "pref_chicken"), kind: "preference" };
  const plan = planNotes({ weekend_logging_drop: SHEET.weekend_logging_drop! }, none, [
    active("d", "dinner_over_budget"),
    active("da", "action_dinner_over_budget"),
    active("l", "late_evening_snacks"),
    preference,
  ], [WEEKEND]);
  assertEquals(plan.retire.sort(), ["d", "da", "l"]);
  assertEquals(plan.insert.map((n) => n.key), ["weekend_logging_drop"]);
  assertEquals(plan.update, []);
});

Deno.test("a key held by a preference note is not taken over", () => {
  const preference: ActiveNote = { ...active("p", "dinner_over_budget"), kind: "preference" };
  assertEquals(planNotes(SHEET, none, [preference], [DINNER]).insert, []);
});

Deno.test("texts: a pattern holds no number, an action may; grading words and repeats are dropped", () => {
  const plan = planNotes(SHEET, none, [], [
    { ...DINNER, text: "Son 12 günde 4 kez akşam porsiyonu aştın." },
    DINNER_ACTION,
    { ...WEEKEND, text: "Hafta sonları kötü gidiyor." },
    { ...WEEKEND, text: "   " },
    WEEKEND,
    { ...WEEKEND, text: "İkinci kez aynı anahtar." },
  ]);
  assertEquals(plan.insert.map((n) => [n.key, n.text]), [
    ["action_dinner_over_budget", DINNER_ACTION.text],
    ["weekend_logging_drop", WEEKEND.text],
  ]);
});

Deno.test(`at most ${MAX_NOTES} active notes: the oldest are retired`, () => {
  const keys = Array.from({ length: 10 }, (_, i) => `prefers_food_${String.fromCharCode(97 + i)}`);
  const sheet: Sheet = Object.fromEntries(keys.map((k) => [k, { count: 5, period_days: 28 }]));
  // Seven old notes, the first the oldest; the model writes three new ones.
  const old = keys.slice(0, 7).map((k, i) =>
    active(`o${i}`, k, `2026-12-0${i + 1}T09:00:00+00:00`)
  );
  const plan = planNotes(
    sheet,
    none,
    old,
    keys.slice(7).map((key) => ({ ...WEEKEND, key })),
  );
  assertEquals(plan.insert.length, 3);
  assertEquals(plan.update.map((u) => u.id), ["o6", "o5", "o4", "o3", "o2"]);
  assertEquals(plan.retire, ["o1", "o0"]);

  // The model alone cannot write more than the limit.
  const many = planNotes(sheet, none, [], keys.map((key) => ({ ...WEEKEND, key })));
  assertEquals(many.insert.length, MAX_NOTES);
});

Deno.test("storedKey: an action carries its pattern key behind action_", () => {
  assertEquals(storedKey(DINNER), "dinner_over_budget");
  assertEquals(storedKey(DINNER_ACTION), "action_dinner_over_budget");
});

Deno.test("an everyday food group is no note: prefers_grain is left out, avoids_ and fruit stay", () => {
  // The reference user's sheet on the story day (stats.ts with the fixture's history).
  const sheet: Sheet = {
    ...SHEET,
    prefers_protein: { count: 11, period_days: 12 },
    prefers_grain: { count: 11, period_days: 12 },
    prefers_fruit: { count: 9, period_days: 12 },
    avoids_sweet: { count: 11, period_days: 12 },
  };
  assertEquals(Object.keys(sheetForModel(sheet, none)), [
    "dinner_over_budget",
    "weekend_logging_drop",
    "late_evening_snacks",
    "prefers_fruit",
    "avoids_sweet",
  ]);
  const note = (key: string): Note => ({ ...WEEKEND, key, text: "Bir alışkanlık." });
  const plan = planNotes(sheet, none, [active("g", "prefers_grain")], [
    note("prefers_grain"),
    { ...note("prefers_protein"), kind: "action" },
    note("prefers_fruit"),
    note("avoids_sweet"),
  ]);
  assertEquals(plan.insert.map((n) => n.key), ["prefers_fruit", "avoids_sweet"]);
  assertEquals(plan.retire, ["g"]);
});
