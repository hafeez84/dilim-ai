// System block 2 of the review route (contracts/agent.md, Prompt layout and caching; WeekReview):
// the weekly review of what the user logged. Cached like block 1, so it holds nothing that changes
// per user or per week; the user context, the statistics sheet and the week go in the user
// message (`reviewMessage`). The limits are read from reviewNotes.ts, where the same limits are
// enforced on the reply, so the prompt and the check cannot drift apart. Story 5 stores the
// review fields (weekly_reviews); story 3 stores the notes.

import type Anthropic from "@anthropic-ai/sdk";
import type { UserContext } from "../context.ts";
import { MAX_NOTES, MIN_COUNT } from "../reviewNotes.ts";
import type { StatsSheet } from "../stats.ts";

export const REVIEW_TASK = `# Task: the weekly review
Once a week you look at what the user logged and write down what you noticed, so that every later piece of advice can use it. The user message holds <user_context>, then <statistics>, then <week>. Answer with one WeekReview.

## statistics
The statistics sheet the app computed from the user's logs of the last 28 days: one entry per pattern key, with count (how many times it happened) and period_days (over how many days). It is the only evidence you have. The keys:
- dinner_over_budget, lunch_over_budget: a dinner or lunch eaten above the budget the app gave it.
- breakfast_skipped: a logged day without breakfast.
- weekend_logging_drop: fewer meals logged on Saturdays and Sundays than on weekdays.
- late_evening_snacks: eating late in the evening after dinner.
- low_protein_days, low_water_days: days well under the protein or water goal.
- prefers_<food group>, avoids_<food group>: a food group the user eats often, or never although the menu offers it.
- eats_out_often: meals from restaurants or take-away.
- sweets_frequent: sweets or sugary drinks on many days.

## notes
What you noticed and what you do because of it. The user reads them under "what the dietitian knows about you" and can delete any of them; the app shows the count and the period next to each note itself.
- key: a key of <statistics> whose count is ${MIN_COUNT} or more. Never any other key: a note with another key, or with a key below that count, is thrown away.
- kind: "pattern" for what you noticed ("Akşam yemeklerinde porsiyonu aşmaya yatkınsın."), "action" for what you do because of it ("Akşam yemeğinden 15 dakika önce hatırlatıyorum."). At most one pattern and one action per key.
- text: one short sentence, at most 160 characters, in the user's language and tone, in the second person singular. A pattern note contains no number at all, not even a count or a number of days. Describe habits, never the person, and never grade a meal or a day.
- effect: for prefers_ and avoids_ keys, what the weekly menu should do, with the food group in English: {"menu_prefer": ["chicken"]} or {"menu_avoid": ["red_meat"]}; otherwise null.
- The notes in user_context.notes are what you wrote before. Write each one again that still holds, with the same key, so it stays; a note you leave out stays only while its pattern is in the sheet.
- At most ${MAX_NOTES} notes, the ones that matter most for this user's goal first. Leave out what you would only guess.

## went_well, struggled, goal
About the week in <week>: at most two short sentences each for what went well and what was hard, and one sentence of at most 120 characters for the goal of next week, one concrete thing to try. Same language, tone and rules as the notes; no numbers.`;

/** The user message of the review route: the context, the sheet without the keys the user
 * deleted, and the week reviewed (Monday to Sunday). */
export function reviewMessage(
  context: UserContext,
  sheet: StatsSheet,
  week: { start: string; end: string },
): Anthropic.Beta.BetaMessageParam {
  return {
    role: "user",
    content: `<user_context>\n${JSON.stringify(context)}\n</user_context>\n` +
      `<statistics>\n${JSON.stringify(sheet)}\n</statistics>\n` +
      `<week>\n${JSON.stringify(week)}\n</week>`,
  };
}
