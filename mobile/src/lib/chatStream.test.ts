// Run from the project root: deno test -A mobile/src/
import { deepEqual } from 'node:assert/strict';

import { parseEvents, readAnswer, type ChatEvent } from './chatStream.ts';

/** A response body that delivers these chunks one read at a time. */
function body(chunks: (string | Uint8Array)[], failAtEnd = false): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  let i = 0;
  return new ReadableStream({
    pull(controller) {
      const chunk = chunks[i++];
      if (chunk !== undefined) controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
      else if (failAtEnd) controller.error(new TypeError('Network connection lost'));
      else controller.close();
    },
  });
}

/** All events of the chunks fed one after another, as the reader does. */
function feed(chunks: string[]): ChatEvent[] {
  let rest = '';
  const events: ChatEvent[] = [];
  for (const chunk of chunks) {
    const parsed = parseEvents(rest + chunk);
    rest = parsed.rest;
    events.push(...parsed.events);
  }
  return events;
}

const delta = (text: string) => `event: delta\ndata: ${JSON.stringify({ text })}\n\n`;
const done = (message_id: string, action: string | null, more: Record<string, unknown> = {}) =>
  `event: done\ndata: ${JSON.stringify({ message_id, action, ...more })}\n\n`;
/** What done says when the answer has no card and no chip. */
const plain = { proposal: null, waterGlasses: null };

Deno.test('one event per chunk', () => {
  deepEqual(feed([delta('Sorun değil. '), delta('Pilavı yarım iste.')]), [
    { type: 'delta', text: 'Sorun değil. ' },
    { type: 'delta', text: 'Pilavı yarım iste.' },
  ]);
});

Deno.test('several events in one chunk', () => {
  deepEqual(feed([delta('A') + delta('B') + done('m1', null)]), [
    { type: 'delta', text: 'A' },
    { type: 'delta', text: 'B' },
    { type: 'done', messageId: 'm1', action: null, ...plain },
  ]);
});

Deno.test('an event split across chunks, also between the two line breaks', () => {
  const whole = delta('Tabak gelince fotoğrafını çek.');
  const cuts = [3, 14, whole.length - 1];
  const chunks = [whole.slice(0, cuts[0]), whole.slice(cuts[0], cuts[1]), whole.slice(cuts[1], cuts[2]), whole.slice(cuts[2])];
  deepEqual(feed(chunks), [{ type: 'delta', text: 'Tabak gelince fotoğrafını çek.' }]);
});

Deno.test('nothing is given before the blank line that ends an event', () => {
  deepEqual(parseEvents('event: delta\ndata: {"text":"A"}\n'), { events: [], rest: 'event: delta\ndata: {"text":"A"}\n' });
});

Deno.test('CRLF line ends, also when a chunk ends between CR and LF', () => {
  deepEqual(feed(['event: delta\r\ndata: {"text":"A"}\r', '\n\r\n']), [{ type: 'delta', text: 'A' }]);
});

Deno.test('done carries the message id and the action button', () => {
  deepEqual(feed([done('m2', 'open_scan')]), [{ type: 'done', messageId: 'm2', action: 'open_scan', ...plain }]);
});

Deno.test('done carries the card and the water chip of board 137 (f79)', () => {
  const card = { id: 'p1', local_date: '2026-12-28', slot: 'snack', state: 'open', items: [{ name: 'Elma', portion_label: '1 orta boy (180 g)', kcal: 94 }] };
  deepEqual(feed([done('m7', null, { proposal: card, water_glasses: null })]), [{ type: 'done', messageId: 'm7', action: null, proposal: card, waterGlasses: null }]);
  deepEqual(feed([done('m8', null, { proposal: null, water_glasses: 2 })]), [{ type: 'done', messageId: 'm8', action: null, proposal: null, waterGlasses: 2 }]);
  // a card without its items' calories is left out
  const broken = { ...card, items: [{ name: 'Elma', portion_label: '1 orta boy' }] };
  deepEqual(feed([done('m9', null, { proposal: broken })]), [{ type: 'done', messageId: 'm9', action: null, ...plain }]);
});

Deno.test('an unknown action, an unknown event, a comment and broken JSON are left out', () => {
  deepEqual(
    feed([': keep-alive\n\n', 'event: ping\ndata: {}\n\n', 'event: delta\ndata: {not json\n\n', done('m3', 'open_fridge')]),
    [{ type: 'done', messageId: 'm3', action: null, ...plain }],
  );
});

Deno.test('an error in the stream, in either shape', () => {
  deepEqual(feed(['event: error\ndata: {"code":"ai_unavailable","message":"model failed"}\n\n']), [
    { type: 'error', code: 'ai_unavailable', data: {} },
  ]);
  deepEqual(feed(['event: error\ndata: {"error":{"code":"daily_limit","message":"cap","limit":100}}\n\n']), [
    { type: 'error', code: 'daily_limit', data: { limit: 100 } },
  ]);
});

Deno.test('readAnswer: the text grows with each delta and ends with done', async () => {
  const seen: string[] = [];
  const outcome = await readAnswer(body([delta('Sorun '), delta('değil.') + done('m4', 'open_scan')]), (t) => seen.push(t));
  deepEqual(seen, ['Sorun ', 'Sorun değil.']);
  deepEqual(outcome, { ok: true, text: 'Sorun değil.', messageId: 'm4', action: 'open_scan', ...plain });
});

Deno.test('readAnswer: a letter whose bytes arrive in two chunks', async () => {
  const bytes = new TextEncoder().encode(delta('ş') + done('m5', null));
  const at = bytes.indexOf(0xc5) + 1; // between the two bytes of "ş"
  const outcome = await readAnswer(body([bytes.slice(0, at), bytes.slice(at)]), () => {});
  deepEqual(outcome, { ok: true, text: 'ş', messageId: 'm5', action: null, ...plain });
});

Deno.test('readAnswer: the last event counts without its blank line when the stream ends', async () => {
  const outcome = await readAnswer(body([delta('A'), 'event: done\ndata: {"message_id":"m6","action":null}']), () => {});
  deepEqual(outcome, { ok: true, text: 'A', messageId: 'm6', action: null, ...plain });
});

Deno.test('readAnswer: an error event ends the answer', async () => {
  const outcome = await readAnswer(body([delta('Yar'), 'event: error\ndata: {"code":"ai_unavailable"}\n\n', delta('ignored')]), () => {});
  deepEqual(outcome, { ok: false, code: 'ai_unavailable', data: {} });
});

Deno.test('readAnswer: a stream that ends without done is unavailable', async () => {
  deepEqual(await readAnswer(body([delta('Yarım')]), () => {}), { ok: false, code: 'ai_unavailable', data: {} });
});

Deno.test('readAnswer: a lost connection is offline', async () => {
  deepEqual(await readAnswer(body([delta('Yarım')], true), () => {}), { ok: false, code: 'offline', data: {} });
});
