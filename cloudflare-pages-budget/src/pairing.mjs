import { HttpError, json } from "./http.mjs";

const validitySeconds = 15 * 60;
const now = () => Math.floor(Date.now() / 1000);
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const digest = async token => encode(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));

async function ensurePairings(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS device_pairings_v1(
    hash TEXT PRIMARY KEY, expires INTEGER NOT NULL
  ) STRICT`).run();
}

export async function createPairing(db) {
  const token = encode(crypto.getRandomValues(new Uint8Array(32)));
  const issued = now();
  await ensurePairings(db);
  await db.batch([
    db.prepare("DELETE FROM device_pairings_v1 WHERE expires <= ?").bind(issued),
    db.prepare("INSERT INTO device_pairings_v1(hash,expires) VALUES(?,?)").bind(await digest(token), issued + validitySeconds),
  ]);
  return json({ path: "/connect#" + token, expiresMinutes: validitySeconds / 60 });
}

export async function redeemPairing(db, token) {
  if (!db) return false;
  try {
    const result = await db.prepare(
      "DELETE FROM device_pairings_v1 WHERE hash = ? AND expires > ? RETURNING hash",
    ).bind(await digest(token), now()).first();
    return Boolean(result);
  } catch (error) {
    if (String(error?.message).includes("no such table")) return false;
    throw new HttpError(503, "Не удалось подключить устройство. Попробуй ещё раз.");
  }
}

export function devicesPage() {
  return new Response(`<!doctype html><html lang="ru"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="referrer" content="no-referrer"><meta name="theme-color" content="#f3f5f9"><title>Подключить телефон · Platon</title>
<script src="/assets/platon-appearance-v1.js"></script>
<link rel="stylesheet" href="/assets/platon-tracker.css">
<style>
.device-page{width:min(100% - 28px,520px);margin:clamp(24px,8vh,80px) auto}.device-page h1{margin:0 0 12px;font-size:26px}
.device-page p{margin:12px 0;color:var(--muted)}.device-page input{width:100%;margin-block:6px;min-height:44px}
.device-page a{color:#2149b6}.device-page button{min-height:44px}.device-page button+button{margin-left:4px}
.device-page [hidden]{display:none!important}
</style></head><body><main class="panel device-page"><a href="/">← В трекер</a>
<h1>Подключить телефон</h1><p>Создай ссылку здесь и открой её на телефоне в Safari. Ссылка действует 15 минут и подключает одно устройство.</p>
<button type="button" id="new-link" class="primary">Создать ссылку</button>
<p id="pair-status" role="status"></p>
<div id="pair-result" hidden><label>Ссылка для телефона<input id="pair-url" type="url" readonly></label>
<button type="button" id="copy-link" class="secondary">Скопировать</button>
<button type="button" id="share-link" class="secondary" hidden>Поделиться</button></div>
</main><script type="module" src="/assets/devices-v1.js"></script></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
