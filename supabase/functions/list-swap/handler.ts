// POST list-swap (D152; contracts/api.md, board 175): for one line of the user's dietitian's list,
// up to five foods of the same exchange group and slot within 10 % of its energy (dietitianList.ts
// swaps). The line's calories are recomputed from its food here, not taken from the stored list.
// No model call. The app stores the chosen swap in list_swaps.

import { z } from "zod";
import { listFoodIds, type ListItem, type ListSlot, swaps } from "../_shared/dietitianList.ts";
import { admin, handle, HttpError, json } from "../_shared/guard.ts";
import { listFoods } from "../_shared/listRoute.ts";

const Body = z.object({
  list_id: z.uuid(),
  slot: z.int().min(0),
  option: z.int().min(0),
  item: z.int().min(0),
});

export const handler = handle({ auth: "user", body: Body }, async ({ body, userId }) => {
  const db = admin();
  const [list, profile, foods] = await Promise.all([
    db.from("dietitian_lists").select("slots").eq("id", body.list_id).eq("user_id", userId)
      .neq("status", "replaced").maybeSingle(),
    db.from("profiles").select("exclusions, health_conditions").eq("id", userId).maybeSingle(),
    listFoods(),
  ]);
  if (list.error) throw list.error;
  if (profile.error) throw profile.error;
  const slots = list.data?.slots as ListSlot[] | undefined;
  const slot = slots?.[body.slot];
  const stored: ListItem | undefined = slot?.options?.[body.option]?.items?.[body.item];
  if (!slots || !slot || !stored) throw new HttpError("not_found", "no such line on the list");

  const food = foods.find((f) => f.id === stored.food_id);
  const multiple = stored.multiple;
  const item: ListItem = food && stored.status === "ok" && typeof multiple === "number"
    ? {
      ...stored,
      group: food.exchange_group ?? "none",
      kcal: Math.round(food.kcal * multiple),
    }
    : { ...stored, status: stored.status === "ok" ? "no_food" : stored.status };
  return json({
    item: { food_id: item.food_id, group: item.group, kcal: item.kcal },
    swaps: swaps(
      item,
      slot.kind,
      foods,
      profile.data?.exclusions ?? [],
      listFoodIds(slots),
      profile.data?.health_conditions ?? [],
    ),
  });
});
