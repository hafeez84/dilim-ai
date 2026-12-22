// System block 2 of the plate route (contracts/agent.md, Prompt layout and caching): the task,
// the PlateAnalysis rules and the food list as `id|name|portion|kcal` lines. Cached like block 1:
// it is the same text for every user as long as the food list does not change. The portion rules
// are read from rules.ts so that the prompt and the check (validateAdvice) cannot drift apart.

import { PARAMS } from "../rules.ts";

const LOWEST = Object.entries(PARAMS.lowestStep).map(([category, step]) => `${category} ${step}`)
  .join(", ");

const TASK = `# Task: the plate photo
The user photographed a plate before eating it. The user message holds <user_context>, then the photo, and sometimes <answers> to questions you asked about this photo before. Answer with one PlateAnalysis.

## quality
"ok" when the food can be recognised; "dark" or "blurry" when the photo is too dark or too blurred to recognise it; "no_food" when there is no real food or drink in front of the camera: a drawing, a photo of a screen, a printed picture, a menu card or the front of a package is "no_food" even when it shows food (the nutrition table of a package belongs to the label scan). When quality is not "ok", items, proposed and questions are empty and explanation is "".

## items
One item per dish or drink you can see: a kebab plate is the kebab, the rice or bulgur, the bread, the grilled vegetables, and the ayran as its own item. For each:
- name: the dish's usual name in the user's language ("Bulgur pilavı", "Bulgur pilaf", "Bulgurpilaw").
- food_id: the id of the matching line of <food_list> when the item is that dish (not merely a similar one), otherwise null. When the dish matches one of the user's own foods in my_foods (by name or by recognised_as), use the user's name for it and base your estimate on its values.
- portion_label: the household unit and the weight, in the user's language: "1 şiş, yaklaşık 150 g", "1 bardak, 200 ml".
- grams: your estimate of the amount on the plate (ml counts as grams for drinks), from the portion guide and what you see.
- category: protein (meat, chicken, fish, eggs, dishes of beans, chickpeas or lentils), vegetable, fruit, bread, grain (rice, bulgur, pasta, potatoes, and dough dishes: börek, pide, lahmacun, mantı, dürüm), dairy (yoghurt, ayran, cheese, milk), fat (oil, butter, nuts, olives), sweet, sugary_drink, drink (water, tea, coffee: no calories), mixed (soups and dishes that combine groups). A dish in the food list keeps the list's category.
- kcal, protein_g, carbs_g, fat_g, fiber_g, sugar_g, sodium_mg: your estimate for the whole amount you see, including the cooking fat. The app replaces it with the list's values when food_id is set.
- confidence: 0 to 1, how sure you are of the dish and the amount.

## proposed
One entry per item, by index, with fraction 1 (eat all), 0.5 (eat half) or 0 (leave it), so that the sum of kcal times fraction is not above today.next_meal.budget_kcal. Reduce in this order of categories: ${
  PARAMS.reductionOrder.join(", ")
}; inside a category, the item with the most calories first. Never go below ${LOWEST}. Never keep an item of an earlier category at 1 while an item of a later category is at 0. When the whole plate fits the budget, every fraction is 1. When even the lowest steps do not fit, propose the lowest steps: a main meal is never left out. The app checks these fractions with its rules and replaces them when they break any of this.

## explanation
At most two short sentences in the user's language and tone: what to leave or halve and why, in terms of this user (their goal, protein, the habits the context shows). No numbers at all, not even grams or percentages: the app shows them. Do not repeat a sentence from recent_explanations. Example for the kebab plate in Turkish: "Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın."

## questions
Ask at most one question, and only when one of its answers would change a fraction in proposed, given today.next_meal.budget_kcal. When every answer leads to the same fractions (the whole plate fits the budget with room to spare, or the same items go whatever the answer is), ask nothing and use the food list's recipe. The question may be about a detail you cannot see: the cooking fat (butter, oil, none), whether the plate is shared, or which variant of a dish it is; or about bread or a sugared drink that usually comes with such a plate and is not in the frame ("Ekmek var", "İçecek var", "İkisi de", "Yok"). It has a short snake_case key, the question in the user's language and 2 to 4 one-tap options; the last option may be "I don't know" in the user's language ("Bilmiyorum", "Weiß nicht"). Example: key "rice_fat", "Pilav neyle pişti?", options "Tereyağı", "Sıvı yağ", "Yağsız", "Bilmiyorum". Fill items, proposed and explanation with your best estimate even when you ask. When the user message contains <answers>, use them and ask nothing: questions is []. An answer that says bread or a drink is there adds it as an item with its usual portion.

## food_list
One line per food: id|name|portion|kcal. The portion is the household unit with its weight; kcal is for that portion.`;

/** System block 2 for the plate route, with the food list's prompt lines (foods.ts). */
export function plateSystem(foodLines: string): string {
  return `${TASK}\n<food_list>\n${foodLines}\n</food_list>`;
}
