// Canned model replies (decisions.md D29): with AI_STUB=1 and no ANTHROPIC_API_KEY, the plate
// route answers from the cases below, chosen by the request header x-stub-case, so the plate flow
// can be walked on the simulator without a key and without spending money (D7). The client is the
// real SDK with a `fetch` that answers like the API, so claude.ts runs exactly as in production
// and writes its ai_calls row, with the model name "stub". Tests build their own replies with
// fakeClient. With a key present AI_STUB is ignored.

import Anthropic from "@anthropic-ai/sdk";
import type { Client } from "./claude.ts";
import type { PlateAnalysis } from "./schemas.ts";

/** The parts of a request body a fake model looks at. */
export interface Sent {
  model: string;
  system: { type: string; text: string; cache_control?: unknown }[];
  messages: Anthropic.Beta.BetaMessageParam[];
}

/** A real client whose `fetch` answers every request with `reply(body)`, as text, as the API
 * answers a structured-output request. */
export function fakeClient(reply: (sent: Sent) => unknown, model = "stub"): Client {
  return new Anthropic({
    apiKey: "stub-not-a-key",
    maxRetries: 0,
    fetch: (_url, init) => {
      const answer = reply(JSON.parse(String(init?.body)) as Sent);
      return Promise.resolve(Response.json({
        id: `msg_${crypto.randomUUID()}`,
        type: "message",
        role: "assistant",
        model,
        content: [{
          type: "text",
          text: typeof answer === "string" ? answer : JSON.stringify(answer),
        }],
        stop_reason: "end_turn",
        stop_sequence: null,
        stop_details: null,
        usage: {
          input_tokens: 0,
          output_tokens: 0,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
        },
      }));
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

/** The stub case of this request, or null when the real model answers. */
export function stubCase(req: Request): string | null {
  if (Deno.env.get("AI_STUB") !== "1" || Deno.env.get("ANTHROPIC_API_KEY")) return null;
  const name = req.headers.get("x-stub-case") ?? "reference";
  return name in CASES ? name : "reference";
}

/** The stub client for this request, or undefined for the real one. */
export function stubFor(req: Request): Client | undefined {
  const name = stubCase(req);
  return name === null ? undefined : fakeClient(CASES[name]!);
}
