import { HttpError, json, readJson } from "./http.mjs";

const maxBytes = 120 * 1024;
const color = value => typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
const numeric = {
  backgroundOpacity:[0,100], overlayOpacity:[0,80], panelOpacity:[40,100],
  surfaceOpacity:[40,100], inputOpacity:[40,100], borderOpacity:[0,100],
  blur:[0,24], radius:[8,24], controlRadius:[6,16], shadowOpacity:[0,60],
};
const ready = new WeakSet();

function validateAppearance(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new HttpError(400, "Некорректные настройки оформления.");
  const colors = ["canvasColor","panelColor","surfaceColor","inputColor","borderColor","textColor","mutedColor","accentColor"];
  const result = {};
  if(input.mode!==undefined&&!['system','light','dark','custom'].includes(input.mode))throw new HttpError(400,'Некорректная тема.');
  if(input.mode!==undefined)result.mode=input.mode;
  for (const key of colors) {
    if (!color(input[key])) throw new HttpError(400, "Проверь цвета оформления.");
    result[key] = input[key].toLowerCase();
  }
  for (const [key,[min,max]] of Object.entries(numeric)) {
    const value = input[key];
    if (!Number.isInteger(value) || value < min || value > max) throw new HttpError(400, "Проверь параметры оформления.");
    result[key] = value;
  }
  const background = input.backgroundImage;
  if (typeof background !== "string" || background.length > 100_000) throw new HttpError(413, "Фоновое изображение слишком большое для синхронизации.");
  const validBackground = !background
    || /^https:\/\/[a-z\d.-]+(?::\d+)?(?:\/[^\s"'<>]*)?$/i.test(background)
    || /^data:image\/webp;base64,[a-z\d+/=]+$/i.test(background)
    || /^linear-gradient\([#a-z\d\s,.%()\-]+\)$/i.test(background);
  if (!validBackground) throw new HttpError(400, "Фон должен быть HTTPS-ссылкой, изображением WebP или встроенной темой.");
  result.backgroundImage = background;
  return result;
}

async function ensureTable(db) {
  if (ready.has(db)) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS appearance_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL,
      data TEXT NOT NULL CHECK (json_valid(data)),
      updated_at TEXT NOT NULL
    ) STRICT
  `).run();
  ready.add(db);
}

export async function handleAppearance(request, db) {
  await ensureTable(db);
  if (request.method === "GET") {
    const row = await db.prepare("SELECT revision, data, updated_at FROM appearance_settings WHERE id = 1").first();
    return json({ revision: row?.revision ?? 0, appearance: row ? JSON.parse(row.data) : null, updatedAt: row?.updated_at ?? null });
  }
  if (request.method !== "POST") return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET, POST" });
  const input = await readJson(request, maxBytes);
  const appearance = validateAppearance(input?.appearance);
  const result = await db.prepare(`
    INSERT INTO appearance_settings (id, revision, data, updated_at)
    VALUES (1, 1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      revision = appearance_settings.revision + 1,
      data = excluded.data,
      updated_at = excluded.updated_at
    RETURNING revision
  `).bind(JSON.stringify(appearance), new Date().toISOString()).first();
  return json({ saved: true, revision: result.revision });
}
