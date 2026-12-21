// The two ways the server calls Claude (contracts/agent.md, Routes): a reply in a fixed shape
// (structured output, routes plate, text, label, menu and review) and the chat stream with tools.
// Both build the request the same way: the route's parameters from models.ts, the two cached
// system blocks of "Prompt layout and caching", then the messages. Both check `stop_reason`
// before reading the reply and write exactly one ai_calls row per model call, also when the call
// fails. The Anthropic client is a parameter so that tests pass a stub (decisions.md D7).

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { env } from "./config.ts";
import { admin, HttpError } from "./guard.ts";
import { forUser, type Route, type RouteConfig, ROUTES, tierOf } from "./models.ts";

type Beta = typeof Anthropic.Beta.prototype;

/** The part of the SDK client used here; the real client is the default. */
export interface Client {
  beta: { messages: Pick<Beta["messages"], "parse" | "stream"> };
}

let openrouterClient: Anthropic | undefined;
let anthropicClient: Anthropic | undefined;
/** `provider/model` ids go through OpenRouter, which takes Anthropic's Messages format at its own
 * base URL with the key as a bearer token (decisions.md D119); a bare `claude-...` id goes to
 * Anthropic. */
function anthropic(model: string): Client {
  if (model.includes("/")) {
    return openrouterClient ??= new Anthropic({
      apiKey: null,
      authToken: env("OPENROUTER_API_KEY"),
      baseURL: "https://openrouter.ai/api",
    });
  }
  return anthropicClient ??= new Anthropic({ apiKey: env("ANTHROPIC_API_KEY") });
}

let readFailureLogged = false;
/** The route's configuration for this user, chosen on every call: one read of the route's
 * ai_models row and one of `subscription_access` (D120, D122). The row's `model` is for a user
 * with access (active or grace), its `model_unpaid` for anyone else; models.ts guards both. A
 * failed read is the default. */
export async function routeConfig(
  route: Route,
  userId: string,
  db: Pick<ReturnType<typeof admin>, "from" | "rpc"> = admin(),
): Promise<RouteConfig> {
  const tier = tierOf(Deno.env.get("AI_TIER")); // throws on a wrong value, before any read
  const [row, access] = await Promise.all([
    db.from("ai_models").select("model, model_unpaid").eq("route", route).maybeSingle(),
    db.rpc("subscription_access", { p_user_id: userId }),
  ]);
  for (const { error } of [row, access]) {
    if (error && !readFailureLogged) {
      readFailureLogged = true;
      console.warn(`ai_models or subscription_access could not be read: ${error.message}`);
    }
  }
  // A failed access read is no access: the cheaper model, never the dearer by mistake.
  const paying = access.data === "active" || access.data === "grace";
  const { config, refused } = forUser(
    route,
    ROUTES[route],
    row.data,
    paying,
    tier,
    Boolean(Deno.env.get("OPENROUTER_API_KEY")),
    Boolean(Deno.env.get("ANTHROPIC_API_KEY")),
  );
  if (refused) console.warn(`ai_models: ${refused}`);
  return config;
}

/** System block 1 (the dietitian, shared by all routes) and block 2 (the route's task and food
 * list). Both are cached, so neither may contain anything that changes per request. */
export interface SystemBlocks {
  shared: string;
  route: string;
}

/** Who the call is for: the ai_calls row and the daily cap use them. */
export interface CallFor {
  userId: string;
  /** The user's local date (guard.ts `localDateOf`). */
  localDate: string;
}

function request(
  config: RouteConfig,
  system: SystemBlocks,
  messages: Anthropic.Beta.BetaMessageParam[],
) {
  const { model, effort, max_tokens, fallbacks, betas, provider } = config;
  return {
    model,
    max_tokens,
    ...(fallbacks ? { fallbacks } : {}),
    ...(betas ? { betas: [...betas] } : {}),
    ...(provider ? { provider } : {}),
    output_config: { effort },
    system: [
      { type: "text" as const, text: system.shared, cache_control: { type: "ephemeral" as const } },
      { type: "text" as const, text: system.route, cache_control: { type: "ephemeral" as const } },
    ],
    messages,
  };
}

/** Sends one request, writes its ai_calls row and returns the message, or throws
 * `ai_unavailable` when the request failed, stopped on `refusal` or `max_tokens`, or `valid`
 * rejects it. The token counts are those of `usage`: uncached input, output, cache reads and
 * cache writes, each in its own column. */
async function send<M extends Anthropic.Beta.BetaMessage>(
  route: Route,
  config: RouteConfig,
  who: CallFor,
  run: () => Promise<M>,
  valid: (message: M) => boolean = () => true,
): Promise<M> {
  const started = performance.now();
  let message: M | undefined;
  let failure: string | null = null;
  try {
    message = await run();
    if (message.stop_reason === "refusal" || message.stop_reason === "max_tokens") {
      failure = `stop_reason ${message.stop_reason}`;
    } else if (!valid(message)) {
      failure = "reply does not match the schema";
    }
  } catch (err) {
    console.error(err);
    failure = `request failed: ${err instanceof Error ? err.name : "unknown"}`;
  }
  const usage = message?.usage;
  const { error } = await admin().from("ai_calls").insert({
    user_id: who.userId,
    route,
    model: message?.model ?? config.model,
    input_tokens: usage?.input_tokens ?? 0,
    output_tokens: usage?.output_tokens ?? 0,
    cache_read_tokens: usage?.cache_read_input_tokens ?? 0,
    cache_write_tokens: usage?.cache_creation_input_tokens ?? 0,
    latency_ms: Math.round(performance.now() - started),
    ok: failure === null,
    local_date: who.localDate,
  });
  if (error) throw error;
  if (failure !== null || message === undefined) {
    throw new HttpError("ai_unavailable", `${route}: ${failure}`);
  }
  return message;
}

/**
 * A reply in the shape of `schema` (schemas.ts). The SDK validates the reply against the whole
 * schema, limits the API cannot express included; a reply that fails, or has no text, leaves
 * `parsed_output` null, which is `ai_unavailable` like a refusal.
 */
export async function structured<S extends z.ZodType>(
  call: CallFor & {
    route: Exclude<Route, "chat">;
    system: SystemBlocks;
    messages: Anthropic.Beta.BetaMessageParam[];
    schema: S;
  },
  client?: Client,
): Promise<z.output<S>> {
  // A client passed in is a stub or a test's: the route's default, no table read (D120).
  const config = client ? ROUTES[call.route] : await routeConfig(call.route, call.userId);
  const api = client ?? anthropic(config.model);
  const format = betaZodOutputFormat(call.schema);
  // The SDK throws when a reply does not parse; null instead keeps the usage for the row.
  const lenient = {
    ...format,
    parse: (text: string): z.output<S> | null => {
      try {
        return format.parse(text);
      } catch {
        return null;
      }
    },
  };
  const base = request(config, call.system, call.messages);
  const params = { ...base, output_config: { ...base.output_config, format: lenient } };
  const message = await send(
    call.route,
    config,
    call,
    () =>
      config.stream
        ? api.beta.messages.stream(params).finalMessage()
        : api.beta.messages.parse(params),
    (m) => m.parsed_output !== null,
  );
  return message.parsed_output as z.output<S>; // send has rejected a null
}

/** A chat tool: its definition (sent with `strict: true`) and what runs when the model calls it.
 * `run` validates its own input and returns the tool result as text. */
export interface ChatTool {
  definition: Anthropic.Beta.BetaTool;
  run(input: unknown): Promise<string>;
}

/** Tool rounds per user message (agent.md, chat); the call after the last round may not use a
 * tool, so the model answers with what it has. */
export const MAX_TOOL_ROUNDS = 5;

/**
 * The chat route: streams the answer through `onText` while running the model's tool calls,
 * all results of one turn in one user message. Returns the whole text passed to `onText`.
 */
export async function chat(
  call: CallFor & {
    system: SystemBlocks;
    messages: Anthropic.Beta.BetaMessageParam[];
    tools: ChatTool[];
    onText: (delta: string) => void;
  },
  client?: Client,
): Promise<string> {
  const messages = [...call.messages];
  const tools = call.tools.map((tool) => ({ ...tool.definition, strict: true }));
  let text = "";
  for (let round = 0;; round++) {
    const config = client ? ROUTES.chat : await routeConfig("chat", call.userId);
    const api = client ?? anthropic(config.model);
    const params = {
      ...request(config, call.system, messages),
      tools,
      tool_choice: { type: round < MAX_TOOL_ROUNDS ? "auto" as const : "none" as const },
    };
    // A round's text continues the previous round's: a space between them unless one is there.
    let join = text !== "" && !/\s$/.test(text);
    const message = await send("chat", config, call, () => {
      const stream = api.beta.messages.stream(params);
      stream.on("text", (part) => {
        const delta = join && !/^\s/.test(part) ? ` ${part}` : part;
        join = false;
        text += delta;
        call.onText(delta);
      });
      return stream.finalMessage();
    });
    if (message.stop_reason !== "tool_use") return text;

    messages.push({ role: "assistant", content: message.content });
    const results = await Promise.all(
      message.content.filter((block) => block.type === "tool_use").map(async (block) => {
        const tool = call.tools.find((t) => t.definition.name === block.name);
        try {
          if (!tool) throw new Error(`no tool named ${block.name}`);
          return {
            type: "tool_result" as const,
            tool_use_id: block.id,
            content: await tool.run(block.input),
          };
        } catch (err) {
          const content = err instanceof Error ? err.message : "tool failed";
          return { type: "tool_result" as const, tool_use_id: block.id, content, is_error: true };
        }
      }),
    );
    messages.push({ role: "user", content: results });
  }
}
