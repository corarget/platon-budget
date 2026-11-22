import { authenticated, authenticatedMaster, connect, sessionKey } from "./auth.mjs";
import { handleShareLink } from "./share-link.mjs";
import { sealToken } from "./token.mjs";
import { setupPage } from "./setup-page.mjs";
import { handleHours } from "./hours.mjs";
import { serveUiAsset, withTrackerExtras } from "./ui-assets.generated.mjs";
import { serveShoppingAsset, shoppingPage } from "./shopping-assets.generated.mjs";
import { serveTrackerApp, trackerScripts } from "./tracker-app.mjs";
import { handleShopping, searchCatalogs } from "./shopping.mjs";
import { importApplePay, manageApplePay } from "./apple-pay.mjs";
import { devicesPage, createPairing } from "./pairing.mjs";
import { checkOrigin, HttpError, json, readJson } from "./http.mjs";
import { MAX_BUDGET_BYTES, MAX_IMPORT_BYTES, validateBudget, validGoogleUrl } from "./validation.mjs";

const shell = new Set(["/", "/index", "/index.html", "/expenses", "/expenses/history", "/hours", "/hours/log", "/analytics", "/plan"]);
const settingsRoute = path => /^\/settings(?:\/(?:appearance|screens|budget|hours|data|behavior))?\/?$/.test(path);
const api = new Set(["/budget.ashx", "/hours.ashx", "/setup/import", "/api/shopping", "/api/shopping/price", "/api/devices/pair", "/api/apple-pay", "/api/apple-pay/settings", "/api/ui-settings", "/api/share-link"]);
const MAX_UI_SETTINGS_BYTES = 96_000;
const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);

async function handleBudget(request, db) {
  if (request.method === "GET") {
    const current = await db.prepare("SELECT revision, data FROM app_state WHERE id = 1").first();
    if (!current) throw new HttpError(503, "Сначала перенеси бюджет с Somee.");
    return json({ revision: current.revision, data: JSON.parse(current.data) });
  }

  const update = await readJson(request, MAX_BUDGET_BYTES);
  const error = validateBudget(update);
  if (error) throw new HttpError(400, error);
  const result = await db.prepare(
    "UPDATE app_state SET revision = revision + 1, data = ? WHERE id = 1 AND revision = ?",
  ).bind(JSON.stringify(update.data), update.revision).run();
  if (result.meta.changes !== 1) {
    throw new HttpError(409, "Бюджет изменён на другом устройстве. Обнови страницу перед сохранением.");
  }
  return json({ revision: update.revision + 1 });
}

async function handleUiSettings(request, db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ui_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL,
      data TEXT NOT NULL CHECK (json_valid(data))
    ) STRICT
  `).run();
  await db.prepare("INSERT OR IGNORE INTO ui_settings (id, revision, data) VALUES (1, 0, '{}')").run();

  if (request.method === "GET") {
    const current = await db.prepare("SELECT revision, data FROM ui_settings WHERE id = 1").first();
    return json({ revision: current.revision, data: JSON.parse(current.data) });
  }
  if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET, POST" });

  const update = await readJson(request, MAX_UI_SETTINGS_BYTES);
  const allowed = new Set(["appearance", "layouts", "statCards", "preferences"]);
  if (!isRecord(update) || !Number.isSafeInteger(update.revision) || update.revision < 0 ||
      !isRecord(update.data) || Object.keys(update.data).some(key => !allowed.has(key)) ||
      Object.entries(update.data).some(([key, value]) => key !== "preferences" && !isRecord(value)) ||
      (update.data.preferences !== undefined && !isRecord(update.data.preferences))) {
    throw new HttpError(400, "Некорректные настройки интерфейса.");
  }
  const payload = JSON.stringify(update.data);
  if (new TextEncoder().encode(payload).byteLength > MAX_UI_SETTINGS_BYTES) {
    throw new HttpError(413, "Настройки интерфейса слишком большие.");
  }
  const result = await db.prepare(
    "UPDATE ui_settings SET revision = revision + 1, data = ? WHERE id = 1 AND revision = ?",
  ).bind(payload, update.revision).run();
  if (result.meta.changes !== 1) {
    throw new HttpError(409, "Настройки изменились на другом устройстве. Повтори синхронизацию.");
  }
  return json({ revision: update.revision + 1 });
}

async function importBackup(request, env) {
  const data = await readJson(request, MAX_IMPORT_BYTES);
  if (!data || typeof data !== "object") throw new HttpError(400, "Некорректный архив.");
  const budgetError = validateBudget(data.budget);
  if (budgetError) throw new HttpError(400, budgetError);
  if (typeof data.googleToken !== "string" || !data.googleToken.trim() || data.googleToken.length > 512) {
    throw new HttpError(400, "Ключ записи часов отсутствует в архиве.");
  }
  if (!validGoogleUrl(data.hoursUrl)) throw new HttpError(400, "Адрес Google Apps Script отсутствует в архиве.");
  if (!Array.isArray(data.journal) || data.journal.length > 200 ||
      data.journal.some(row => !row || typeof row !== "object" || typeof row.requestId !== "string" || !row.requestId)) {
    throw new HttpError(400, "Некорректный журнал часов.");
  }
  const payload = JSON.stringify(data.budget.data);
  if (new TextEncoder().encode(payload).byteLength > MAX_BUDGET_BYTES) {
    throw new HttpError(413, "Бюджет превышает лимит импорта.");
  }

  const db = env.DB;
  const googleToken = await sealToken(data.googleToken, env.ACCESS_KEY);
  try {
    // The plain INSERT and the journal import share one transaction. A retry cannot replace live data.
    await db.batch([
      db.prepare(`
        CREATE TABLE IF NOT EXISTS app_state (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          revision INTEGER NOT NULL,
          data TEXT NOT NULL CHECK (json_valid(data)),
          hours_url TEXT NOT NULL,
          google_token TEXT NOT NULL
        ) STRICT
      `),
      db.prepare(`
        CREATE TABLE IF NOT EXISTS hours_receipts (
          request_id TEXT PRIMARY KEY,
          updated_at TEXT NOT NULL,
          data TEXT NOT NULL CHECK (json_valid(data))
        ) STRICT
      `),
      db.prepare("INSERT INTO app_state (id, revision, data, hours_url, google_token) VALUES (1, ?, ?, ?, ?)")
        .bind(data.budget.revision, payload, data.hoursUrl, googleToken),
      db.prepare(`
        INSERT OR IGNORE INTO hours_receipts (request_id, updated_at, data)
        SELECT json_extract(value, '$.requestId'),
          COALESCE(json_extract(value, '$.updatedAt'), json_extract(value, '$.savedAt'), ''),
          value
        FROM json_each(?)
      `).bind(JSON.stringify(data.journal)),
    ]);
  } catch (error) {
    const existing = await db.prepare("SELECT 1 AS imported FROM app_state WHERE id = 1").first().catch(() => null);
    if (existing) throw new HttpError(409, "База уже заполнена. Повторный импорт отключён.");
    throw error;
  }
  return json({ imported: true, transactions: data.budget.data.transactions.length, months: Object.keys(data.budget.data.months).length }, 201);
}

function redirectToConnect() {
  const location = "/connect";
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const privateAsset = path.startsWith("/assets/") && path !== "/assets/connect.js";
    const setup = path === "/setup";
    const shopping = path === "/shopping" || path === "/shopping/";
    const devices = path === "/devices";
    if (settingsRoute(path)) shell.add(path);
    try {
      if (/^\/_worker(?:\.|\/|$)/i.test(decodeURIComponent(path))) return new Response(null, { status: 404 });
      if (!shell.has(path) && !api.has(path) && !privateAsset && !setup && !shopping && !devices && path !== "/connect") {
        return await env.ASSETS.fetch(request);
      }

      const accessKey = env.ACCESS_KEY;
      if (!/^[A-Za-z0-9_-]{43}$/.test(accessKey ?? "")) {
        return json({ error: "Запусти развёртывание из архива, чтобы настроить личный доступ." }, 503);
      }
      if (path === "/api/apple-pay" && env.DB) return await importApplePay(request, env.DB);
      const key = await sessionKey(accessKey);
      if (path === "/connect") return await connect(request, accessKey, key, env.DB);

      if (!await authenticated(request, key, env.DB)) {
        return shell.has(path) || setup || shopping || devices ? redirectToConnect() : json({ error: "Открой трекер через личную ссылку." }, 401);
      }
      if (devices && !await authenticatedMaster(request, key)) return json({ error: "Подключать новые устройства может только владелец." }, 403);
      if (setup) {
        const imported = await env.DB?.prepare("SELECT 1 AS imported FROM app_state WHERE id = 1").first()
          .catch(error => { if (!String(error?.message).includes("no such table")) throw error; return null; });
        if (imported) return new Response(null, { status: 303, headers: { Location: "/", "Cache-Control": "no-store" } });
        return setupPage();
      }
      if (shopping || devices) {
        if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
        return shopping ? shoppingPage(request.method) : devicesPage();
      }
      if (!env.DB && api.has(path)) return json({ error: "Добавь привязку базы D1 с именем DB в настройках Cloudflare Pages." }, 503);
      if (path === "/api/share-link") {
        if (!await authenticatedMaster(request, key)) {
          if (request.method === "GET") return json({ active: true, managed: false, url: null });
          return json({ error: "Только владелец может управлять ссылкой доступа." }, 403);
        }
        if (request.method === "POST") checkOrigin(request);
        const response = await handleShareLink(request, env.DB, accessKey);
        if (request.method === "GET") {
          const body = await response.json();
          return json({ ...body, managed: true });
        }
        return response;
      }
      if (path === "/api/apple-pay/settings") return await manageApplePay(request, env.DB);
      if (path === "/api/ui-settings") return await handleUiSettings(request, env.DB);
      if (path === "/api/devices/pair") {
        if (!await authenticatedMaster(request, key)) return json({ error: "Подключать новые устройства может только владелец." }, 403);
        if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "POST" });
        checkOrigin(request);
        return await createPairing(env.DB);
      }
      if (path === "/api/shopping/price") {
        if (request.method !== "GET") return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET" });
        return await searchCatalogs(url, env.AI, env.DB, ctx);
      }
      if (path === "/setup/import") {
        if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "POST" });
        checkOrigin(request);
        return await importBackup(request, env);
      }
      if (shell.has(path) || privateAsset) {
        if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
        if (privateAsset) {
          const tracker = serveTrackerApp(path, request.method);
          if (tracker) return tracker;
          const shoppingAsset = serveShoppingAsset(path, request.method);
          if (shoppingAsset) return shoppingAsset;
          const ui = serveUiAsset(path, request.method);
          if (ui) return ui;
        }
        const asset = privateAsset ? url : new URL("/index.html", url);
        const response = await env.ASSETS.fetch(new Request(asset, { method: request.method }));
        const headers = new Headers(response.headers);
        headers.set("Cache-Control", "private, no-store");
        headers.set("X-Frame-Options", "DENY");
        const result = new Response(response.body, { status: response.status, headers });
        return privateAsset || request.method === "HEAD" || !result.ok ? result : withTrackerExtras(result, trackerScripts);
      }
      if (request.method !== "GET" && request.method !== "POST") {
        return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET, POST" });
      }
      if (request.method === "POST") checkOrigin(request);
      if (path === "/api/shopping") return await handleShopping(request, env.DB);
      if (path === "/budget.ashx") return await handleBudget(request, env.DB);
      return await handleHours(request, env);
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      if (String(error?.message).includes("no such table")) {
        return json({ error: "Сначала перенеси данные с Somee." }, 503);
      }
      console.warn(path === "/hours.ashx" ? "hours_request_failed" : "worker_request_failed");
      return path === "/hours.ashx"
        ? json({ error: "Не удалось получить часы. Проверь развёртывание Google Apps Script." }, 502)
        : json({ error: "Операцию не удалось завершить. Проверь настройки Worker и D1." }, 503);
    }
  },
};
