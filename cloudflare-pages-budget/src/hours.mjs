import { HttpError, json, readJson, readText } from "./http.mjs";
import { validGoogleUrl } from "./validation.mjs";
import { unsealToken } from "./token.mjs";

const googleOrigins = new Set(["https://script.google.com", "https://script.googleusercontent.com"]);
const writeActions = new Set(["entry", "edit", "addType"]);

async function googleRequest(url, payload = null) {
  const signal = AbortSignal.timeout(20_000);
  let target = new URL(url);
  let sending = payload !== null;
  for (let attempt = 0; attempt < 5; attempt++) {
    if (!googleOrigins.has(target.origin) || target.username || target.password) break;
    const init = { redirect: "manual", signal };
    if (sending) {
      init.method = "POST";
      init.headers = { "Content-Type": "application/json" };
      init.body = JSON.stringify(payload);
    }
    const response = await fetch(target, init);
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("Location");
      await response.body?.cancel();
      if (!location) break;
      target = new URL(location, target);
      sending = false;
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      break;
    }

    const result = JSON.parse(await readText(response, 3_000_000));
    if (payload && typeof result?.error === "string") throw new HttpError(result.code === "hours_conflict" ? 409 : 400, result.error);
    if (result?.schemaVersion === 1 && Array.isArray(result.months) && !result.error) return result;
    break;
  }
  throw new Error("Invalid Google response");
}

async function recent(db) {
  const rows = await db.prepare(
    "SELECT data FROM hours_receipts ORDER BY updated_at DESC, request_id LIMIT 200",
  ).all();
  return rows.results.map(row => JSON.parse(row.data));
}

async function saveReceipt(db, row, editing) {
  if (typeof row.requestId !== "string" || !row.requestId) return;
  const now = new Date().toISOString();
  const data = Object.fromEntries(["requestId", "date", "start", "end", "category"]
    .map(field => [field, row[field] ?? ""]));
  data.savedAt = now;
  data.updatedAt = now;

  await db.prepare(`
    INSERT INTO hours_receipts (request_id, updated_at, data) VALUES (?, ?, ?)
    ON CONFLICT(request_id) DO UPDATE SET updated_at = excluded.updated_at,
      data = json_set(excluded.data, '$.savedAt', COALESCE(json_extract(hours_receipts.data, '$.savedAt'), excluded.updated_at))
    WHERE ? = 1
  `).bind(row.requestId, now, JSON.stringify(data), Number(editing)).run();
}

export async function handleHours(request, env) {
  const db = env.DB;
  const input = request.method === "POST" ? await readJson(request, 10_000) : null;
  if (request.method === "POST" && (!input || typeof input !== "object" || Array.isArray(input))) {
    throw new HttpError(400, "Некорректные данные часов.");
  }
  const connecting = input && !writeActions.has(input.action);
  const settings = await db.prepare("SELECT hours_url, google_token FROM app_state WHERE id = 1").first();
  if (!settings) throw new HttpError(503, "Сначала перенеси данные с Somee.");
  const url = connecting && typeof input.url === "string" ? input.url.trim() : settings.hours_url;
  if (!validGoogleUrl(url)) throw new HttpError(400, "Проверь адрес Google Apps Script в настройках.");
  if (connecting && typeof input.url !== "string") throw new HttpError(400, "Укажи адрес Google Apps Script.");

  if (!input || connecting) {
    const data = await googleRequest(url);
    if (connecting) await db.prepare("UPDATE app_state SET hours_url = ? WHERE id = 1").bind(url).run();
    return json({ connected: true, data, recent: await recent(db) });
  }

  const { action, ...payload } = input;
  delete payload.mode;
  payload.token = env.GOOGLE_WRITE_TOKEN || await unsealToken(settings.google_token, env.ACCESS_KEY).catch(error => {
    const previousKey = env.GOOGLE_TOKEN_KEY || env.APP_PASSWORD;
    if (!previousKey) throw error;
    return unsealToken(settings.google_token, previousKey);
  });
  if (action !== "entry") payload.mode = action;
  if (action === "edit") {
    const capabilities = await googleRequest(url);
    if (!capabilities.editAllEnabled || (payload.operationId && !capabilities.editReceiptsEnabled)) {
      throw new HttpError(503, "Для правки часов требуется обновить подключённый Apps Script. Запись сохранена для повтора.");
    }
  }
  const data = await googleRequest(url, payload);
  if (action === "edit" && data.edited !== true) throw new HttpError(502, "Apps Script не подтвердил правку строки.");
  if (!data.saved) throw new HttpError(400, "Apps Script не подтвердил запись.");

  // Google is authoritative. A journal failure must not turn a saved row into a retry.
  let journal = [];
  try {
    if (action !== "addType") await saveReceipt(db, payload, action === "edit");
    journal = await recent(db);
  } catch {
    console.warn("hours_receipt_unavailable");
  }
  return json({ connected: true, saved: true, edited: action === "edit", data, recent: journal });
}
