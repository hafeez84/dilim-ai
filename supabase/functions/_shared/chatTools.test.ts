// chatTools.ts without the database: the tool definitions, the input checks that run before any
// query, and the number check of the chat's answers. The tools against real rows are tested in
// supabase/tests/functions/chat.test.ts.
//
//   deno test -A _shared/chatTools.test.ts

import { assert, assertEquals, assertRejects } from "@std/assert";
import { chatTools, kcalIn, knownKcal, numbersIn, portionText } from "./chatTools.ts";
import type { UserContext } from "./context.ts";

const STORY_EVENING = "2026-12-28T19:34:00+03:00";
// Only what the tools read before a query; never sent anywhere.
const context = {
  now: { language: "tr" },
  profile: { ramadan: false },
  today: { next_meal: { slot: "dinner" }, meals: [] },
} as unknown as UserContext;
const fasting = {
  ...context,
  profile: { ramadan: true },
  today: { next_meal: { slot: "iftar" }, meals: [] },
} as unknown as UserContext;

const toolsFor = (c = context) =>
  chatTools("00000000-0000-0000-0000-000000000000", STORY_EVENING, c);
const run = (name: string, input: unknown, c = context) =>
  toolsFor(c).tools.find((t) => t.definition.name === name)!.run(input);

Deno.test("the ten tools of agent.md, each a strict schema without user or row ids", () => {
  const { tools } = toolsFor();
  assertEquals(tools.map((t) => t.definition.name), [
    "get_day",
    "get_summary",
    "get_menu",
    "search_foods",
    "meal_budget",
    "remember_preference",
    "suggest_action",
    "plan_options",
    "propose_meal",
    "log_water",
  ]);
  for (const { definition } of tools) {
    const schema = definition.input_schema as unknown as {
      properties: Record<string, { type: string; minLength?: unknown; maximum?: unknown }>;
      required: string[];
      additionalProperties: boolean;
    };
    assertEquals(schema.additionalProperties, false, definition.name);
    assertEquals(schema.required, Object.keys(schema.properties), "every field required");
    for (const [name, property] of Object.entries(schema.properties)) {
      assert(!/id$|user/i.test(name), `${definition.name}.${name}: no ids from the model`);
      // propose_meal's items carry food ids the model got from search_foods (D136)
      assert(["string", "array", "integer"].includes(property.type), `${definition.name}.${name}`);
      // Strict tool schemas take no length or number limits; code checks them.
      assertEquals([property.minLength, property.maximum], [undefined, undefined]);
    }
    assert(definition.description!.length > 20, definition.name);
  }
});

Deno.test("inputs are checked in code before any query", async () => {
  const refused = async (name: string, input: unknown, message: string) => {
    const err = await assertRejects(() => run(name, input));
    assert((err as Error).message.includes(message), `${name}: ${(err as Error).message}`);
  };
  await refused("get_day", { date: "2026-12-29" }, "after today");
  await refused("get_day", { date: "28.12.2026" }, "invalid input");
  await refused(
    "get_day",
    { date: "2026-12-28", user_id: "11111111-1111-1111-1111-111111111111" },
    "invalid input",
  );
  await refused("get_summary", { from: "2026-12-28", to: "2026-12-21" }, "from is after to");
  await refused("get_summary", { from: "2026-11-01", to: "2026-12-28" }, "at most 28 days");
  await refused("meal_budget", { slot: "brunch" }, "invalid input");
  await refused("meal_budget", { slot: "iftar" }, "not a meal of this user's day");
  await refused("search_foods", { query: "%," }, "2 letters");
  await refused("remember_preference", { text: "Günde 1200 kcal yer." }, "no calorie");
  await refused("remember_preference", { text: "x".repeat(161) }, "invalid input");
  await refused("suggest_action", { action: "open_settings" }, "invalid input");
});

Deno.test("get_menu checks its date before any query; suggest_action records the button", async () => {
  // The menu itself is read from rows: supabase/tests/functions/chat.test.ts.
  await assertRejects(() => run("get_menu", { date: "29.12.2026" }), Error, "invalid input");
  await assertRejects(
    () => run("get_menu", { date: "2026-12-29", user_id: "x" }),
    Error,
    "invalid",
  );
  const { tools, action } = toolsFor();
  assertEquals(action(), null);
  const suggest = tools.find((t) => t.definition.name === "suggest_action")!;
  await suggest.run({ action: "open_menu" });
  await suggest.run({ action: "open_scan" });
  assertEquals(action(), "open_scan", "the last one wins");
});

Deno.test("numbers as people write them: thousands separators and decimal commas", () => {
  assertEquals(numbersIn('{"target_kcal":2050,"weight_kg":90.9} 1.280 ve 1,280; 90,9 kg'), [
    2050,
    90.9,
    1280,
    1280,
    90.9,
  ]);
  assertEquals(kcalIn("Akşam için 650 kcal ayırdım. Günde 2.050 kalori, 120 Kalorien, 300kcal."), [
    650,
    2050,
    120,
    300,
  ]);
  assertEquals(kcalIn("Pilavın yarısını ye, 2 dilim ekmek yeter."), []);
});

Deno.test("a sentence may state only calorie numbers that are in the data (FR-048)", () => {
  const known = new Set(numbersIn('{"left_kcal":770,"budget_kcal":650,"target_kcal":2050}'));
  assert(knownKcal("Bugün 770 kcal hakkın kaldı, akşam için 650 kcal ayırdım.", known));
  assert(knownKcal("Hedefin 2.050 kcal.", known));
  assert(knownKcal("Pilavı yarım iste.", known), "no number at all");
  assert(!knownKcal("Bence günde 1.200 kcal sana yeter.", known));
  assert(!knownKcal("Akşam 650 kcal, gece 120 kcal.", known), "one unknown number is enough");
});

Deno.test("meal_budget in Ramadan mode (D78): one definition for everyone, the day checked in code", async () => {
  const budget = toolsFor().tools.find((t) => t.definition.name === "meal_budget")!.definition;
  const slot =
    (budget.input_schema as { properties: { slot: { enum: string[] } } }).properties.slot;
  assertEquals(slot.enum, [
    "breakfast",
    "lunch",
    "snack",
    "dinner",
    "evening_snack",
    "iftar",
    "sahur",
  ]);
  assertEquals(
    toolsFor(fasting).tools.find((t) => t.definition.name === "meal_budget")!.definition,
    budget,
    "the same tools for a fasting user: the cached prefix stays the same",
  );
  const err = await assertRejects(() => run("meal_budget", { slot: "dinner" }, fasting));
  assert((err as Error).message.includes("not a meal of this user's day"), (err as Error).message);
});

Deno.test("portionText: every number of the household portion times the portions (D136)", () => {
  assertEquals(portionText("1 orta boy (180 g)", 1, "tr"), "1 orta boy (180 g)");
  assertEquals(portionText("1 orta boy (180 g)", 1.5, "tr"), "1,5 orta boy (270 g)");
  assertEquals(portionText("1 medium (180 g)", 0.5, "en"), "0.5 medium (90 g)");
  assertEquals(portionText("1 şiş, yaklaşık 150 g", 2, "tr"), "2 şiş, yaklaşık 300 g");
  assertEquals(
    portionText("yarım ekmek, yaklaşık 125 g", 2, "tr"),
    "2 × yarım ekmek, yaklaşık 125 g",
  );
});
