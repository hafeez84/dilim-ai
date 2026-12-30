// POST chat (contracts/api.md): a message answered by the dietitian as a stream of server-sent
// events through the tool loop of claude.ts (contracts/agent.md, chat), or `sync`, which writes
// the templated messages due now without a model call. The user's message and the answer are
// stored together once the answer is complete, so a failed answer leaves nothing behind.
//
// The answer is streamed sentence by sentence: a sentence is sent once it is complete and only
// when every calorie number in it is in the data the model was given (the context, the
// conversation, this answer's tool results): FR-048 and agent.md, Hard limits, enforced in code.
// A failure before the first sentence is the usual JSON error; after it, an `error` event.

import type Anthropic from "@anthropic-ai/sdk";
import { corsHeaders } from "@supabase/supabase-js/cors";
import { z } from "zod";
import { chat, type ChatTool, type Client } from "../_shared/claude.ts";
import { chatTools, knownKcal, menuMainDish, numbersIn } from "../_shared/chatTools.ts";
import { buildUserContext, listKcalOf, ramadanTimesOf, underEatingOf } from "../_shared/context.ts";
import { admin, checkConsent, handle, HttpError, json } from "../_shared/guard.ts";
import { CHAT_SYSTEM } from "../_shared/prompts/chat.ts";
import { SYSTEM } from "../_shared/prompts/system.ts";
import {
  addDays,
  dayLogs,
  mealBudget,
  type MealSlot,
  type MealTimes,
  minutesOf,
  openRamadanSlots,
  openSlots,
  PARAMS,
  RAMADAN_DAY,
  ramadanMealTimes,
  type RamadanTimes,
} from "../_shared/rules.ts";
import { chatStubFor } from "../_shared/stub.ts";
import {
  eveningMessage,
  type MessageSlot,
  missedMealMessage,
  morningMessage,
  preMealMessage,
  type TimedSlot,
} from "../_shared/templates.ts";

const HISTORY = 20; // agent.md: the last 20 messages are sent
const MAX_CHARS = 2000; // chat_messages.content

const LocalTime = z.iso.datetime({ offset: true });
const Body = z.union([
  z.object({ sync: z.literal(true), local_time: LocalTime }),
  z.object({ message: z.string().trim().min(1).max(MAX_CHARS), local_time: LocalTime }),
]);

// The templated messages ----------------------------------------------------------------------

/** When each templated message is due, in minutes of the user's day. A message whose time has
 * passed is not written later: its numbers would no longer be true. */
const DUE = {
  morning: { from: 5 * 60, until: 12 * 60 },
  preMealBefore: 15, // FR-040: 15 minutes before each meal, until the missed-meal question
  missedAfter: 30, // FR-040: 30 minutes after a meal time with no log, while the meal is open
  evening: 21 * 60 + 30, // FR-040: the evening summary at 21:30
  fastGreetingBefore: 60, // D80: a fasting day's greeting from an hour before sahur until imsak
};
const TIMED: readonly TimedSlot[] = ["breakfast", "lunch", "snack", "dinner"];

interface Templated {
  template: "morning" | "pre_meal" | "missed_meal" | "evening";
  slot: MessageSlot | null;
  action: "open_scan" | null;
  content: string;
}

/** FR-175 for the evening summary: the days of the last week up to today (rules.ts underEating),
 * against a list user's own day and the user's own minimum intake (f111). */
/** f111 (f107 2): more than two hours of exercise logged on `date`. */
async function longExercise(userId: string, date: string): Promise<boolean> {
  const { data, error } = await admin().from("exercise_logs").select("minutes")
    .eq("user_id", userId).eq("local_date", date)
    .overrideTypes<{ minutes: number }[], { merge: false }>();
  if (error) throw error;
  return data.reduce((sum, e) => sum + e.minutes, 0) > PARAMS.exerciseCheckInMinutes;
}

async function underEatingUntil(userId: string, date: string, targetKcal: number, sex: string) {
  const from = addDays(date, -7);
  const [mealsQ, totalsQ] = await Promise.all([
    admin().from("meals").select("local_date, slot").eq("user_id", userId)
      .gte("local_date", from).lte("local_date", date)
      .overrideTypes<{ local_date: string; slot: MealSlot }[], { merge: false }>(),
    admin().from("day_totals").select("local_date, kcal").eq("user_id", userId)
      .gte("local_date", from).lte("local_date", date)
      .overrideTypes<{ local_date: string; kcal: number }[], { merge: false }>(),
  ]);
  if (mealsQ.error) throw mealsQ.error;
  if (totalsQ.error) throw totalsQ.error;
  const kcal = new Map(totalsQ.data.map((t) => [t.local_date, t.kcal]));
  const list = await listKcalOf(userId);
  return underEatingOf(dayLogs(mealsQ.data, kcal), { target_kcal: targetKcal }, list, sex);
}

/** True from imsak until 15 minutes before iftar, when a fasting day gets no message (FR-110). */
function duringFast(now: number, fast: RamadanTimes): boolean {
  return now >= minutesOf(fast.imsak) && now < minutesOf(fast.iftar) - DUE.preMealBefore;
}

/** `sync`: writes the templated messages due at `localTime` that are not written yet. The unique
 * index of 0003_dietitian.sql keeps each one to once a day (and slot), also when two syncs run at
 * the same time: a duplicate is 23505 and means "already written". */
async function syncMessages(userId: string, localTime: string): Promise<void> {
  const date = localTime.slice(0, 10);
  const now = minutesOf(localTime.slice(11, 16));
  const [profileQ, writtenQ, context] = await Promise.all([
    admin().from("profiles").select("display_name, meal_times, ramadan_mode, city").eq("id", userId)
      .single<
        {
          display_name: string | null;
          meal_times: MealTimes;
          ramadan_mode: boolean;
          city: string | null;
        }
      >(),
    admin().from("chat_messages").select("template, slot").eq("user_id", userId)
      .eq("local_date", date).not("template", "is", null)
      .overrideTypes<{ template: string; slot: string | null }[], { merge: false }>(),
    buildUserContext(userId, localTime),
  ]);
  if (profileQ.error) throw profileQ.error;
  if (writtenQ.error) throw writtenQ.error;
  const written = new Set(writtenQ.data.map((m) => `${m.template}/${m.slot}`));
  const lang = context.now.language;
  const { eaten_kcal: eaten, left_kcal: left } = context.today;
  const target = eaten + left; // the day's target, adjustments included (day_target)
  const logged = new Set(context.today.meals.map((m) => m.slot));
  const { display_name: name, meal_times: times, ramadan_mode: ramadan, city } = profileQ.data;

  const due: Templated[] = [];
  const greet = async (fasting: boolean) =>
    due.push({
      template: "morning",
      slot: null,
      action: null,
      content: morningMessage(lang, {
        name,
        targetKcal: target,
        breakfast: await menuMainDish(userId, date, fasting ? "sahur" : "breakfast"),
        fasting,
      }),
    });
  /** The pre-meal message or the missed-meal question of a meal not logged at `time`, if due. */
  const mealMessage = (slot: MessageSlot, time: number, budget: () => number) => {
    if (logged.has(slot)) return;
    if (now >= time - DUE.preMealBefore && now < time + DUE.missedAfter) {
      due.push({
        template: "pre_meal",
        slot,
        action: "open_scan",
        content: preMealMessage(lang, {
          slot,
          minutes: time - now,
          leftKcal: left,
          budgetKcal: budget(),
        }),
      });
    } else if (now >= time + DUE.missedAfter && now <= time + PARAMS.slotOpenMinutes) {
      due.push({
        template: "missed_meal",
        slot,
        action: "open_scan",
        content: missedMealMessage(lang, slot),
      });
    }
  };
  if (ramadan) {
    // D80, a fasting day: the greeting before imsak, then sahur, iftar and the evening snack at
    // the times of rules.ts ramadanMealTimes; nothing from imsak until 15 minutes before iftar.
    // Without the city's times no message is timed (the stand-ins never time one): only the
    // evening summary.
    const fast = city ? await ramadanTimesOf(city, date) : null;
    if (fast && !duringFast(now, fast)) {
      const at = ramadanMealTimes(fast);
      const imsak = minutesOf(fast.imsak);
      if (now >= minutesOf(at.sahur) - DUE.fastGreetingBefore && now < imsak) await greet(true);
      for (const slot of RAMADAN_DAY) {
        mealMessage(
          slot,
          minutesOf(at[slot]),
          () => mealBudget(target, eaten, openRamadanSlots(now, fast, logged), slot, true),
        );
      }
    }
  } else {
    if (now >= DUE.morning.from && now < DUE.morning.until) await greet(false);
    for (const slot of TIMED) {
      mealMessage(
        slot,
        minutesOf(times[slot]),
        () => mealBudget(target, eaten, openSlots(now, times, logged), slot),
      );
    }
  }
  if (now >= DUE.evening && !written.has("evening/null")) {
    due.push({
      template: "evening",
      slot: null,
      action: null,
      content: eveningMessage(lang, {
        meals: context.today.meals.length,
        eatenKcal: eaten,
        targetKcal: target,
        underEating: await underEatingUntil(
          userId,
          date,
          context.plan.target_kcal,
          context.profile.sex,
        ),
        longExercise: await longExercise(userId, date),
      }),
    });
  }

  // One statement each: a duplicate fails alone.
  for (const message of due.filter((m) => !written.has(`${m.template}/${m.slot}`))) {
    const { error } = await admin().from("chat_messages")
      .insert({ user_id: userId, role: "assistant", local_date: date, ...message });
    if (error && error.code !== "23505") throw error;
  }
}

// The answer ----------------------------------------------------------------------------------

interface Stored {
  role: "user" | "assistant";
  content: string;
}

/** The history as the API takes it: from the first user message on, one turn per role, then the
 * new user turn (the context and the message). */
function conversation(
  history: readonly Stored[],
  last: Anthropic.Beta.BetaTextBlockParam[],
): Anthropic.Beta.BetaMessageParam[] {
  const turns: { role: "user" | "assistant"; texts: string[] }[] = [];
  for (const m of history) {
    const previous = turns.at(-1);
    if (!previous && m.role === "assistant") continue;
    if (previous?.role === m.role) previous.texts.push(m.content);
    else turns.push({ role: m.role, texts: [m.content] });
  }
  const tail = turns.at(-1)?.role === "user" ? turns.pop()!.texts : [];
  return [
    ...turns.map((t) => ({ role: t.role, content: t.texts.join("\n\n") })),
    {
      role: "user",
      content: [...tail.map((t) => ({ type: "text" as const, text: t })), ...last],
    },
  ];
}

/** A complete sentence at the start of the text: up to `.`, `!` or `?` and the whitespace after
 * it, or up to a line break. */
const SENTENCE = /^[\s\S]*?(?:[.!?](?=\s)|\n)\s*/;

/**
 * What the user sees of an answer (FR-048 and agent.md, Hard limits, enforced in code): the
 * model's text sentence by sentence, each shown once it is complete and only when every calorie
 * number in it is in `known` at that moment (the context, the conversation, the tool results so
 * far), up to 2,000 characters; the answer ends at the last whole sentence that fits. The
 * whitespace after a sentence is sent with the next one, so what is shown never ends in it. A
 * sentence already shown in this answer is not shown again: some models write their whole answer
 * once more after a tool round (f79). `on.shown` gets each piece as it is shown, `on.removed` each
 * sentence left out for its number.
 */
export function sentenceFilter(
  known: ReadonlySet<number>,
  on: { shown?: (piece: string) => void; removed?: (sentence: string) => void } = {},
) {
  let shown = "";
  let gap = "";
  let full = false;
  let buffer = "";
  const said = new Set<string>();
  const show = (sentence: string) => {
    const text = sentence.trimEnd();
    if (full || text.trim() === "") return;
    if (said.has(text.trim())) {
      gap = sentence.slice(text.length); // what follows the repeat follows as it was written
      return;
    }
    if (!knownKcal(text, known)) {
      on.removed?.(text.trim());
      return;
    }
    const piece = shown === "" ? text.trimStart() : gap + text;
    if (shown.length + piece.length > MAX_CHARS) {
      full = true;
      return;
    }
    shown += piece;
    said.add(text.trim());
    gap = sentence.slice(text.length);
    on.shown?.(piece);
  };
  return {
    /** The next part of the model's text. */
    add(delta: string) {
      buffer += delta;
      for (let m = buffer.match(SENTENCE); m; m = buffer.match(SENTENCE)) {
        buffer = buffer.slice(m[0].length);
        show(m[0]);
      }
    },
    /** The end of the text: shows what is left and returns the whole answer shown. */
    end(): string {
      show(buffer);
      buffer = "";
      return shown;
    },
  };
}

function errorEvent(err: unknown) {
  if (err instanceof HttpError) return { error: { code: err.code, message: err.message } };
  console.error(err);
  return { error: { code: "internal", message: "internal error" } };
}

async function answer(
  client: Client | undefined,
  who: { userId: string; localDate: string },
  body: { message: string; local_time: string },
): Promise<Response> {
  const asked = Date.now();
  const { userId } = who;
  const [context, historyQ] = await Promise.all([
    buildUserContext(userId, body.local_time),
    admin().from("chat_messages").select("role, content").eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(HISTORY)
      .overrideTypes<Stored[], { merge: false }>(),
  ]);
  if (historyQ.error) throw historyQ.error;
  const history = historyQ.data.reverse();
  const contextText = `<user_context>\n${JSON.stringify(context)}\n</user_context>`;

  // The numbers the answer may state: those of everything the model is given.
  const known = new Set(
    numbersIn([contextText, body.message, ...history.map((m) => m.content)].join("\n")),
  );
  const { tools, action, proposal, water, undo } = chatTools(userId, body.local_time, context);
  const counted: ChatTool[] = tools.map((tool) => ({
    definition: tool.definition,
    run: async (input) => {
      const result = await tool.run(input);
      for (const n of numbersIn(result)) known.add(n);
      return result;
    },
  }));

  const encoder = new TextEncoder();
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const events = new ReadableStream<Uint8Array>({ start: (c) => void (stream = c) });
  const send = (event: string, data: unknown) =>
    stream.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

  let started!: () => void;
  const firstSentence = new Promise<void>((resolve) => (started = resolve));
  const filter = sentenceFilter(known, {
    shown: (piece) => {
      send("delta", { text: piece });
      started();
    },
    removed: () =>
      console.warn("chat: a sentence with a calorie number outside the data was left out"),
  });

  const date = body.local_time.slice(0, 10);
  const run = (async () => {
    // A failed answer stores nothing, so the water its log_water added is taken back too: the
    // user sees the error and sends the message again (f79).
    try {
      return await reply();
    } catch (err) {
      await undo().catch((e) => console.error(e));
      throw err;
    }
  })();
  async function reply() {
    await chat({
      ...who,
      system: { shared: SYSTEM, route: CHAT_SYSTEM },
      messages: conversation(history, [
        { type: "text", text: contextText },
        { type: "text", text: body.message },
      ]),
      tools: counted,
      onText: filter.add,
    }, client);
    const shown = filter.end();
    if (shown === "") throw new HttpError("ai_unavailable", "chat: nothing to show");
    const { data, error } = await admin().from("chat_messages").insert([
      {
        user_id: userId,
        role: "user",
        content: body.message,
        local_date: date,
        created_at: new Date(asked).toISOString(),
      },
      {
        user_id: userId,
        role: "assistant",
        content: shown,
        local_date: date,
        action: action(),
        proposal_id: proposal()?.id ?? null, // board 137: the card of a proposal, the chip of water
        water_glasses: water(),
        created_at: new Date(Math.max(Date.now(), asked + 1)).toISOString(),
      },
    ]).select("id, role").overrideTypes<{ id: string; role: string }[], { merge: false }>();
    if (error) throw error;
    // The card and the chip come with the answer, so the app draws them at once (f79).
    return {
      message_id: data.find((m) => m.role === "assistant")!.id,
      action: action(),
      proposal: proposal(),
      water_glasses: water(),
    };
  }

  await Promise.race([firstSentence, run]); // a failure before the first sentence: JSON error
  run.then((done) => send("done", done), (err) => send("error", errorEvent(err)))
    .finally(() => stream.close());
  return new Response(events, {
    headers: { ...corsHeaders, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}

/** The function with the model client of `clientFor` (the D37 stub, or the real one when it
 * returns undefined); tests pass their own. */
export function createHandler(clientFor: (req: Request) => Client | undefined = chatStubFor) {
  return handle(
    { auth: "user", body: Body, ai: (body) => ("sync" in body ? null : "chat") },
    async ({ req, body, userId, localDate }) => {
      if ("sync" in body) {
        // No model call: only the consent check applies (as for meal-advice `items`, D34).
        await checkConsent(userId);
        await syncMessages(userId, body.local_time);
        return json(undefined, 204);
      }
      return await answer(clientFor(req), { userId, localDate }, body);
    },
  );
}

export const handler = createHandler();
