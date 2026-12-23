// Canned model replies (decisions.md D29, D37, D48): with AI_STUB=1 and no model key (ANTHROPIC_API_KEY or OPENROUTER_API_KEY), the
// plate, text, label, chat, review and menu routes answer from the cases below (plate, text, label
// and chat chosen by the request header x-stub-case), so the plate flow, the chat and the notes
// can be walked on the simulator without a key and without spending money (D7). The barcode
// lookup answers from canned products the same way (D59), so no stub run reaches the internet. The client is the real SDK with a `fetch` that answers like the API (a stream of events
// when the request streams), so claude.ts runs exactly as in production and writes its ai_calls
// row, with the model name "stub". Tests build their own replies with fakeClient. With a key
// present AI_STUB is ignored.

import Anthropic from "@anthropic-ai/sdk";
import type { Client } from "./claude.ts";
import { type MenuPrompt, promptOf } from "./prompts/menu.ts";
import { dayPlan, daysBetween, type MealSlot, mondayOf, PARAMS } from "./rules.ts";
import type { LabelReading, PlateAnalysis, TextAnalysis, WeekMenu, WeekReview } from "./schemas.ts";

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
    | { type: "thinking"; thinking: string; signature: string }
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
    } else if (block.type === "thinking") {
      // as a reasoning model sends it through OpenRouter (f79): its own block, never text
      list.push({
        type: "content_block_start",
        index,
        content_block: { type: "thinking", thinking: "", signature: "" },
      });
      list.push({
        type: "content_block_delta",
        index,
        delta: { type: "thinking_delta", thinking: block.thinking },
      });
      list.push({
        type: "content_block_delta",
        index,
        delta: { type: "signature_delta", signature: block.signature },
      });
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

/** The language of the user the request is for (now.language of the <user_context> the handlers
 * send), "tr" when it cannot be read. The stub answers in it, so a walk in English or German shows
 * no Turkish text (f83); a real model does the same by its prompt. */
type Lang = "tr" | "en" | "de";
function languageOf(sent: Sent): Lang {
  const found = /language\\":\\"(tr|en|de)/.exec(JSON.stringify(sent.messages));
  return (found?.[1] ?? "tr") as Lang;
}

/** The reference plate's names, portions, explanation and question in English and German, item
 * by item in the order of REFERENCE_PLATE. */
const PLATE_TEXTS: Record<Exclude<Lang, "tr">, {
  names: string[];
  labels: string[];
  explanation: string;
  question: typeof RICE_QUESTION;
}> = {
  en: {
    names: ["Adana kebab", "Bulgur pilaf", "Lavaş flatbread", "Ayran", "Roasted tomato, pepper"],
    labels: ["1 skewer, about 150 g", "150 g", "1 piece", "1 glass, 200 ml", "1 tomato, 1 pepper"],
    explanation: "Leave the lavaş, eat half of the pilaf. Keep the kebab for your protein goal.",
    question: {
      key: "rice_fat",
      text: "What was the rice cooked in?",
      options: ["Butter", "Oil", "No fat", "I don't know"],
    },
  },
  de: {
    names: ["Adana-Kebab", "Bulgurpilaw", "Lavaş-Fladenbrot", "Ayran", "Geröstete Tomate, Paprika"],
    labels: [
      "1 Spieß, etwa 150 g",
      "150 g",
      "1 Stück",
      "1 Glas, 200 ml",
      "1 Tomate, 1 Paprika",
    ],
    explanation:
      "Lass das Lavaş weg, iss die Hälfte des Pilaws. Das Kebab bleibt für dein Proteinziel.",
    question: {
      key: "rice_fat",
      text: "Womit wurde der Reis gekocht?",
      options: ["Butter", "Öl", "Ohne Fett", "Weiß nicht"],
    },
  },
};

function localised(sent: Sent, withQuestion: boolean): PlateAnalysis {
  const lang = languageOf(sent);
  if (lang === "tr") {
    return withQuestion ? { ...REFERENCE_PLATE, questions: [RICE_QUESTION] } : REFERENCE_PLATE;
  }
  const text = PLATE_TEXTS[lang];
  return {
    ...REFERENCE_PLATE,
    items: REFERENCE_PLATE.items.map((item, i) => ({
      ...item,
      name: text.names[i]!,
      portion_label: text.labels[i]!,
    })),
    explanation: text.explanation,
    questions: withQuestion ? [text.question] : [],
  };
}

const CASES: Record<string, (sent: Sent) => PlateAnalysis> = {
  reference: (sent) => localised(sent, false),
  dark: () => ({ quality: "dark", items: [], proposed: [], explanation: "", questions: [] }),
  // One question until the request carries the user's answers.
  question: (sent) => localised(sent, !JSON.stringify(sent.messages).includes("<answers>")),
};

/** Board 25's answer to "Akşam dışarıdayım, kebapçıya gidiyoruz." */
export const CHAT_PLAIN = "Sorun değil. Pilavı yarım iste, ekmeği az tut. Tabak gelince " +
  "fotoğrafını çek, porsiyonu birlikte ayarlayalım.";

/** What the stub's chat says in each language (f83): the plain answer, the tool case's two
 * answers, and board 137's sentences: the words that start each case (lower case) and its
 * answers. */
const SAY: Record<Lang, {
  plain: string;
  noBudget: string;
  budget: (kcal: number) => string;
  waterWords: RegExp;
  appleWords: string;
  planWords: string;
  waterFailed: string;
  water: (left: number) => string;
  waterDone: string;
  notFound: string;
  addApple: string;
  notProposed: string;
  plan: (name: string, kcal: number) => string;
}> = {
  tr: {
    plain: CHAT_PLAIN,
    noBudget: "Akşam yemeğini bugün zaten kaydettin. Acıkırsan hafif bir ara öğün seç.",
    budget: (kcal) =>
      `Akşam için ${kcal} kcal ayırdım. Tabak gelince fotoğrafını çek, birlikte bakalım.`,
    waterWords: /(\d)\s*bardak su/,
    appleWords: "elma yedim",
    planWords: "planım",
    waterFailed: "Şu an ekleyemedim; su ekranından ekleyebilirsin.",
    water: (left) => `Ekledim. Akşama kadar ${left} bardak daha içmeye çalış.`,
    waterDone: "Ekledim. Bugünkü su hedefine ulaştın.",
    notFound: "Listede bulamadım; elle ekleyebilirsin.",
    addApple: "Ara öğününe ekleyeyim mi?",
    notProposed: "Şu an öneremedim; elle ekleyebilirsin.",
    plan: (name, kcal) =>
      `Şu an ${name.toLocaleLowerCase("tr")} plandasın: günde ${kcal} kcal. ` +
      "Hızını değiştirmek istersen plan ekranından seçebilirsin.",
  },
  en: {
    plain: "No problem. Ask for half the rice and go easy on the bread. When the plate arrives, " +
      "photograph it and we will adjust the portion together.",
    noBudget: "You already logged dinner today. If you get hungry, pick a light snack.",
    budget: (kcal) =>
      `I set aside ${kcal} kcal for dinner. When the plate arrives, photograph it and we will look together.`,
    waterWords: /(\d)\s*glass(?:es)? of water/,
    appleWords: "ate an apple",
    planWords: "my plan",
    waterFailed: "I could not add it just now; you can add it on the water screen.",
    water: (left) => `Added. Try to drink ${left} more glasses before the evening.`,
    waterDone: "Added. You have reached today's water goal.",
    notFound: "I could not find it in the list; you can add it by hand.",
    addApple: "Shall I add it to your snack?",
    notProposed: "I could not suggest it just now; you can add it by hand.",
    plan: (name, kcal) =>
      `You are on the ${name.toLowerCase()} plan: ${kcal} kcal a day. ` +
      "If you want to change the pace, you can choose it on the plan screen.",
  },
  de: {
    plain: "Kein Problem. Bestell den Reis halb und nimm wenig Brot. Wenn der Teller kommt, " +
      "fotografier ihn, dann passen wir die Portion zusammen an.",
    noBudget:
      "Das Abendessen hast du heute schon eingetragen. Bei Hunger nimm einen leichten Snack.",
    budget: (kcal) =>
      `Fürs Abendessen habe ich ${kcal} kcal eingeplant. Wenn der Teller kommt, fotografier ihn, dann sehen wir gemeinsam nach.`,
    waterWords: /(\d)\s*gl(?:ä|ae)ser wasser|(\d)\s*glas wasser/,
    appleWords: "apfel gegessen",
    planWords: "mein plan",
    waterFailed: "Ich konnte es gerade nicht eintragen; du kannst es im Wasser-Bildschirm tun.",
    water: (left) => `Eingetragen. Versuch bis zum Abend noch ${left} Gläser zu trinken.`,
    waterDone: "Eingetragen. Du hast dein heutiges Wasserziel erreicht.",
    notFound: "Ich habe es in der Liste nicht gefunden; du kannst es von Hand eintragen.",
    addApple: "Soll ich es in deinen Snack eintragen?",
    notProposed: "Ich konnte es gerade nicht vorschlagen; du kannst es von Hand eintragen.",
    plan: (name, kcal) =>
      `Du bist im Plan „${name}“: ${kcal} kcal am Tag. ` +
      "Wenn du das Tempo ändern willst, wähle es im Plan-Bildschirm.",
  },
};

/** The text of the tool result for `id` in this answer's messages, or null before the tool ran. */
function toolResult(sent: Sent, id: string): string | null {
  for (const { content } of sent.messages) {
    if (!Array.isArray(content)) continue;
    const result = content.find((b) => b.type === "tool_result" && b.tool_use_id === id);
    if (result?.type === "tool_result" && typeof result.content === "string") return result.content;
  }
  return null;
}

/** The user's message of this request: the last text of its last turn with text (the context
 * comes first in that turn). */
function userSentence(sent: Sent): string {
  const turn = sent.messages.findLast((m) =>
    m.role === "user" && Array.isArray(m.content) && m.content.some((b) => b.type === "text")
  );
  const texts = Array.isArray(turn?.content) ? turn.content.filter((b) => b.type === "text") : [];
  const last = texts.at(-1);
  return last?.type === "text" ? last.text : "";
}

const toolUse = (id: string, name: string, input: unknown): Reply["content"][number] => ({
  type: "tool_use",
  id,
  name,
  input,
});

/** D136: board 137's sentences drive the tools that act, so the card, the chip and the plan button
 * can be walked without a model: "2 bardak su içtim" logs two glasses, "Az önce bir elma yedim"
 * searches the list and proposes its first food for the snack, "Planım nasıl?" reads the plan
 * and adds the plan button. Null for any other sentence. */
function acting(sent: Sent): Reply | string | null {
  if (sent.tool_choice?.type === "none") return null; // the round after the last: no tool
  const say = SAY[languageOf(sent)];
  const said = userSentence(sent).toLocaleLowerCase("tr");
  const water = say.waterWords.exec(said);
  if (water) {
    const result = toolResult(sent, "toolu_stub_water");
    if (result === null) {
      return {
        content: [
          toolUse("toolu_stub_water", "log_water", { glasses: Number(water[1] ?? water[2]) }),
        ],
        stop_reason: "tool_use",
      };
    }
    const day = JSON.parse(result) as { today_glasses?: number; goal_glasses?: number };
    if (day.today_glasses === undefined) return say.waterFailed;
    const left = day.goal_glasses! - day.today_glasses;
    return left > 0 ? say.water(left) : say.waterDone;
  }
  if (said.includes(say.appleWords)) {
    const found = toolResult(sent, "toolu_stub_search");
    if (found === null) {
      return {
        content: [toolUse("toolu_stub_search", "search_foods", { query: "elma" })],
        stop_reason: "tool_use",
      };
    }
    const proposed = toolResult(sent, "toolu_stub_propose");
    if (proposed === null) {
      const food = (JSON.parse(found) as { food_id: string }[])[0];
      if (!food) return say.notFound;
      return {
        content: [
          toolUse("toolu_stub_propose", "propose_meal", {
            slot: "snack",
            items: [{ food_id: food.food_id, portions: 1 }],
          }),
        ],
        stop_reason: "tool_use",
      };
    }
    return proposed.startsWith("{") ? say.addApple : say.notProposed;
  }
  if (said.includes(say.planWords)) {
    const plan = toolResult(sent, "toolu_stub_plan");
    if (plan === null) {
      return {
        content: [
          toolUse("toolu_stub_plan", "plan_options", {}),
          toolUse("toolu_stub_plan_action", "suggest_action", { action: "open_plan" }),
        ],
        stop_reason: "tool_use",
      };
    }
    const { current } = JSON.parse(plan) as { current: { name: string; target_kcal: number } };
    return say.plan(current.name, current.target_kcal);
  }
  return null;
}

/** D37: a short answer (or, for board 137's sentences, the tools that act); one tool round
 * (meal_budget and suggest_action) and an answer with the budget the tool returned and a button;
 * a refusal before any text. */
const CHAT_CASES: Record<string, (sent: Sent) => Reply | string> = {
  plain: (sent) => acting(sent) ?? SAY[languageOf(sent)].plain,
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
    const say = SAY[languageOf(sent)];
    return kcal === undefined ? say.noBudget : say.budget(kcal);
  },
  // The tools a sentence calls run first, then the model refuses: a failure after a write (f79).
  refuse: (sent) => {
    const first = acting(sent);
    return typeof first === "object" && first?.stop_reason === "tool_use"
      ? first
      : { content: [], stop_reason: "refusal" };
  },
};

/** Board 51's sentence, "Öğlen bir kase mercimek çorbası ve yarım ekmek yedim": two foods of the
 * list (yarım ekmek is the list's half loaf) and lunch, which the words name. The server takes
 * the list's values. */
export const TEXT_VOICE: TextAnalysis = {
  items: [
    {
      name: "Mercimek çorbası",
      food_id: "mercimek_corbasi",
      portion_label: "1 kase, yaklaşık 250 g",
      grams: 250,
      category: "mixed",
      kcal: 150,
      protein_g: 8,
      carbs_g: 23,
      fat_g: 3.5,
      fiber_g: 4,
      sugar_g: 1.5,
      sodium_mg: 500,
      confidence: 0.9,
    },
    {
      name: "Yarım ekmek",
      food_id: "yarim_ekmek",
      portion_label: "yarım ekmek, yaklaşık 125 g",
      grams: 125,
      category: "bread",
      kcal: 330,
      protein_g: 11,
      carbs_g: 62,
      fat_g: 4,
      fiber_g: 3.5,
      sugar_g: 7,
      sodium_mg: 610,
      confidence: 0.8,
    },
  ],
  slot: "lunch",
};

/** Board 101's search, "kumru": a dish the list does not have, the model's estimate. */
export const TEXT_KUMRU: TextAnalysis = {
  items: [{
    name: "Kumru",
    food_id: null,
    portion_label: "1 adet, yaklaşık 230 g",
    grams: 230,
    category: "grain",
    kcal: 580,
    protein_g: 26,
    carbs_g: 55,
    fat_g: 28,
    fiber_g: 3,
    sugar_g: 5,
    sodium_mg: 1450,
    confidence: 0.6,
  }],
  slot: null,
};

/** A wafer's label: per 100 g, a 50 g package. */
export const LABEL_GOFRET: LabelReading = {
  quality: "ok",
  name: "Fındıklı gofret",
  category: "sweet",
  per_g: 100,
  package_g: 50,
  kcal: 540,
  protein_g: 7,
  carbs_g: 58,
  sugar_g: 35,
  fat_g: 31,
  fiber_g: 2.5,
  salt_g: 0.3,
};

/** The cases of the text and label kinds by x-stub-case; the first of each is the default. */
const TEXT_CASES: Record<string, TextAnalysis> = {
  voice: TEXT_VOICE,
  kumru: TEXT_KUMRU,
  not_food: { items: [], slot: null },
};
const LABEL_CASES: Record<string, LabelReading> = {
  label: LABEL_GOFRET,
  no_label: { ...LABEL_GOFRET, quality: "no_label", name: "", package_g: null },
};

/** True when the stub answers instead of the real model. */
function stubbing(): boolean {
  return Deno.env.get("AI_STUB") === "1" && !Deno.env.get("ANTHROPIC_API_KEY") &&
    !Deno.env.get("OPENROUTER_API_KEY");
}

/** The plate stub case of this request, or null when the real model answers. */
export function stubCase(req: Request): string | null {
  if (!stubbing()) return null;
  const name = req.headers.get("x-stub-case") ?? "reference";
  return name in CASES ? name : "reference";
}

/** The stub client of a meal-advice kind for this request (plate: reference, dark, question;
 * text: voice, kumru, not_food; label: label, no_label; an unknown case is the kind's first), or
 * undefined for the real one. */
export function stubFor(
  req: Request,
  route: "plate" | "text" | "label" = "plate",
): Client | undefined {
  if (route === "plate") {
    const name = stubCase(req);
    return name === null ? undefined : fakeClient(CASES[name]!);
  }
  if (!stubbing()) return undefined;
  const cases: Record<string, unknown> = route === "text" ? TEXT_CASES : LABEL_CASES;
  const answer = cases[req.headers.get("x-stub-case") ?? ""] ?? Object.values(cases)[0];
  return fakeClient(() => answer);
}

// The barcode lookup (D59) ---------------------------------------------------------------------

/** The codes of the canned products: a Turkish product Open Food Facts knows (the ayran of board
 * 46) and one nobody knows. Not real products' codes, with valid EAN-13 check digits. */
export const STUB_BARCODES = { known: "8690000000012", unknown: "8690000000029" } as const;

/** Board 46: ayran, 300 ml, 112 kcal, protein 5 g, carbohydrate 8 g, fat 7 g. */
const STUB_PRODUCTS: Record<string, unknown> = {
  [STUB_BARCODES.known]: {
    product_name: "Ayran",
    brands: "[MARKA]",
    quantity: "300 ml şişe",
    product_quantity: 300,
    categories_tags: ["en:dairies", "en:fermented-milk-products", "en:beverages", "en:ayran"],
    nutriments: {
      "energy-kcal_100g": 37.33,
      proteins_100g: 1.67,
      carbohydrates_100g: 2.67,
      sugars_100g: 2.67,
      fat_100g: 2.33,
      salt_100g: 0.25,
    },
  },
};

/** A fetch that answers Open Food Facts product requests from STUB_PRODUCTS, as its API v2 does
 * (404 with status 0 for a code it does not know), or undefined when the real one is used. */
export function productStubFetch(): typeof fetch | undefined {
  if (!stubbing()) return undefined;
  return (input) => {
    const code = /\/product\/(\d+)\.json/.exec(String(input))?.[1] ?? "";
    const product = STUB_PRODUCTS[code];
    return Promise.resolve(
      product
        ? Response.json({ code, product, status: 1, status_verbose: "product found" })
        : Response.json({ code, status: 0, status_verbose: "product not found" }, { status: 404 }),
    );
  };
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

// The menu (D48) -------------------------------------------------------------------------------

/** A canned menu meal: foods of the list by slug with their grams, the main dish first. */
interface CannedMeal {
  title: string;
  note: string;
  items: readonly (readonly [slug: string, grams: number])[];
}
type CannedDay = Record<"breakfast" | "lunch" | "snack" | "dinner" | "evening_snack", CannedMeal>;

const m = (title: string, note: string, ...items: [string, number][]): CannedMeal => ({
  title,
  note,
  items,
});

// Week A. Each meal is within 3% of its share of 2,050 kcal (rules.ts dayPlan) and carries at least
// 90% of its share of 140 g protein, so a day stays valid whichever meals of A and B it mixes, and
// whatever part of it was eaten already (menuCheck.test).
const A = {
  b1: m(
    "Menemen, çökelek, tam buğday ekmeği",
    "Menemeni az yağla pişir; domatesi bol tut.",
    ["menemen", 220],
    ["cokelek", 100],
    ["tam_bugday_ekmegi", 40],
    ["domates_salatalik", 150],
    ["cay", 100],
  ),
  b2: m(
    "Haşlanmış yumurta, beyaz peynir, ekmek",
    "Yumurtayı katı haşla; ekmeği kızartmadan ye.",
    ["haslanmis_yumurta", 100],
    ["beyaz_peynir", 40],
    ["tam_bugday_ekmegi", 56],
    ["domates_salatalik", 150],
    ["yesil_zeytin", 20],
    ["cokelek", 50],
  ),
  b3: m(
    "Peynirli omlet, ekmek, domates",
    "Omleti yapışmaz tavada, bir tatlı kaşığı tereyağıyla pişir.",
    ["peynirli_omlet", 140],
    ["tam_bugday_ekmegi", 56],
    ["domates_salatalik", 150],
    ["cokelek", 50],
  ),
  b4: m(
    "Çılbır, ekmek, domates",
    "Yoğurdu oda sıcaklığında tut; tereyağını az kullan.",
    ["cilbir", 240],
    ["tam_bugday_ekmegi", 56],
    ["domates_salatalik", 150],
    ["cokelek", 50],
  ),
  l1: m(
    "Mercimek çorbası, ızgara tavuk, bulgur",
    "Tavuğu ızgarada pişir; çorbaya limon sık.",
    ["izgara_tavuk", 130],
    ["mercimek_corbasi", 250],
    ["bulgur_pilavi", 150],
    ["coban_salata", 100],
  ),
  l2: m(
    "Tas kebabı, bulgur pilavı, cacık",
    "Kebabın yağını üstünden al; pilavı tabağın küçük bir köşesine koy.",
    ["tas_kebabi", 250],
    ["bulgur_pilavi", 165],
    ["cacik", 200],
    ["tam_bugday_ekmegi", 28],
  ),
  l3: m(
    "Izgara hindi, sebze çorbası, pilav",
    "Hindiyi baharatla marine edip ızgarada pişir.",
    ["izgara_hindi", 130],
    ["sebze_corbasi", 250],
    ["pirinc_pilavi", 100],
    ["ayran", 200],
    ["mevsim_salata", 90],
  ),
  l4: m(
    "Et sote, bulgur pilavı, yoğurt",
    "Eti kendi suyunda pişir, yağ ekleme.",
    ["et_sote", 250],
    ["bulgur_pilavi", 150],
    ["yarim_yagli_yogurt", 200],
    ["domates_salatalik", 150],
  ),
  d1: m(
    "Izgara köfte, haşlanmış sebze, yoğurt",
    "Köfteyi yağsız tavada ya da ızgarada pişir.",
    ["izgara_kofte", 140],
    ["yarim_yagli_yogurt", 200],
    ["haslanmis_sebze", 150],
    ["tam_bugday_ekmegi", 28],
  ),
  d2: m(
    "Tavuk sote, bulgur pilavı, yoğurt",
    "Sebzeyi bol, yağı az tut.",
    ["tavuk_sote", 300],
    ["bulgur_pilavi", 120],
    ["yarim_yagli_yogurt", 150],
    ["mevsim_salata", 120],
  ),
  d3: m(
    "Kavurma, haşlanmış patates, cacık",
    "Kavurmayı ısıtırken yağ ekleme.",
    ["kavurma", 130],
    ["haslanmis_patates", 150],
    ["cacik", 200],
    ["yesil_salata", 120],
    ["tam_bugday_ekmegi", 28],
  ),
  d4: m(
    "Et sote, pilav, yoğurt",
    "Pilavı az tereyağıyla pişir.",
    ["et_sote", 250],
    ["pirinc_pilavi", 130],
    ["yarim_yagli_yogurt", 150],
    ["coban_salata", 100],
  ),
  s1: m("Yoğurt, ceviz", "Cevizi yoğurdun üstüne kır.", ["yarim_yagli_yogurt", 200], ["ceviz", 8]),
  s2: m("Süzme yoğurt, mandalina", "Yoğurda tarçın serpebilirsin.", ["suzme_yogurt", 130], [
    "mandalina",
    100,
  ]),
  e1: m("Yoğurt, kivi", "Kiviyi doğrayıp yoğurda kat.", ["yarim_yagli_yogurt", 150], ["kivi", 40]),
  e2: m("Kefir, kivi", "Kefiri soğuk iç.", ["kefir", 220], ["kivi", 20]),
};

// Week B: no main dish of A's main meals, the same shares.
const B = {
  b1: m(
    "Sahanda yumurta, lor peyniri, ekmek",
    "Yumurtayı az tereyağıyla, kapağı kapalı pişir.",
    ["sahanda_yumurta", 110],
    ["lor_peyniri", 80],
    ["tam_bugday_ekmegi", 56],
    ["domates_salatalik", 150],
    ["cay", 100],
  ),
  b2: m(
    "Omlet, beyaz peynir, ekmek",
    "Omleti yapışmaz tavada pişir.",
    ["omlet", 120],
    ["beyaz_peynir", 30],
    ["tam_bugday_ekmegi", 56],
    ["domates_salatalik", 150],
    ["cokelek", 50],
  ),
  b3: m(
    "Yumurtalı ıspanak, süzme yoğurt, ekmek",
    "Ispanağı kendi suyunda söndür, yumurtayı en son kır.",
    ["yumurtali_ispanak", 220],
    ["suzme_yogurt", 100],
    ["tam_bugday_ekmegi", 56],
    ["cokelek", 50],
  ),
  b4: m(
    "Pastırmalı yumurta, ekmek, peynir",
    "Pastırmayı tavaya yağsız koy; kendi yağı yeter.",
    ["pastirmali_yumurta", 135],
    ["tam_bugday_ekmegi", 56],
    ["domates_salatalik", 150],
    ["cokelek", 50],
    ["beyaz_peynir", 20],
  ),
  l1: m(
    "Izgara biftek, ezogelin çorbası, bulgur",
    "Bifteği yüksek ateşte kısa pişir.",
    ["izgara_biftek", 150],
    ["bulgur_pilavi", 150],
    ["ezogelin_corbasi", 250],
  ),
  l2: m(
    "Tavuk şiş, bulgur pilavı, ayran",
    "Şişi yoğurtlu marinatla ızgarada pişir.",
    ["tavuk_sis", 150],
    ["bulgur_pilavi", 180],
    ["ayran", 200],
    ["coban_salata", 100],
  ),
  l3: m(
    "Kuzu tandır, pilav, cacık",
    "Tandırın yağlı kısımlarını ayır.",
    ["kuzu_tandir", 150],
    ["pirinc_pilavi", 130],
    ["cacik", 200],
  ),
  l4: m(
    "Tavuklu salata, mercimek çorbası, ayran",
    "Salataya zeytinyağını ölçerek koy.",
    ["tavuklu_salata", 350],
    ["mercimek_corbasi", 250],
    ["tam_bugday_ekmegi", 28],
    ["ayran", 200],
    ["domates_salatalik", 150],
  ),
  d1: m(
    "Kuzu şiş, bulgur pilavı, cacık",
    "Şişleri ızgarada çevirerek pişir.",
    ["kuzu_sis", 150],
    ["bulgur_pilavi", 150],
    ["cacik", 200],
    ["yesil_salata", 60],
    ["tam_bugday_ekmegi", 28],
  ),
  d2: m(
    "Et döner, pilav, yoğurt",
    "Döneri evde fırında ince dilimleyerek hazırla.",
    ["et_doner", 130],
    ["pirinc_pilavi", 100],
    ["yarim_yagli_yogurt", 150],
    ["mevsim_salata", 120],
  ),
  d3: m(
    "Fırında tavuk but, haşlanmış sebze, yoğurt",
    "Butun derisini pişirmeden önce çıkar.",
    ["firinda_tavuk_but", 150],
    ["haslanmis_sebze", 200],
    ["yarim_yagli_yogurt", 150],
    ["tam_bugday_ekmegi", 20],
  ),
  d4: m(
    "Tavuklu salata, sebze çorbası, yoğurt",
    "Çorbayı tereyağsız pişir.",
    ["tavuklu_salata", 350],
    ["sebze_corbasi", 250],
    ["tam_bugday_ekmegi", 56],
    ["yarim_yagli_yogurt", 150],
  ),
  s1: m("Kefir, kabak çekirdeği", "Çekirdeği tuzsuz seç.", ["kefir", 200], ["kabak_cekirdegi", 15]),
  s2: m("Çökelek, elma", "Çökeleğe kekik ekleyebilirsin.", ["cokelek", 110], ["elma", 170]),
  e1: m("Süt, kivi", "Sütü ılık iç.", ["yarim_yagli_sut", 220], ["kivi", 20]),
  e2: m("Yoğurt, mandalina", "Mandalinayı yoğurtla ye.", ["yarim_yagli_yogurt", 150], [
    "mandalina",
    50,
  ]),
};

const day = (
  breakfast: CannedMeal,
  lunch: CannedMeal,
  snack: CannedMeal,
  dinner: CannedMeal,
  evening_snack: CannedMeal,
): CannedDay => ({ breakfast, lunch, snack, dinner, evening_snack });

/** The two canned weeks, Monday to Sunday. Every main dish of A's main meals appears at most
 * twice, and none of them in B, so a change from one to the other replaces all of them. */
export const STUB_WEEKS: { A: readonly CannedDay[]; B: readonly CannedDay[] } = {
  A: [
    day(A.b1, A.l1, A.s1, A.d1, A.e1),
    day(A.b2, A.l2, A.s2, A.d2, A.e2),
    day(A.b3, A.l3, A.s1, A.d3, A.e1),
    day(A.b1, A.l1, A.s2, A.d1, A.e2),
    day(A.b2, A.l2, A.s1, A.d2, A.e1),
    day(A.b3, A.l3, A.s2, A.d3, A.e2),
    day(A.b4, A.l4, A.s1, A.d4, A.e1),
  ],
  B: [
    day(B.b1, B.l1, B.s1, B.d1, B.e1),
    day(B.b2, B.l2, B.s2, B.d2, B.e2),
    day(B.b3, B.l3, B.s1, B.d3, B.e1),
    day(B.b1, B.l1, B.s2, B.d1, B.e2),
    day(B.b2, B.l2, B.s1, B.d2, B.e1),
    day(B.b3, B.l3, B.s2, B.d3, B.e2),
    day(B.b4, B.l4, B.s1, B.d4, B.e1),
  ],
};

const MAIN_SLOTS: readonly string[] = PARAMS.mainMeals;

/** The calories each canned meal was made for: its share of the reference user's 2,050 kcal. */
const CANNED_KCAL = dayPlan(2050, false);

/** The canned meal that stands for each slot. A fasting day (D78) takes the day's breakfast for
 * sahur, its lunch (soup first) for iftar and its afternoon snack for the evening snack, aimed at
 * the larger Ramadan calories; their foods are served there by rules.ts servedIn. */
const CANNED_SLOT = (slot: MealSlot, ramadan: boolean): keyof CannedDay =>
  slot === "sahur"
    ? "breakfast"
    : slot === "iftar"
    ? "lunch"
    : ramadan && slot === "evening_snack"
    ? "snack"
    : slot as keyof CannedDay;

/** What the stub knows of a food, from the food list lines of the request (prompts/menu.ts). */
export interface StubFood {
  contains: readonly string[];
  kcalPerGram: number;
}

/** The foods of the `id|name|portion|kcal|protein_g|slots|contains|months|sodium_mg` lines. */
export function stubFoods(lines: string): Map<string, StubFood> {
  return new Map(
    lines.split("\n").map((line) => line.split("|")).filter((cells) => cells.length === 9)
      .flatMap((cells) => {
        const grams = /\((\d+(?:[.,]\d+)?) ?(?:g|ml)\)/.exec(cells[2]!)?.[1];
        if (!grams) return [];
        const contains = cells[6] === "-" ? [] : cells[6]!.split(" ");
        return [[cells[0]!, {
          contains,
          kcalPerGram: Number(cells[3]) / Number(grams.replace(",", ".")),
        }]];
      }),
  );
}

/**
 * The grams of a canned meal aimed at `kcal`, as a model would: unchanged within 5% of the meal's
 * calories; smaller by shrinking the side items and keeping the main dish (the first item) whole,
 * so the meal keeps its protein at a lower plan's calories; otherwise every portion in
 * proportion (a day already partly eaten, a larger plan). Without the foods' calories the meal
 * counts as what it was made for.
 */
function aimed(
  meal: CannedMeal,
  kcal: number,
  madeFor: number,
  foods: ReadonlyMap<string, StubFood>,
): number[] {
  const kcalOf = ([slug, grams]: readonly [string, number]) =>
    (foods.get(slug)?.kcalPerGram ?? NaN) * grams;
  const total = meal.items.reduce((sum, item) => sum + kcalOf(item), 0);
  const now = Number.isNaN(total) ? madeFor : total;
  const factor = kcal / now;
  const round = (grams: number) => Math.max(1, Math.round(grams));
  if (Math.abs(factor - 1) <= 0.05) return meal.items.map(([, grams]) => grams);
  const main = kcalOf(meal.items[0]!);
  const sides = (kcal - main) / (now - main);
  if (factor < 1 && sides >= 0.3 && sides <= 1) {
    return meal.items.map(([, grams], i) => (i === 0 ? grams : round(grams * sides)));
  }
  return meal.items.map(([, grams]) => round(grams * factor));
}

/**
 * The canned reply to a menu request: for each meal to fill, the meal of its weekday and slot from
 * week A or B, then from the following days, choosing the first whose main dish is neither in
 * previous_main_dishes nor in avoid and has not been the main dish of two main meals yet (kept
 * meals counted) and that has no food the user excludes (`contains`: each food's exclusions, read
 * from the food list the request carries; the two weeks can meet seafood and nuts, not the
 * others). A first menu is A, a change of A is B, a change of B is A again. Each meal is aimed at
 * the calories asked for (`aimed`). The items name their food by slug and carry no numbers: the
 * menu function takes every number from the list.
 */
export function cannedMenu(
  p: MenuPrompt,
  foods: ReadonlyMap<string, StubFood> = new Map(),
): WeekMenu {
  const skip = new Set([...p.previous_main_dishes, ...p.avoid]);
  const excluded = (meal: CannedMeal) =>
    meal.items.some(([slug]) => foods.get(slug)?.contains.some((c) => p.exclusions.includes(c)));
  const used = new Map<string, number>();
  for (const k of p.kept) {
    if (MAIN_SLOTS.includes(k.slot)) used.set(k.main_dish, (used.get(k.main_dish) ?? 0) + 1);
  }
  const days = new Map<string, WeekMenu["days"][number]["meals"]>();
  for (const target of p.meals_to_fill) {
    const slot = CANNED_SLOT(target.slot, p.ramadan ?? false);
    const weekday = daysBetween(mondayOf(target.date), target.date);
    const candidates = [0, 1, 2, 3, 4, 5, 6].flatMap((i) => {
      const d = (weekday + i) % 7;
      return [STUB_WEEKS.A[d]![slot], STUB_WEEKS.B[d]![slot]];
    });
    const main = (meal: CannedMeal) => meal.items[0]![0];
    const isMain = MAIN_SLOTS.includes(target.slot);
    const meal = candidates.find((c) =>
      !skip.has(main(c)) && !excluded(c) && (!isMain || (used.get(main(c)) ?? 0) < 2)
    ) ?? candidates[0]!;
    if (isMain) {
      used.set(main(meal), (used.get(main(meal)) ?? 0) + 1);
    }
    const grams = aimed(meal, target.kcal, CANNED_KCAL[slot]!, foods);
    const list = days.get(target.date) ?? [];
    list.push({
      slot: target.slot,
      title: meal.title,
      note: meal.note,
      items: meal.items.map(([slug], i) => ({
        food_id: slug,
        name: slug,
        portion_label: "",
        grams: grams[i]!,
        kcal: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
      })),
    });
    days.set(target.date, list);
  }
  return { days: [...days].map(([date, meals]) => ({ date, meals })) };
}

/** The menu stub client (cannedMenu for the request in the user message), or undefined for the
 * real one. */
export function menuStubFor(): Client | undefined {
  if (!stubbing()) return undefined;
  return fakeClient((sent) => {
    const prompt = promptOf(sent.messages[0]!);
    if (!prompt) throw new Error("menu stub: no <menu_request> in the message");
    // Each food's exclusions and calories, from the food list lines of system block 2.
    return cannedMenu(prompt, stubFoods(sent.system[1]?.text ?? ""));
  });
}
