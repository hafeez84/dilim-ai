// The dietitian chat (user story 3, board 25; contracts/api.md, `POST chat`): the stored messages,
// the sync that writes the day's templated messages, and a message whose answer streams in.
// Streaming needs `expo/fetch`: React Native's own fetch gives the body only once it is complete.
import { fetch } from 'expo/fetch';

import { apiCode, callFunction, errorOf, type ApiError, type ApiResult } from './api';
import { byTime } from './chatOrder';
import { readAnswer, type ChatAction } from './chatStream';
import { mealLogged } from './notifications';
import type { IsoDate, MealSlot } from './rules';
import { localTime } from './scan';
import { devNow } from './scanFlow';
import { supabase } from './supabase';

export type { ChatAction } from './chatStream';

/** A row of chat_messages (data-model.md). */
export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** morning, pre_meal, missed_meal, evening, nudge, trial_ending; null for a conversation message. */
  template: string | null;
  action: ChatAction | null;
  local_date: IsoDate;
  /** Board 137: the glasses of water the answer added (the chip). */
  water_glasses: number | null;
  /** Board 137: the meal the answer proposed (the card). */
  proposal: Proposal | null;
};

/** A row of meal_proposals (D136): every number is the food list's, stored by the server. */
export type Proposal = {
  id: string;
  local_date: IsoDate;
  slot: MealSlot;
  state: 'open' | 'logged' | 'replaced';
  items: { name: string; portion_label: string; kcal: number }[];
};

/** ponytail: the chat shows the last 50 messages; page further back if someone asks for it. */
const HISTORY = 50;

/** The phone's wall-clock time, or in development the clock of `?now=` (on the boards' user's
 * clock, Istanbul), as the camera flow sends it. */
const now = () => {
  const at = devNow();
  return at ? `${at}:00+03:00` : localTime(new Date());
};

let stubCase: string | undefined;

/** Development only: the canned reply a run without a model key answers with (D37: `plain`,
 * `tool`, `refuse`), from the tab's `?stub=`. */
export function setStubCase(value: string | undefined) {
  if (__DEV__ && value) stubCase = value;
}

/** Writes the templated messages that are due today and not yet written; no model call. */
export const syncChat = () => callFunction<null>('chat', { sync: true, local_time: now() });

/** The last messages, oldest first. Row-level security limits them to the user's own. */
export async function loadMessages(): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, created_at, role, content, template, action, local_date, water_glasses, proposal:meal_proposals(id, local_date, slot, state, items)')
    .order('created_at', { ascending: false })
    .limit(HISTORY)
    .overrideTypes<(ChatMessage & { created_at: string })[], { merge: false }>();
  if (error) throw error;
  return data.sort(byTime);
}

/** The answer with board 137's card and water chip, so they show at once (f79). */
export type Answer = { id: string | null; text: string; action: ChatAction | null; proposal: Proposal | null; water_glasses: number | null };

const failure = (code: ApiError['code'], message: string, status: number | null = null, data: Record<string, unknown> = {}) =>
  ({ ok: false, error: { code, message, status, data } }) as const;

/** Sends a message; `onText` gets the answer so far as it is written. The server stores both. */
export async function sendMessage(message: string, onText: (text: string) => void): Promise<ApiResult<Answer>> {
  const { data: auth } = await supabase.auth.getSession();
  const token = auth.session?.access_token;
  if (!token) return failure('unauthorized', 'no session');

  let response: Awaited<ReturnType<typeof fetch>>;
  try {
    response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/chat`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '',
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
        ...(__DEV__ && stubCase ? { 'x-stub-case': stubCase } : {}),
      },
      body: JSON.stringify({ message, local_time: now() }),
    });
  } catch (e) {
    return failure('offline', e instanceof Error ? e.message : 'no connection');
  }
  // The gateway answers a missing or expired session itself, with its own body shape.
  if (response.status === 401) return failure('unauthorized', 'session rejected', 401);
  if (!response.ok) return { ok: false, error: errorOf(response.status, await response.json().catch(() => null), `HTTP ${response.status}`) };
  if (!response.body) return failure('ai_unavailable', 'no body', response.status);

  const outcome = await readAnswer(response.body, onText);
  if (!outcome.ok) return failure(apiCode(outcome.code), 'error in the stream', response.status, outcome.data);
  // The server sends the stored proposal row; its slot and date are those of meal_proposals.
  const proposal = outcome.proposal as Proposal | null;
  return { ok: true, data: { id: outcome.messageId, text: outcome.text, action: outcome.action, proposal, water_glasses: outcome.waterGlasses } };
}

/** What "Kaydet" did (log_meal_proposal): logged, or why not: used (logged before), replaced (a
 * newer proposal), lapsed (its day is over), not_found. */
export type ProposalOutcome = 'logged' | 'used' | 'replaced' | 'lapsed' | 'not_found';

/** "Kaydet" on board 137: the server logs the proposal once, as a meal of its day. */
export async function logProposal(proposal: Proposal): Promise<ProposalOutcome> {
  const at = now();
  const { data, error } = await supabase.rpc('log_meal_proposal', { p_proposal: proposal.id, p_local_date: at.slice(0, 10), p_eaten_at: at });
  if (error) throw error;
  const outcome = data as ProposalOutcome;
  if (outcome === 'logged') mealLogged(proposal.slot, proposal.local_date);
  return outcome;
}

/** "Düzelt" on board 137 closes the proposal, so the old card cannot log what the user then logs
 * by hand (f79): replaced, or used when it was logged before, or not_found. */
export async function closeProposal(proposal: Proposal): Promise<'replaced' | 'used' | 'not_found'> {
  const { data, error } = await supabase.rpc('close_meal_proposal', { p_proposal: proposal.id });
  if (error) throw error;
  return data as 'replaced' | 'used' | 'not_found';
}
