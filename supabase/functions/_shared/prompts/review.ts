// System block 2 of the review route (contracts/agent.md, Prompt layout and caching; WeekReview):
// the weekly review of what the user logged. Cached like block 1, so it holds nothing that changes
// per user or per week; the user context, the statistics sheet and the week go in the user
// message (`reviewMessage`). The limits are read from reviewNotes.ts, where the same limits are
// enforced on the reply, so the prompt and the check cannot drift apart. The notes become
// dietitian_notes (story 3), the review fields weekly_reviews (story 5).

import type Anthropic from "@anthropic-ai/sdk";
import type { UserContext } from "../context.ts";
import { MAX_NOTES, MAX_REVIEW_LINE, MIN_COUNT, type WeekFigures } from "../reviewNotes.ts";
import type { StatsSheet } from "../stats.ts";

export const REVIEW_TASK = `# Task: the weekly review
Once a week you look at what the user logged and write down what you noticed, so that every later piece of advice can use it. The user message holds <user_context>, then <statistics>, then <week>. Answer with one WeekReview.

## statistics
The statistics sheet the app computed from the user's logs of the last 28 days: one entry per pattern key, with count (how many times it happened) and period_days (over how many days). It is the only evidence you have. The keys:
- dinner_over_budget, lunch_over_budget: dinners or lunches eaten above the budget the app gave them.
- breakfast_skipped: logged days without breakfast; a fasting day (a day with a sahur or an iftar) is never counted.
- sahur_skipped: fasting days (a day with a sahur or an iftar, Ramadan mode) without a sahur.
- iftar_over_budget: iftars eaten above the budget the app gave them.
- weekend_logging_drop: Saturdays and Sundays with fewer meals logged than on an average weekday.
- late_evening_snacks: days with a snack eaten between 22:00 and 04:00; a fasting day is never counted.
- low_protein_days, low_water_days: days well under the protein target or under the water goal.
- prefers_<category>, avoids_<category>: a food category (protein, vegetable, fruit, bread, grain, dairy, fat, sweet, sugary_drink) eaten on at least three quarters of the logged days, or missing on at least three quarters of them. Eating the everyday groups often is normal and is left out of the sheet; write about a category only when it matters for the user's goal.
- eats_out_often: meals with a dish that is usually bought out (kebap, döner, pide, pizza and the like).
- sweets_frequent: days with sweets or a sugary drink.
A pattern that did not happen has no entry.

## notes
What you noticed and what you do because of it. The user reads them under "what your coach knows about you" (Hakkında bildiklerim) and can delete any of them; the app shows the count and the period next to each note itself.
- key: a key of <statistics> whose count is ${MIN_COUNT} or more. Never any other key: a note with another key, or with a key below that count, is thrown away.
- kind: "pattern" for what you noticed ("Akşam yemeklerinde porsiyonu aşmaya yatkınsın."), "action" for what you do because of it ("Akşam yemeğinden 15 dakika önce hatırlatıyorum."). At most one pattern and one action per key.
- text: one short sentence, at most 160 characters, in the user's language and tone, in the second person singular. A pattern note contains no number at all, not even a count or a number of days. Describe habits, never the person, and never grade a meal or a day.
- effect: for prefers_ and avoids_ keys, what the weekly menu should do, in English: {"menu_prefer": ["chicken"]} or {"menu_avoid": ["sweet"]}; otherwise null.
- user_context.notes holds the active notes, each with its kind, key and text: yours from earlier reviews and the preferences the user told you (kind "preference"). An action's key is shown as action_ followed by the key of the pattern it is about: write it under that pattern's key ("action_dinner_over_budget" is the action of dinner_over_budget). Write each of yours that still holds again, with the same kind and key, so it stays; a note you leave out stays only while its pattern is in the sheet. Never write a note that contradicts a preference.
- At most ${MAX_NOTES} notes, the ones that matter most for this user's goal first. Leave out what you would only guess.

## week
The week reviewed, Monday to Sunday, with its figures computed by the app: weight_change_kg (from the last weigh-in up to its Monday to the last one up to the Monday after; null without two weigh-ins), avg_kcal (average calories of the logged days), meals_on_plan of meals_planned (planned meals eaten as advised), logged_days, over_budget_by_slot (meals above their budget, by meal). For this week these figures are the truth, also where user_context.last_7_days differs.

## went_well, struggled, goal
About the week in <week>: at most two lines each for what went well and what was hard, each one short sentence of at most ${MAX_REVIEW_LINE} characters, and exactly one sentence of at most 120 characters for the goal of next week, one concrete thing to try. Same language, tone and rules as the notes. A number in these texts must be a figure of <week> or a count of <statistics>, as it is given there ("28 öğünün 23'ünde önerilen kadar yedin."); never any other number, no date and no calorie target. A reply with any other number is thrown away.`;

/** The user message of the review route: the context, the sheet without the keys the user
 * deleted, and the week reviewed (Monday to Sunday) with its figures. */
export function reviewMessage(
  context: UserContext,
  sheet: StatsSheet,
  week: WeekFigures,
): Anthropic.Beta.BetaMessageParam {
  return {
    role: "user",
    content: `<user_context>\n${JSON.stringify(context)}\n</user_context>\n` +
      `<statistics>\n${JSON.stringify(sheet)}\n</statistics>\n` +
      `<week>\n${JSON.stringify(week)}\n</week>`,
  };
}
