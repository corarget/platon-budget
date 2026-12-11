import { authenticated, connect, sessionKey } from "./auth.mjs";
import { brandMarkSvg, logoPngBase64 } from "./logo-data.generated.mjs";
import { serviceWorkerSource } from "./sw-data.generated.mjs";
import { sealToken } from "./token.mjs";
import { setupPage } from "./setup-page.mjs";
import { handleHours } from "./hours.mjs";
import { serveUiAsset, withTrackerExtras } from "./ui-assets.generated.mjs";
import { serveTrackerApp, trackerScripts } from "./tracker-app.mjs";
import { handleShopping, searchCatalogs } from "./shopping.mjs";
import { handleAppearance } from "./appearance.mjs";
import { handleLife } from "./life.mjs";
import { handleWorkReports } from "./work-reports.mjs";
import { importApplePay, manageApplePay } from "./apple-pay.mjs";
import { devicesPage, createPairing } from "./pairing.mjs";
import { checkOrigin, HttpError, json, readJson } from "./http.mjs";
import { MAX_BUDGET_BYTES, MAX_IMPORT_BYTES, validateBudget, validGoogleUrl } from "./validation.mjs";

const shell = new Set(["/", "/index", "/index.html", "/shopping", "/shopping/"]);
const api = new Set(["/budget.ashx", "/hours.ashx", "/setup/import", "/api/shopping", "/api/shopping/price", "/api/appearance", "/api/devices/pair", "/api/apple-pay", "/api/apple-pay/settings", "/life.ashx", "/api/work-reports", "/api/work-reports/open"]);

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
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const privateAsset = path.startsWith("/assets/") && path !== "/assets/connect.js";
    const setup = path === "/setup";
    const devices = path === "/devices";
    try {
      if (/^\/_worker(?:\.|\/|$)/i.test(decodeURIComponent(path))) return new Response(null, { status: 404 });
      if (path === "/sw.js") {
        return new Response(serviceWorkerSource, { headers: {
          "Content-Type": "text/javascript; charset=utf-8",
          "Cache-Control": "no-cache",
          "X-Content-Type-Options": "nosniff",
        }});
      }
      if (path === "/brand-mark.svg") {
        return new Response(request.method === "HEAD" ? null : brandMarkSvg, { headers: {
          "Content-Type": "image/svg+xml; charset=utf-8",
          "Cache-Control": "no-cache",
          "X-Content-Type-Options": "nosniff",
        }});
      }
      if (path === "/logo.png") {
        const binary = atob(logoPngBase64);
        const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
        return new Response(bytes, { headers: {
          "Content-Type": "image/png",
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        }});
      }
      if (!shell.has(path) && !api.has(path) && !privateAsset && !setup && !devices && path !== "/connect") {
        return await env.ASSETS.fetch(request);
      }

      const accessKey = env.ACCESS_KEY;
      if (!/^[A-Za-z0-9_-]{43}$/.test(accessKey ?? "")) {
        return json({ error: "Запусти развёртывание из архива, чтобы настроить личный доступ." }, 503);
      }
      if (path === "/api/apple-pay" && env.DB) return await importApplePay(request, env.DB);
      const key = await sessionKey(accessKey);
      if (path === "/connect") return await connect(request, accessKey, key, env.DB);

      if (!await authenticated(request, key)) {
        return shell.has(path) || setup || devices ? redirectToConnect() : json({ error: "Открой трекер через личную ссылку." }, 401);
      }
      if (setup) {
        const imported = await env.DB?.prepare("SELECT 1 AS imported FROM app_state WHERE id = 1").first()
          .catch(error => { if (!String(error?.message).includes("no such table")) throw error; return null; });
        if (imported) return new Response(null, { status: 303, headers: { Location: "/", "Cache-Control": "no-store" } });
        return setupPage();
      }
      if (devices) {
        if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405 });
        return devicesPage();
      }
      if (!env.DB && api.has(path)) return json({ error: "Добавь привязку базы D1 с именем DB в настройках Cloudflare Pages." }, 503);
      if (path === "/api/work-reports" || path === "/api/work-reports/open") return await handleWorkReports(request, env.DB);
      if (path === "/api/apple-pay/settings") return await manageApplePay(request, env.DB);
      if (path === "/life.ashx") {
        if (request.method === "POST") checkOrigin(request);
        return await handleLife(request, env.DB);
      }
      if (path === "/api/appearance") {
        if (request.method !== "GET" && request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET, POST" });
        if (request.method === "POST") checkOrigin(request);
        return await handleAppearance(request, env.DB);
      }
      if (path === "/api/devices/pair") {
        if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "POST" });
        checkOrigin(request);
        return await createPairing(env.DB);
      }
      if (path === "/api/shopping/price") {
        if (request.method !== "GET") return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET" });
        return await searchCatalogs(url, env.AI, env.DB);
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
          const ui = serveUiAsset(path, request.method);
          if (ui) return ui;
        }
        const asset = privateAsset ? url : new URL("/index.html", url);
        const response = await env.ASSETS.fetch(new Request(asset, { method: request.method }));
        const headers = new Headers(response.headers);
        headers.set("Cache-Control", privateAsset && /^\/assets\/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8,}\.(?:js|css)$/.test(path)
          ? "private, max-age=31536000, immutable" : "private, no-store");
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
