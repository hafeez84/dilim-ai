// The order of the chat's messages (board 25), pure so `deno test` runs it: chat.ts sorts the stored
// rows with it. No imports.

/** The dietitian's own messages of a day in their order (data-model.md `chat_messages.template`);
 * `trial_ending` is the reminder before the first charge (FR-083, board 62's sentence). */
const TEMPLATES = ['morning', 'pre_meal', 'missed_meal', 'evening', 'nudge', 'trial_ending'];

type Row = { created_at: string; role: 'user' | 'assistant'; template: string | null };

/** Rows written by one statement share `created_at` (now() is the transaction's time): then a
 * question comes before its answer and the templated messages keep the order of the day, before a
 * conversation answer. A template the app does not know yet still counts as the dietitian's. */
const rank = (m: Row) => (m.role === 'user' ? 0 : m.template === null ? TEMPLATES.length + 1 : TEMPLATES.indexOf(m.template) + 1 || TEMPLATES.length);

/** Oldest first. The times come in one format and zone ("2026-12-28T16:15:00.123+00:00"), so they
 * sort as text. */
export const byTime = (a: Row, b: Row) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : rank(a) - rank(b));
