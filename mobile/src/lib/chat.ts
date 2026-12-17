// The dietitian chat (user story 3, board 25; contracts/api.md, `POST chat`): the stored messages,
// the sync that writes the day's templated messages, and a message whose answer streams in.
// Streaming needs `expo/fetch`: React Native's own fetch gives the body only once it is complete.
import { fetch } from 'expo/fetch';

import { apiCode, callFunction, errorOf, type ApiError, type ApiResult } from './api';
import { readAnswer, type ChatAction } from './chatStream';
import type { IsoDate } from './rules';
import { localTime } from './scan';
import { devNow } from './scanFlow';
import { supabase } from './supabase';

export type { ChatAction } from './chatStream';

/** A row of chat_messages (data-model.md). */
export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** morning, pre_meal, missed_meal, evening, nudge; null for a conversation message. */
  template: string | null;
  action: ChatAction | null;
  local_date: IsoDate;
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

/** Rows written by one statement share `created_at` (now() is the transaction's time): then a
 * question comes before its answer and the templated messages keep the order of the day. */
const rank = (m: ChatMessage) => (m.role === 'user' ? 0 : ['morning', 'pre_meal', 'missed_meal', 'evening', 'nudge', null].indexOf(m.template) + 1);

/** The last messages, oldest first. Row-level security limits them to the user's own. */
export async function loadMessages(): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('id, created_at, role, content, template, action, local_date')
    .order('created_at', { ascending: false })
    .limit(HISTORY)
    .overrideTypes<(ChatMessage & { created_at: string })[], { merge: false }>();
  if (error) throw error;
  // The times come in one format and zone ("2026-12-28T16:15:00.123+00:00"), so they sort as text.
  return data.sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : rank(a) - rank(b)));
}

export type Answer = { id: string | null; text: string; action: ChatAction | null };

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
  return { ok: true, data: { id: outcome.messageId, text: outcome.text, action: outcome.action } };
}
