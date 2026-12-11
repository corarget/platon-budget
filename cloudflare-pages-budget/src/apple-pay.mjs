import { budgetMonth } from "../../frontend_source/domain.ts";
import { checkOrigin, HttpError, json, readJson } from "./http.mjs";
import { MAX_BUDGET_BYTES, validateBudget } from "./validation.mjs";

const encoder = new TextEncoder();
const minskDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Minsk" });
const category = "Apple Pay";
const digest = async text => Array.from(
  new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text))),
  byte => byte.toString(16).padStart(2, "0"),
).join("");

async function ensureTables(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS apple_pay_key (
      id INTEGER PRIMARY KEY CHECK (id = 1), hash TEXT NOT NULL
    ) STRICT`),
    db.prepare(`CREATE TABLE IF NOT EXISTS apple_pay_events (
      id TEXT PRIMARY KEY, purchased_at TEXT NOT NULL, amount REAL NOT NULL,
      currency TEXT, merchant TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending','posted','discarded'))
    ) STRICT`),
  ]);
}

function moneyAmount(value, fractionalDigits = 2) {
  const normalized = typeof value === "string" ? value.trim().replace(",", ".") : value;
  const numeric = typeof normalized === "number" ? normalized
    : typeof normalized === "string" && /^\d+(?:\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 1_000_000_000 || Number(numeric.toFixed(fractionalDigits)) !== numeric) {
    throw new HttpError(400, "Проверь сумму покупки.");
  }
  return numeric;
}

function readPurchase(body) {
  const code = typeof body?.currency === "string" ? body.currency.trim().toUpperCase() : "";
  if (code && !/^[A-Z]{3}$/.test(code)) throw new HttpError(400, "Укажи валюту из трёх букв.");
  const amount = moneyAmount(body?.amount, code === "BYN" ? 2 : 3);
  const rawDate = body?.purchasedAt;
  if (typeof rawDate !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})$/.test(rawDate)) {
    throw new HttpError(400, "Передай дату и время покупки в формате ISO 8601.");
  }
  const date = new Date(rawDate);
  if (!Number.isFinite(date.valueOf()) || minskDate.format(date) > minskDate.format(new Date()) || date.valueOf() > Date.now() + 300_000) {
    throw new HttpError(400, "Проверь дату и время покупки.");
  }
  const externalId = body?.id;
  if (externalId != null && (typeof externalId !== "string" || !/^[\w.-]{1,100}$/.test(externalId))) {
    throw new HttpError(400, "Некорректный идентификатор покупки.");
  }
  const merchant = (typeof body?.merchant === "string" ? body.merchant.replace(/\s+/g, " ").trim().slice(0, 150) : "") || "Покупка Apple Pay";
  const purchasedAt = date.toISOString();
  return { externalId, amount, currency: code || null, merchant, purchasedAt };
}

async function postExpense(db, event, amount) {
  const incurred = minskDate.format(new Date(event.purchased_at));
  const monthKey = incurred.slice(0, 7);
  const txId = "apple-pay-" + event.id;
  const suffix = event.currency === "BYN" ? "" : " · " + event.amount + (event.currency ? " " + event.currency : "");
  for (let attempt = 0; attempt < 4; attempt++) {
    const stored = await db.prepare("SELECT state FROM apple_pay_events WHERE id=?").bind(event.id).first();
    if (!stored) throw new HttpError(404, "Покупка не найдена.");
    if (stored.state !== "pending") return { status: stored.state };
    const state = await db.prepare("SELECT revision,data FROM app_state WHERE id=1").first();
    if (!state) throw new HttpError(503, "Сначала перенеси бюджет с Somee.");
    const data = JSON.parse(state.data);
    if (data.cash?.openingDate > incurred) {
      if (data.cash.openingBalance !== 0) throw new HttpError(422, "Покупка раньше начала учёта.");
      data.cash.openingDate = incurred;
    }
    const month = budgetMonth(data.months, monthKey);
    data.months[monthKey] = month;
    const existing = month.categories.find(item => item.name.toLowerCase() === category.toLowerCase());
    if (!existing) month.categories = [...month.categories, { name: category, limit: 0 }];
    data.transactions.push({ id: txId, date: incurred, amount, category: existing?.name || category, note: event.merchant + suffix });
    const error = validateBudget({ revision: state.revision, data });
    if (error) throw new HttpError(422, error);
    const serialized = JSON.stringify(data);
    if (encoder.encode(serialized).byteLength > MAX_BUDGET_BYTES) throw new HttpError(413, "Бюджет превышает лимит хранения.");
    const [budget, receipt] = await db.batch([
      db.prepare(`UPDATE app_state SET data=?, revision=revision+1 WHERE id=1 AND revision=?
        AND EXISTS(SELECT 1 FROM apple_pay_events WHERE id=? AND state='pending')`)
        .bind(serialized, state.revision, event.id),
      db.prepare(`UPDATE apple_pay_events SET state='posted' WHERE id=? AND state='pending'
        AND EXISTS(SELECT 1 FROM app_state WHERE id=1 AND revision=?
          AND json_extract(data,'$.transactions[#-1].id')=?)`)
        .bind(event.id, state.revision + 1, txId),
    ]);
    if (budget.meta.changes === 1 && receipt.meta.changes === 1) return { status: "posted" };
  }
  throw new HttpError(409, "Бюджет изменился одновременно. Покупка осталась в очереди.");
}

export async function importApplePay(request, db) {
  if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "POST" });
  const key = /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(request.headers.get("Authorization") || "")?.[1];
  if (!key) throw new HttpError(401, "Укажи ключ Apple Pay.");
  const hash = await digest(key);
  const authorized = await db.prepare("SELECT 1 AS allowed FROM apple_pay_key WHERE id=1 AND hash=?").bind(hash).first()
    .catch(error => { if (String(error?.message).includes("no such table")) return null; throw error; });
  if (!authorized) throw new HttpError(401, "Ключ Apple Pay недействителен.");
  const body = await readJson(request, 2048);
  const purchase = readPurchase(body);
  if (body?.test === true) return json({ status: "test", received: true });
  const id = await digest(purchase.externalId ? "id:" + purchase.externalId :
    JSON.stringify([purchase.purchasedAt, purchase.amount, purchase.currency, purchase.merchant]));
  await db.prepare(`INSERT INTO apple_pay_events (id,purchased_at,amount,currency,merchant)
    SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM apple_pay_key WHERE id=1 AND hash=?)
    ON CONFLICT(id) DO NOTHING`)
    .bind(id, purchase.purchasedAt, purchase.amount, purchase.currency, purchase.merchant, hash).run();
  const event = await db.prepare("SELECT * FROM apple_pay_events WHERE id=?").bind(id).first();
  if (!event) throw new HttpError(401, "Ключ Apple Pay недействителен.");
  if (event.state !== "pending") return json({ status: event.state });
  if (event.currency !== "BYN") return json({ status: "pending" });
  return json(await postExpense(db, event, event.amount));
}

export async function manageApplePay(request, db) {
  if (request.method === "GET") {
    await ensureTables(db);
    const [key, pending] = await db.batch([
      db.prepare("SELECT 1 AS enabled FROM apple_pay_key WHERE id=1"),
      db.prepare("SELECT id,purchased_at,amount,currency,merchant FROM apple_pay_events WHERE state='pending' ORDER BY purchased_at DESC,id LIMIT 50"),
    ]);
    return json({ enabled: !!key.results[0], pending: pending.results });
  }
  if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET, POST" });
  checkOrigin(request);
  const body = await readJson(request, 1024);
  await ensureTables(db);
  if (body?.action === "create") {
    const key = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
      .replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
    await db.prepare("INSERT INTO apple_pay_key(id,hash) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET hash=excluded.hash").bind(await digest(key)).run();
    return json({ enabled: true, key });
  }
  if (body?.action === "revoke") {
    await db.prepare("DELETE FROM apple_pay_key WHERE id=1").run();
    return json({ enabled: false });
  }
  if (!["approve", "discard"].includes(body?.action) || typeof body.id !== "string" || !/^[a-f0-9]{64}$/.test(body.id)) {
    throw new HttpError(400, "Некорректная операция Apple Pay.");
  }
  if (body.action === "approve") {
    const event = await db.prepare("SELECT * FROM apple_pay_events WHERE id=?").bind(body.id).first();
    if (!event) throw new HttpError(404, "Покупка не найдена.");
    return json(await postExpense(db, event, moneyAmount(body.amount)));
  }
  await db.prepare("UPDATE apple_pay_events SET state='discarded' WHERE id=? AND state='pending'").bind(body.id).run();
  return json({ ok: true });
}
