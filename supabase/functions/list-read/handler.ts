// POST list-read (D143, D152; contracts/api.md): a photo of the dietitian's list is read by the
// model (route `list`, free model or the stub; it only transcribes), then every line is matched to
// a food and counted in code (dietitianList.ts). The list is stored with status `read` for the
// check screen (board 172); the photo is not kept. `line` re-reads one line the user corrected
// (board 173) without a model call.

import { z } from "zod";
import { type Client, structured } from "../_shared/claude.ts";
import { dayRange, parseLine, resolveItem, resolveList } from "../_shared/dietitianList.ts";
import { admin, checkConsent, checkDailyCap, handle, HttpError, json } from "../_shared/guard.ts";
import { LIST_SYSTEM, listFoods, ListReading, listStubFor } from "../_shared/listRoute.ts";
import { SYSTEM } from "../_shared/prompts/system.ts";

/** A photo of at most about 5 MB, as meal-advice. */
const MAX_IMAGE_BASE64 = 7_000_000;
/** List photos a user may have read in a rolling 24 hours. Provisional: it belongs in
 * config.dailyCaps (config.ts), which this package does not own. */
export const LIST_READS_PER_DAY = 5;

const Body = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("photo"),
    image: z.object({
      media_type: z.literal("image/jpeg"),
      data: z.base64().max(MAX_IMAGE_BASE64),
    }),
  }),
  z.object({ kind: z.literal("line"), text: z.string().trim().min(1).max(160) }),
]);

/** The function with the model client of `clientFor` (the stub, or the real one when it returns
 * undefined); tests pass their own. */
export function createHandler(clientFor: (req: Request) => Client | undefined = listStubFor) {
  return handle({ auth: "user", body: Body }, async ({ req, body, userId, localDate }) => {
    // No subscription check: the list is read during the onboarding (D143). Consent and the
    // daily cap as for every model call.
    await checkConsent(userId);
    const foods = await listFoods();

    if (body.kind === "line") return json({ item: resolveItem(parseLine(body.text), foods) });

    await checkDailyCap(userId, "list", LIST_READS_PER_DAY);
    const reading = await structured({
      userId,
      localDate,
      route: "list",
      system: { shared: SYSTEM, route: LIST_SYSTEM },
      messages: [{
        role: "user",
        content: [{
          type: "image",
          source: { type: "base64", media_type: "image/jpeg", data: body.image.data },
        }],
      }],
      schema: ListReading,
    }, clientFor(req));
    if (reading.quality === "dark" || reading.quality === "blurry") {
      throw new HttpError("unreadable", `photo quality: ${reading.quality}`);
    }
    if (reading.quality === "not_a_list" || reading.slots.length === 0) {
      throw new HttpError("unreadable", "no diet list in the photo");
    }

    const slots = resolveList(reading.slots, foods);
    const { data, error } = await admin().from("dietitian_lists")
      .insert({ user_id: userId, week: reading.week, slots, notes: reading.notes })
      .select("id").single();
    if (error) throw error;
    const lines = slots.flatMap((s) => s.options.flatMap((o) => o.items));
    return json({
      id: data.id,
      week: reading.week,
      notes: reading.notes,
      slots,
      day_kcal: dayRange(slots),
      to_check: lines.filter((i) => i.status !== "ok").length,
    });
  });
}

export const handler = createHandler();
