import { checkOrigin, HttpError, json, readJson } from "./http.mjs";
import { redeemPairing } from "./pairing.mjs";
import { redeemShareLink } from "./share-link.mjs";

const encoder = new TextEncoder();
const cookieName = "__Host-platon";
const sessionSeconds = 60 * 60 * 24 * 180;

const sign = (key, text) => crypto.subtle.sign("HMAC", key, encoder.encode(text));
const verify = (key, signature, text) => crypto.subtle.verify("HMAC", key, signature, encoder.encode(text));
const hex = bytes => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");

export function sessionKey(secret) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function sessionFromCookie(request) {
  const cookie = request.headers.get("Cookie")?.split(";").map(part => part.trim())
    .find(part => part.startsWith(cookieName + "="))?.slice(cookieName.length + 1);
  const modern = /^(\d{10,12})\.(owner|shared)\.(\d+)\.([0-9a-f]{64})$/.exec(cookie ?? "");
  if (modern) return { expires: modern[1], role: modern[2], generation: modern[3], signature: modern[4], legacy: false };
  const legacy = /^(\d{10,12})\.([0-9a-f]{64})$/.exec(cookie ?? "");
  if (legacy) return { expires: legacy[1], role: "owner", generation: "0", signature: legacy[2], legacy: true };
  return null;
}

export async function authenticated(request, key, db) {
  const session = sessionFromCookie(request);
  if (!session || Number(session.expires) < Date.now() / 1_000) return false;
  const signature = Uint8Array.from(session.signature.match(/../g), part => Number.parseInt(part, 16));
  const payload = session.legacy
    ? "personal-session:" + session.expires
    : "personal-session:" + session.expires + ":" + session.role + ":" + session.generation;
  if (!await verify(key, signature, payload)) return false;
  if (session.role === "shared") {
    if (!db) return false;
    const current = await db.prepare("SELECT generation FROM share_access_v1 WHERE id=1 AND active=1").first().catch(() => null);
    return Boolean(current && String(current.generation) === session.generation);
  }
  return true;
}

export async function authenticatedMaster(request, key) {
  const session = sessionFromCookie(request);
  if (!session || session.role !== "owner" || Number(session.expires) < Date.now() / 1_000) return false;
  const signature = Uint8Array.from(session.signature.match(/../g), part => Number.parseInt(part, 16));
  const payload = session.legacy
    ? "personal-session:" + session.expires
    : "personal-session:" + session.expires + ":owner:" + session.generation;
  return verify(key, signature, payload);
}

export function connectPage() {
  return new Response(`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#f3f5f9"><title>Доступ · Platon</title>
<style>
:root{font-family:system-ui,sans-serif;color-scheme:light;background:#f3f5f9;color:#172840}
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:20px;box-sizing:border-box}
main{width:min(100%,380px);box-sizing:border-box;background:#fff;border:1px solid #d8e0ea;border-radius:16px;padding:32px}
h1{margin:0 0 12px;font-size:24px}p{margin:0;color:#50627a;line-height:1.5}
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
  let role = "owner", generation = 0;
  if (!master && !await redeemPairing(db, token)) {
    generation = await redeemShareLink(db, token);
    if (generation === null) throw new HttpError(401, "Ссылка доступа недействительна или отозвана.");
    role = "shared";
  }

  const expires = String(Math.floor(Date.now() / 1_000) + sessionSeconds);
  const payload = "personal-session:" + expires + ":" + role + ":" + generation;
  const signature = hex(await sign(key, payload));
  return json({ connected: true }, 200, {
    "Set-Cookie": `${cookieName}=${expires}.${role}.${generation}.${signature}; Max-Age=${sessionSeconds}; Path=/; HttpOnly; Secure; SameSite=Lax`,
  });
}
