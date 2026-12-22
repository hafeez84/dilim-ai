// The answer of `POST chat` (contracts/api.md): a server-sent event stream of `delta` events with
// the text as it is written, ending with `done` (the stored message's id and the action button)
// or with `error` (a code of the api.md table). No imports, so `deno test` runs it as it is;
// chat.ts does the request.

/** The buttons a dietitian message may carry (data-model.md, chat_messages.action). */
export const chatActions = ['open_scan', 'open_menu', 'open_weigh_in', 'open_plan', 'open_add'] as const;
export type ChatAction = (typeof chatActions)[number];

export type ChatEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; messageId: string | null; action: ChatAction | null }
  /** `data` holds the error's other fields, such as `limit` of `daily_limit`. */
  | { type: 'error'; code: string; data: Record<string, unknown> };

export type ChatOutcome =
  | { ok: true; text: string; messageId: string | null; action: ChatAction | null }
  | { ok: false; code: string; data: Record<string, unknown> };

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isAction = (x: unknown): x is ChatAction => chatActions.some((a) => a === x);

/** One event block ("event: …\ndata: …") as a ChatEvent; anything else is left out. */
function toEvent(block: string): ChatEvent[] {
  let name = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith(':')) continue; // a comment, such as a keep-alive
    const colon = line.indexOf(':');
    const field = colon < 0 ? line : line.slice(0, colon);
    const value = colon < 0 ? '' : line.slice(colon + 1).replace(/^ /, '');
    if (field === 'event') name = value;
    else if (field === 'data') data.push(value);
  }
  let json: unknown;
  try {
    json = JSON.parse(data.join('\n'));
  } catch {
    return [];
  }
  if (!isRecord(json)) return [];
  if (name === 'delta') return typeof json.text === 'string' ? [{ type: 'delta', text: json.text }] : [];
  if (name === 'done') {
    const messageId = typeof json.message_id === 'string' ? json.message_id : null;
    return [{ type: 'done', messageId, action: isAction(json.action) ? json.action : null }];
  }
  if (name === 'error') {
    // `{ "code", "message" }`, or the shape of the error responses, `{ "error": { … } }`.
    const { code, message: _message, ...data } = isRecord(json.error) ? json.error : json;
    return typeof code === 'string' ? [{ type: 'error', code, data }] : [];
  }
  return [];
}

/**
 * The complete events in `buffer` (what is left of the last call plus the new text), and the
 * unfinished end to keep for the next call. An event ends with a blank line.
 */
export function parseEvents(buffer: string): { events: ChatEvent[]; rest: string } {
  // A CR at the very end may be the first half of a CRLF: keep it for the next chunk.
  const held = buffer.endsWith('\r') ? '\r' : '';
  const blocks = buffer.slice(0, buffer.length - held.length).replace(/\r\n?/g, '\n').split('\n\n');
  const rest = (blocks.pop() ?? '') + held;
  return { events: blocks.flatMap(toEvent), rest };
}

/**
 * Reads the answer as it arrives: `onText` gets the text so far after each delta. Ends at `done`
 * or at an error event; a stream that closes without `done` is `ai_unavailable`, a connection that
 * breaks is `offline`.
 */
export async function readAnswer(body: ReadableStream<Uint8Array>, onText: (text: string) => void): Promise<ChatOutcome> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  let text = '';
  for (;;) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch {
      return { ok: false, code: 'offline', data: {} };
    }
    // At the end, a last event without its blank line still counts.
    const parsed = parseEvents(rest + (chunk.done ? decoder.decode() + '\n\n' : decoder.decode(chunk.value, { stream: true })));
    rest = parsed.rest;
    for (const event of parsed.events) {
      if (event.type === 'delta') {
        text += event.text;
        onText(text);
        continue;
      }
      void reader.cancel().catch(() => undefined);
      return event.type === 'done'
        ? { ok: true, text, messageId: event.messageId, action: event.action }
        : { ok: false, code: event.code, data: event.data };
    }
    if (chunk.done) return { ok: false, code: 'ai_unavailable', data: {} };
  }
}
