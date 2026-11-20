import { checkOrigin, HttpError, json, readJson } from "./http.mjs";
import { redeemPairing } from "./pairing.mjs";

const encoder = new TextEncoder();
const cookieName = "__Host-platon";
const sessionSeconds = 60 * 60 * 24 * 180;

const sign = (key, text) => crypto.subtle.sign("HMAC", key, encoder.encode(text));
const verify = (key, signature, text) => crypto.subtle.verify("HMAC", key, signature, encoder.encode(text));
const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");

export function sessionKey(secret) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function authenticated(request, key) {
  const cookie = request.headers.get("Cookie")?.split(";").map(part => part.trim())
    .find(part => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  const match = /^(\d{10,12})\.([0-9a-f]{64})$/.exec(cookie ?? "");
  if (!match || Number(match[1]) < Date.now() / 1_000) return false;
  const signature = Uint8Array.from(match[2].match(/../g), part => Number.parseInt(part, 16));
  return verify(key, signature, "personal-session:" + match[1]);
}

export function connectPage() {
  return new Response(`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#131217"><title>Доступ · Platon</title>
<style>
:root{font-family:system-ui,sans-serif;color-scheme:dark;background:radial-gradient(ellipse at 50% 17%,#302234,#131217 64%);color:#f7f2f7}
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:20px;box-sizing:border-box}
main{width:min(100%,380px);box-sizing:border-box;background:#1c1a21;border:1px solid #524052;border-radius:22px;padding:32px}
h1{margin:0 0 12px;font-size:24px}p{margin:0;color:#b8adbe;line-height:1.5}
</style></head><body><main><h1>Деньги и время</h1>
<p id="status" role="status">Для первого открытия на этом устройстве используй файл личной ссылки.</p>
</main><script src="/assets/connect.js" type="module"></script></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}

export async function connect(request, secret, key, db) {
  if (request.method === "GET") return connectPage();
  if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET, POST" });
  checkOrigin(request);
  const data = await readJson(request, 256);
  const token = data?.token;
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new HttpError(401, "Личная ссылка недействительна.");
  }
  const expected = await sign(key, "connect:" + secret);
  const master = await verify(key, expected, "connect:" + token);
  if (!master && !await redeemPairing(db, token)) {
    throw new HttpError(401, "Личная ссылка недействительна. Создай новую на странице «Подключить телефон» в подключённом браузере.");
  }

  const expires = String(Math.floor(Date.now() / 1_000) + sessionSeconds);
  const signature = hex(await sign(key, "personal-session:" + expires));
  return json({ connected: true }, 200, {
    "Set-Cookie": `${cookieName}=${expires}.${signature}; Max-Age=${sessionSeconds}; Path=/; HttpOnly; Secure; SameSite=Lax`,
  });
}
