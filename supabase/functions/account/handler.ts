// POST account (contracts/api.md): the user's own account, called by the app with the session.
//
//   { "action": "export" }           202 { expires_at }: a JSON file of every row of the user in
//                                    the private bucket exports, its link (7 days) mailed to them
//   { "action": "delete" }           204: the user's files, then the auth user; every row cascades.
//                                    The store subscription is not touched (the app warns, FR-168)
//   { "action": "support",           202 { id }: stored in support_messages and mailed to support
//     "message": "…" }               with the account attached (FR-180)
//   { "action": "guarantee-claim" }  202 { claim }: written only when rules.ts `guarantee` is
//                                    claimable; a second claim returns the first; otherwise 400
//                                    invalid with `status` (FR-183 to FR-185)
//   { "action": "dev-purchase",      200 { subscription }: on this machine only (D66), with
//     "product": "yearly"|"monthly", DEV_PURCHASES=1: the store event a purchase would send,
//     "kind": "trial"|"purchase"|    applied by store-webhook's own applyEvent. Without the
//     "cancel"|"resume"|"expire"|    variable it is 404 like any unknown action
//     "restore" }
//
// None of these needs consent or a subscription: export and deletion stay available (FR-081),
// and a claim is honoured without argument (constitution, principle VIII).

import { z } from "zod";
import { config, type ProductId } from "../_shared/config.ts";
import { admin, checkRateLimit, handle, HttpError, json, localDateOf } from "../_shared/guard.ts";
import { addDays, dayLogs, guarantee, guaranteeStart } from "../_shared/rules.ts";
import { type Language, longDate } from "../_shared/templates.ts";
import { applyTo, claimed, type StoreEvent } from "../store-webhook/handler.ts";

/** One e-mail; `text` is plain text. */
export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/** Sends a mail and answers whether it went out. Never throws. */
export type MailSender = (mail: Mail) => Promise<boolean>;

/** No e-mail provider is chosen yet (research.md section 10; EMAIL_API_KEY in .env.example): a
 * mail is logged by its subject only and not sent. Tests pass a recorder. */
const noMail: MailSender = (mail) => {
  console.warn(`no e-mail provider: "${mail.subject}" not sent`);
  return Promise.resolve(false);
};

const DAY_MS = 86_400_000;

function throwIf(error: unknown) {
  if (error) throw error;
}

function parse<S extends z.ZodType>(schema: S, body: unknown): z.output<S> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new HttpError("invalid", z.prettifyError(parsed.error));
  return parsed.data;
}

async function emailOf(userId: string): Promise<string | undefined> {
  const { data, error } = await admin().auth.admin.getUserById(userId);
  throwIf(error);
  return data.user?.email;
}

async function languageOf(userId: string): Promise<Language> {
  const { data, error } = await admin().from("profiles").select("language").eq("id", userId)
    .maybeSingle<{ language: Language }>();
  throwIf(error);
  return data?.language ?? "tr";
}

// export -------------------------------------------------------------------------------------

const EXPORT_MAIL: Record<Language, (url: string, until: string) => Mail["text"]> = {
  tr: (url, until) =>
    `Dilim AI verilerin hazır. Dosyayı bu bağlantıdan indirebilirsin:\n\n${url}\n\n` +
    `Bağlantı ${until} tarihine kadar çalışır. Bu isteği sen yapmadıysan bize yaz.`,
  en: (url, until) =>
    `Your Dilim AI data is ready. You can download the file from this link:\n\n${url}\n\n` +
    `The link works until ${until}. If you did not ask for this, write to us.`,
  de: (url, until) =>
    `Deine Dilim-AI-Daten sind bereit. Du kannst die Datei über diesen Link herunterladen:\n\n` +
    `${url}\n\nDer Link funktioniert bis zum ${until}. Wenn du das nicht angefordert hast, ` +
    "schreib uns.",
};

const EXPORT_SUBJECT: Record<Language, string> = {
  tr: "Dilim AI: verilerin",
  en: "Dilim AI: your data",
  de: "Dilim AI: deine Daten",
};

/** FR-094: every row of the user (export_user, 0008_privacy) as one JSON file at
 * exports/<user>/<time>.json, and a signed link to it mailed to the account's address. The link
 * and the file last config.exportDays (push-jobs removes older files). */
async function exportData(userId: string, mail: MailSender): Promise<Response> {
  const db = admin();
  const now = new Date();
  const { data: tables, error } = await db.rpc("export_user", { p_user_id: userId });
  throwIf(error);
  const path = `${userId}/${now.toISOString().replace(/[:.]/g, "-")}.json`;
  const file = JSON.stringify({ exported_at: now.toISOString(), user_id: userId, tables }, null, 2);
  const upload = await db.storage.from("exports")
    .upload(path, new Blob([file], { type: "application/json" }));
  throwIf(upload.error);
  const seconds = config.exportDays * 86_400;
  const signed = await db.storage.from("exports").createSignedUrl(path, seconds);
  throwIf(signed.error);
  const expiresAt = new Date(now.getTime() + seconds * 1000);

  const [email, lang] = await Promise.all([emailOf(userId), languageOf(userId)]);
  if (email) {
    const until = longDate(await localDateOf(userId, expiresAt), lang);
    await mail({
      to: email,
      subject: EXPORT_SUBJECT[lang],
      text: EXPORT_MAIL[lang](signed.data!.signedUrl, until),
    });
  }
  return json({ expires_at: expiresAt.toISOString() }, 202);
}

// delete -------------------------------------------------------------------------------------

/** Removes every file in `bucket` under `folder`, in sub-folders too: an entry without an id is a
 * folder, which is emptied first and then no longer listed. At most 20 rounds, so that a listing
 * that never empties cannot hold the worker. */
async function removeFolder(bucket: string, folder: string, depth = 0) {
  const storage = admin().storage.from(bucket);
  for (let round = 0; round < 20 && depth < 10; round++) {
    const { data, error } = await storage.list(folder, { limit: 1000 });
    throwIf(error);
    if (!data?.length) return;
    for (const dir of data.filter((entry) => entry.id === null)) {
      await removeFolder(bucket, `${folder}/${dir.name}`, depth + 1);
    }
    const files = data.filter((entry) => entry.id !== null);
    if (files.length) {
      const removed = await storage.remove(files.map((file) => `${folder}/${file.name}`));
      throwIf(removed.error);
    }
  }
}

/** data-model.md, State changes, account deleted: stored photos and exports, then the auth user;
 * every table cascades from it. */
async function deleteAccount(userId: string): Promise<Response> {
  await removeFolder("plates", userId);
  await removeFolder("exports", userId);
  const { error } = await admin().auth.admin.deleteUser(userId);
  throwIf(error);
  return json(undefined, 204);
}

// support ------------------------------------------------------------------------------------

const Support = z.object({ message: z.string().trim().min(1).max(2000) });

async function support(
  userId: string,
  body: unknown,
  mail: MailSender,
  supportEmail: string | null,
): Promise<Response> {
  const { message } = parse(Support, body);
  const { data, error } = await admin().from("support_messages")
    .insert({ user_id: userId, body: message }).select("id").single();
  throwIf(error);
  if (supportEmail) {
    const [email, lang] = await Promise.all([emailOf(userId), languageOf(userId)]);
    await mail({
      to: supportEmail,
      subject: `Destek mesajı: ${userId}`,
      text: `Hesap: ${userId}\nE-posta: ${email ?? "-"}\nDil: ${lang}\n\n${message}`,
    });
  } else {
    console.warn("support message stored; no support address configured");
  }
  return json({ id: data!.id }, 202);
}

// guarantee-claim ----------------------------------------------------------------------------

const CLAIM = "id, created_at, started_on, amount, currency, status, resolved_at";

/** A record counts for the guarantee only when it was written within a day of the day it names
 * (created_at from the day before to the day after, UTC; a user can write any local_date, D101). */
function recordedOnTime(row: { local_date: string; created_at: string }): boolean {
  const day = Date.parse(`${row.local_date}T00:00:00Z`);
  const at = Date.parse(row.created_at);
  return at >= day - 86_400_000 && at < day + 2 * 86_400_000;
}

/**
 * FR-183 to FR-185: recomputes rules.ts `guarantee` from the user's records and writes the claim
 * only when it is claimable. Day 1 is the local date of subscriptions.started_at; the plan in
 * force and the start weight come from rules.ts guaranteeStart, the logged days from dayLogs (two
 * or more planned meals), as the app's guarantee screen computes them. The refund is the first
 * payment, so a subscription that never paid has nothing to claim. The publisher is told by mail and follows
 * store/guarantee.md; the claim itself ends the paid features (subscription_access).
 */
async function claimGuarantee(
  userId: string,
  today: string,
  mail: MailSender,
  supportEmail: string | null,
): Promise<Response> {
  const db = admin();
  const existing = await db.from("guarantee_claims").select(CLAIM).eq("user_id", userId)
    .maybeSingle();
  throwIf(existing.error);
  if (existing.data) return json({ claim: existing.data }, 202);

  const sub = await db.from("subscriptions").select("started_at, first_amount, currency")
    .eq("user_id", userId).maybeSingle();
  throwIf(sub.error);
  if (!sub.data?.started_at) {
    throw new HttpError("invalid", "no subscription to claim on", { status: null });
  }
  const startedOn = await localDateOf(userId, new Date(sub.data.started_at));
  const lastDay = addDays(startedOn, 29);

  const [plans, weighIns, meals] = await Promise.all([
    db.from("plans").select("start_date, start_weight_kg, deficit_kcal").eq("user_id", userId)
      .order("created_at") // guaranteeStart: in the order they were created
      .overrideTypes<{ start_date: string; start_weight_kg: number; deficit_kcal: number }[]>(),
    db.from("weigh_ins").select("local_date, weight_kg, created_at").eq("user_id", userId)
      .order("local_date").overrideTypes<
      { local_date: string; weight_kg: number; created_at: string }[]
    >(),
    db.from("meals").select("local_date, slot, created_at").eq("user_id", userId)
      .gte("local_date", startedOn).lte("local_date", lastDay),
  ]);
  throwIf(plans.error ?? weighIns.error ?? meals.error);
  const weights = weighIns.data!.filter(recordedOnTime).map((w) => ({
    date: w.local_date,
    weightKg10: Math.round(w.weight_kg * 10),
  }));
  const start = guaranteeStart(
    plans.data!.map((p) => ({
      startDate: p.start_date,
      startWeightKg10: Math.round(p.start_weight_kg * 10),
      deficitKcal: p.deficit_kcal,
    })),
    weights,
    startedOn,
  );
  if (!start) throw new HttpError("invalid", "no plan", { status: null });
  const standing = guarantee(
    { deficitKcal: start.deficitKcal },
    startedOn,
    start.startKg10,
    dayLogs(meals.data!.filter(recordedOnTime), new Map()),
    weights,
    today,
  );
  if (standing.status !== "claimable") {
    throw new HttpError("invalid", `guarantee is ${standing.status}`, { status: standing.status });
  }
  const { first_amount: amount, currency } = sub.data;
  if (!amount || !currency) {
    throw new HttpError("invalid", "no payment to refund", {
      status: standing.status,
      reason: "no_payment",
    });
  }

  const inserted = await db.from("guarantee_claims")
    .insert({ user_id: userId, started_on: startedOn, amount, currency }).select(CLAIM).single();
  if (inserted.error?.code === "23505") { // a claim sent twice at once: the first one wins
    const first = await db.from("guarantee_claims").select(CLAIM).eq("user_id", userId).single();
    throwIf(first.error);
    return json({ claim: first.data }, 202);
  }
  throwIf(inserted.error);
  if (supportEmail) {
    await mail({
      to: supportEmail,
      subject: `Sonuç garantisi talebi: ${userId}`,
      text: `Hesap: ${userId}\nE-posta: ${(await emailOf(userId)) ?? "-"}\n` +
        `İlk ödeme: ${amount} ${currency}\nGaranti başlangıcı: ${startedOn}\n` +
        `Kayıtlı gün: ${standing.loggedDays}, tartılan hafta: ${standing.weeksWeighed}, ` +
        `değişim: ${standing.changeKg} kg (sınır ${standing.thresholdKg} kg)\n\n` +
        "Önce mağazadan iade istenir; 14 gün içinde iade edilmezse doğrudan ödenir " +
        "(store/guarantee.md).",
    });
  } else {
    console.warn("guarantee claim stored; no support address configured");
  }
  return json({ claim: inserted.data }, 202);
}

// dev-purchase (D66) -------------------------------------------------------------------------

const DevPurchase = z.object({
  product: z.enum(["yearly", "monthly"]).default("yearly"),
  kind: z.enum(["trial", "purchase", "cancel", "resume", "expire", "restore"]),
});

const SUBSCRIPTION =
  "status, product, expires_at, cancelled, started_at, first_amount, currency, verified_at";

const productOf = (plan: "yearly" | "monthly") =>
  (Object.keys(config.products) as ProductId[]).find((id) => config.products[id].plan === plan)!;

/** The event the store would send for a purchase step, applied by store-webhook's applyEvent, so
 * the rows are exactly what the webhook writes. After a guarantee claim a trial or a purchase is
 * refused (D70: the paid features stay closed). `resume` (board 104, "Aboneliği sürdür") is the
 * UNCANCELLATION of a cancelled trial or subscription whose period still runs; with renewal on,
 * an ended period or no row there is nothing to resume (400). `restore` sends nothing: restoring
 * a purchase the account already holds brings no new event; it answers the row as it is. */
async function devPurchase(userId: string, body: unknown): Promise<Response> {
  const { product, kind } = parse(DevPurchase, body);
  const db = admin();
  const read = async () => {
    const { data, error } = await db.from("subscriptions").select(SUBSCRIPTION)
      .eq("user_id", userId).maybeSingle();
    throwIf(error);
    return data;
  };
  const row = await read();
  if (kind === "restore") return json({ subscription: row });
  if ((kind === "trial" || kind === "purchase") && await claimed(userId)) {
    // D70: after a claim the paid features stay closed; nothing to start or charge.
    throw new HttpError("invalid", "a guarantee claim ended the paid features");
  }

  const now = Date.now();
  const productId = productOf(product);
  const periodEnd = new Date(now);
  periodEnd.setUTCMonth(periodEnd.getUTCMonth() + config.products[productId].months);
  const base = {
    event_timestamp_ms: now,
    app_user_id: userId,
    purchased_at_ms: now,
    currency: config.currency,
  };
  let event: StoreEvent;
  if (kind === "trial" || kind === "purchase") {
    event = kind === "trial"
      ? {
        ...base,
        type: "INITIAL_PURCHASE",
        product_id: productId,
        period_type: "TRIAL",
        expiration_at_ms: now + config.trialDays * DAY_MS,
        price_in_purchased_currency: 0,
      }
      : {
        ...base,
        type: row ? "RENEWAL" : "INITIAL_PURCHASE",
        product_id: productId,
        period_type: "NORMAL",
        expiration_at_ms: periodEnd.getTime(),
        price_in_purchased_currency: config.products[productId].amount,
      };
  } else {
    if (!row || row.status === "none") throw new HttpError("invalid", "no subscription");
    const expires = row.expires_at ? Date.parse(row.expires_at) : null;
    if (
      kind === "resume" &&
      (!row.cancelled || row.status === "expired" || expires === null || expires <= now)
    ) {
      throw new HttpError("invalid", "nothing to resume: renewal is on or the period has ended");
    }
    event = {
      ...base,
      type: { cancel: "CANCELLATION", resume: "UNCANCELLATION", expire: "EXPIRATION" }[kind],
      product_id: row.product,
      period_type: row.status === "trial" ? "TRIAL" : "NORMAL",
      expiration_at_ms: kind === "expire" ? now : expires ?? now,
    };
  }
  await applyTo(userId, event);
  return json({ subscription: await read() });
}

// the function -------------------------------------------------------------------------------

/** The function with a mail sender and a support address (tests record mail instead). */
export function createHandler(
  { mail = noMail, supportEmail = config.supportEmail }: {
    mail?: MailSender;
    supportEmail?: string | null;
  } = {},
) {
  return handle(
    { auth: "user", body: z.looseObject({ action: z.string() }) },
    ({ userId, localDate, body }) => {
      switch (body.action) {
        case "export":
          return checkRateLimit(userId, "export").then(() => exportData(userId, mail));
        case "delete":
          return deleteAccount(userId);
        case "support":
          return checkRateLimit(userId, "support").then(() =>
            support(userId, body, mail, supportEmail)
          );
        case "guarantee-claim":
          return claimGuarantee(userId, localDate, mail, supportEmail);
        case "dev-purchase":
          // D66: exists only where the variable is set, which is this machine; never deployed.
          if (Deno.env.get("DEV_PURCHASES") === "1") return devPurchase(userId, body);
      }
      throw new HttpError("not_found", "unknown action");
    },
  );
}

export const handler = createHandler();
