// The plate prompt states the rules of D138; the wording may change, these facts may not.

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { PARAMS } from "../rules.ts";
import { plateSystem } from "./plate.ts";

const prompt = plateSystem("pilav|Pilav|1 porsiyon, 150 g|200");

Deno.test("anything that is not real food in front of the camera is no_food", () => {
  for (const word of ["drawing", "screen", "menu", "package"]) assertStringIncludes(prompt, word);
  assertStringIncludes(prompt, '"no_food"');
});

Deno.test("one question at most, tied to the meal's budget and to the advice", () => {
  assertEquals(PARAMS.maxQuestions, 1);
  assertStringIncludes(prompt, "at most one question");
  assertStringIncludes(prompt, "today.next_meal.budget_kcal");
  assertStringIncludes(prompt, "bread or a sugared drink");
  assert(!prompt.includes("%"), "the old 10% rule is gone");
});

Deno.test("the food list stays last, so that the cached prefix is the same for every user", () => {
  assert(prompt.endsWith("</food_list>"));
  assert(prompt.indexOf("## questions") < prompt.lastIndexOf("<food_list>"));
});
