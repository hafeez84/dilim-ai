// Canned model replies (decisions.md D29, D37): with AI_STUB=1 and no ANTHROPIC_API_KEY, the plate,
// chat and review routes answer from the cases below (plate and chat chosen by the request header
// x-stub-case), so the plate flow, the chat and the notes can be walked on the simulator without a
// key and without spending money (D7). The client is the real SDK with a `fetch` that answers like the API (a stream of events
// when the request streams), so claude.ts runs exactly as in production and writes its ai_calls
// row, with the model name "stub". Tests build their own replies with fakeClient. With a key
// present AI_STUB is ignored.

import Anthropic from "@anthropic-ai/sdk";
import type { Client } from "./claude.ts";
import type { PlateAnalysis, WeekReview } from "./schemas.ts";

/** The parts of a request body a fake model looks at. */
export interface Sent {
  model: string;
  stream?: boolean;
  system: { type: string; text: string; cache_control?: unknown }[];
  tools?: { name: string; strict?: boolean }[];
  tool_choice?: { type: string };
  messages: Anthropic.Beta.BetaMessageParam[];
}

/** A whole reply, for a fake model that calls tools or stops for another reason. */
export interface Reply {
  content: (
    | { type: "text"; text: string }
    | { type: "tool_use"; id: string; name: string; input: unknown }
  )[];
  stop_reason: "end_turn" | "tool_use" | "refusal" | "max_tokens";
}

function isReply(answer: unknown): answer is Reply {
  return typeof answer === "object" && answer !== null && "stop_reason" in answer;
}

/** A message as the streaming API sends it: start, each block in parts, the end. */
function events(message: Record<string, unknown> & Reply): string {
  const list: object[] = [
    { type: "message_start", message: { ...message, content: [], stop_reason: null } },
  ];
  message.content.forEach((block, index) => {
    if (block.type === "text") {
      list.push({ type: "content_block_start", index, content_block: { type: "text", text: "" } });
      for (const part of block.text.match(/\S+\s*|\s+/g) ?? []) {
        list.push({
          type: "content_block_delta",
          index,
          delta: { type: "text_delta", text: part },
        });
      }
    } else {
      list.push({ type: "content_block_start", index, content_block: { ...block, input: {} } });
      list.push({
        type: "content_block_delta",
        index,
        delta: { type: "input_json_delta", partial_json: JSON.stringify(block.input) },
      });
    }
    list.push({ type: "content_block_stop", index });
  });
  list.push({
    type: "message_delta",
    delta: { stop_reason: message.stop_reason, stop_sequence: null, stop_details: null },
    usage: message.usage,
  });
  list.push({ type: "message_stop" });
  return list.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`)
    .join("");
}

/** A real client whose `fetch` answers every request with `reply(body)`: a Reply as it is, any
 * other value as the text of the answer (a structured-output reply is the JSON text), as one
 * message or, when the request streams, as the API's events. */
export function fakeClient(reply: (sent: Sent) => unknown, model = "stub"): Client {
  return new Anthropic({
    apiKey: "stub-not-a-key",
    maxRetries: 0,
    fetch: (_url, init) => {
      const sent = JSON.parse(String(init?.body)) as Sent;
      const answer = reply(sent);
      const message = {
        id: `msg_${crypto.randomUUID()}`,
        type: "message",
        role: "assistant",
        model,
        ...(isReply(answer) ? answer : {
          content: [{
            type: "text" as const,
            text: typeof answer === "string" ? answer : JSON.stringify(answer),
          }],
          stop_reason: "end_turn" as const,
        }),
        stop_sequence: null,
        stop_details: null,
        usage: {
          input_tokens: 0,
          output_tokens: 0,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
        },
      };
      return Promise.resolve(
        sent.stream
          ? new Response(events(message), { headers: { "content-type": "text/event-stream" } })
          : Response.json(message),
      );
    },
  });
}

/** The reference plate of boards 24 and 42 (D32): the boards' item values as the model's own
 * estimates, no food_id; 850 kcal, and at a 650 budget lavaş 0, bulgur 0.5, the rest 1 (585 kcal,
 * protein 38, carbs 36, fat 32). */
export const REFERENCE_PLATE: PlateAnalysis = {
  quality: "ok",
  items: [
    {
      name: "Adana kebap",
      food_id: null,
      portion_label: "1 şiş, yaklaşık 150 g",
      grams: 150,
      category: "protein",
      kcal: 380,
      protein_g: 30,
      carbs_g: 2,
      fat_g: 28,
      fiber_g: 0,
      sugar_g: 0,
      sodium_mg: 620,
      confidence: 0.9,
    },
    {
      name: "Bulgur pilavı",
      food_id: null,
      portion_label: "150 g",
      grams: 150,
      category: "grain",
      kcal: 190,
      protein_g: 6,
      carbs_g: 42,
      fat_g: 2,
      fiber_g: 6,
      sugar_g: 1,
      sodium_mg: 420,
      confidence: 0.85,
    },
    {
      name: "Lavaş",
      food_id: null,
      portion_label: "1 adet",
      grams: 60,
      category: "bread",
      kcal: 170,
      protein_g: 6,
      carbs_g: 35,
      fat_g: 1,
      fiber_g: 1,
      sugar_g: 1,
      sodium_mg: 330,
      confidence: 0.9,
    },
    {
      name: "Ayran",
      food_id: null,
      portion_label: "1 bardak, 200 ml",
      grams: 200,
      category: "dairy",
      kcal: 75,
      protein_g: 4,
      carbs_g: 6,
      fat_g: 3,
      fiber_g: 0,
      sugar_g: 6,
      sodium_mg: 290,
      confidence: 0.9,
    },
    {
      name: "Közlenmiş domates, biber",
      food_id: null,
      portion_label: "1 domates, 1 biber",
      grams: 140,
      category: "vegetable",
      kcal: 35,
      protein_g: 1,
      carbs_g: 7,
      fat_g: 0.4,
      fiber_g: 2,
      sugar_g: 4,
      sodium_mg: 120,
      confidence: 0.8,
    },
  ],
  proposed: [
    { index: 0, fraction: 1 },
    { index: 1, fraction: 0.5 },
    { index: 2, fraction: 0 },
    { index: 3, fraction: 1 },
    { index: 4, fraction: 1 },
  ],
  explanation: "Lavaşı bırak, pilavın yarısını ye. Kebap protein hedefin için kalsın.",
  questions: [],
};

const RICE_QUESTION = {
  key: "rice_fat",
  text: "Pilav neyle pişti?",
  options: ["Tereyağı", "Sıvı yağ", "Yağsız", "Bilmiyorum"],
};

const CASES: Record<string, (sent: Sent) => PlateAnalysis> = {
  reference: () => REFERENCE_PLATE,
  dark: () => ({ quality: "dark", items: [], proposed: [], explanation: "", questions: [] }),
  // One question until the request carries the user's answers.
  question: (sent) =>
    JSON.stringify(sent.messages).includes("<answers>")
      ? REFERENCE_PLATE
      : { ...REFERENCE_PLATE, questions: [RICE_QUESTION] },
};

/** Board 25's answer to "Akşam dışarıdayım, kebapçıya gidiyoruz." */
export const CHAT_PLAIN = "Sorun değil. Pilavı yarım iste, ekmeği az tut. Tabak gelince " +
  "fotoğrafını çek, porsiyonu birlikte ayarlayalım.";

/** The text of the tool result for `id` in the last message, or null before the tools ran. */
function toolResult(sent: Sent, id: string): string | null {
  const content = sent.messages.at(-1)?.content;
  if (!Array.isArray(content)) return null;
  const result = content.find((b) => b.type === "tool_result" && b.tool_use_id === id);
  return result?.type === "tool_result" && typeof result.content === "string"
    ? result.content
    : null;
}

/** D37: a short answer; one tool round (meal_budget and suggest_action) and an answer with the
 * budget the tool returned and a button; a refusal before any text. */
const CHAT_CASES: Record<string, (sent: Sent) => Reply | string> = {
  plain: () => CHAT_PLAIN,
  tool: (sent) => {
    const budget = toolResult(sent, "toolu_stub_budget");
    if (budget === null) {
      return {
        content: [
          { type: "text", text: "Bir bakayım." },
          {
            type: "tool_use",
            id: "toolu_stub_budget",
            name: "meal_budget",
            input: { slot: "dinner" },
          },
          {
            type: "tool_use",
            id: "toolu_stub_action",
            name: "suggest_action",
            input: { action: "open_scan" },
          },
        ],
        stop_reason: "tool_use",
      };
    }
    const kcal = (JSON.parse(budget) as { budget_kcal?: number }).budget_kcal;
    return kcal === undefined
      ? "Akşam yemeğini bugün zaten kaydettin. Acıkırsan hafif bir ara öğün seç."
      : `Akşam için ${kcal} kcal ayırdım. Tabak gelince fotoğrafını çek, birlikte bakalım.`;
  },
  refuse: () => ({ content: [], stop_reason: "refusal" }),
};

/** True when the stub answers instead of the real model. */
function stubbing(): boolean {
  return Deno.env.get("AI_STUB") === "1" && !Deno.env.get("ANTHROPIC_API_KEY");
}

/** The plate stub case of this request, or null when the real model answers. */
export function stubCase(req: Request): string | null {
  if (!stubbing()) return null;
  const name = req.headers.get("x-stub-case") ?? "reference";
  return name in CASES ? name : "reference";
}

/** The plate stub client for this request, or undefined for the real one. */
export function stubFor(req: Request): Client | undefined {
  const name = stubCase(req);
  return name === null ? undefined : fakeClient(CASES[name]!);
}

/** The review's canned reply: board 26's dinner pattern and the action taken for it. */
export const REVIEW_STUB: WeekReview = {
  went_well: ["Kahvaltı ve öğle yemeğini her gün kaydettin."],
  struggled: ["Akşam yemeklerinde porsiyon büyüdü."],
  goal: "Akşam yemeğinden önce tabağını çekip önerdiğim kadarını ye.",
  notes: [
    {
      key: "dinner_over_budget",
      kind: "pattern",
      text: "Akşam yemeklerinde porsiyonu aşmaya yatkınsın.",
      effect: null,
    },
    {
      key: "dinner_over_budget",
      kind: "action",
      text: "Akşam yemeğinden 15 dakika önce hatırlatıyorum.",
      effect: null,
    },
  ],
};

/** The review stub client (one case), or undefined for the real one. */
export function reviewStubFor(): Client | undefined {
  return stubbing() ? fakeClient(() => REVIEW_STUB) : undefined;
}

/** The chat stub client for this request (default `plain`), or undefined for the real one. */
export function chatStubFor(req: Request): Client | undefined {
  if (!stubbing()) return undefined;
  const name = req.headers.get("x-stub-case") ?? "plain";
  return fakeClient(CHAT_CASES[name in CHAT_CASES ? name : "plain"]!);
}
