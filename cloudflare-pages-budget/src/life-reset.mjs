import { HttpError, json, readJson } from "./http.mjs";

const MAX_LIFE_RESET_BYTES = 350_000;
const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const validDate = value => {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const parsed = new Date(value + "T00:00:00Z");
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
};
const validScore = value => value === null || (Number.isInteger(value) && value >= 0 && value <= 10);
const validText = (value, max) => typeof value === "string" && value.length <= max;

export function defaultLifeResetData() {
  const baselineDate = "2026-11-29";
  const areas = [
    ["time", "Свобода времени", 7],
    ["physical", "Физическое состояние", 8],
    ["psychological", "Психологическое состояние", 3],
    ["finances", "Финансы", 3],
    ["career", "Карьера", 4],
    ["relationships", "Отношения", 6],
    ["discipline", "Дисциплина", 4],
    ["satisfaction", "Удовлетворённость жизнью", 3],
  ].map(([id, name, baseline]) => ({
    id, name, score: null, baseline, baselineDate, note: "", updatedAt: null,
  }));
  return { version: 1, areas, quests: [], days: [] };
}

export function validateLifeReset(value) {
  if (!isObject(value) || !Number.isSafeInteger(value.revision) || value.revision < 0
      || !isObject(value.data) || value.data.version !== 1
      || !Array.isArray(value.data.areas) || !Array.isArray(value.data.quests)
      || !Array.isArray(value.data.days)) {
    return "Некорректные данные Life Reset.";
  }
  const { areas, quests, days } = value.data;
  if (areas.length > 30 || quests.length > 150 || days.length > 730) {
    return "Слишком много записей Life Reset.";
  }

  const areaIds = new Set();
  for (const area of areas) {
    if (!isObject(area) || typeof area.id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(area.id)
        || areaIds.has(area.id) || !validText(area.name, 60) || !area.name.trim()
        || !validScore(area.score) || !validScore(area.baseline)
        || !validDate(area.baselineDate) || !validText(area.note, 500)
        || !(area.updatedAt === null || validDate(area.updatedAt))) {
      return "Проверь названия и оценки сфер жизни.";
    }
    areaIds.add(area.id);
  }

  const questIds = new Set();
  for (const quest of quests) {
    if (!isObject(quest) || typeof quest.id !== "string" || !/^[a-zA-Z0-9_-]{1,100}$/.test(quest.id)
        || questIds.has(quest.id) || !validText(quest.title, 120) || !quest.title.trim()
        || !validText(quest.description, 500)
        || !["main", "progress", "personal"].includes(quest.category)
        || !["daily", "weekly"].includes(quest.cadence)
        || typeof quest.active !== "boolean"
        || !(quest.areaId === null || (typeof quest.areaId === "string" && areaIds.has(quest.areaId)))
        || !validDate(quest.createdAt)) {
      return "Проверь формулировки и параметры квестов.";
    }
    questIds.add(quest.id);
  }

  const dates = new Set();
  for (const day of days) {
    if (!isObject(day) || !validDate(day.date) || dates.has(day.date)
        || !Array.isArray(day.completedQuestIds) || day.completedQuestIds.length > 150
        || day.completedQuestIds.some(id => typeof id !== "string" || id.length > 100)
        || new Set(day.completedQuestIds).size !== day.completedQuestIds.length
        || !validText(day.reflection, 2000) || !validDate(day.updatedAt)) {
      return "Проверь ежедневные отметки и заметки.";
    }
    dates.add(day.date);
  }
  return null;
}

export async function handleLifeReset(request, db) {
  if (request.method !== "GET" && request.method !== "POST") {
    return json({ error: "Метод не поддерживается." }, 405, { Allow: "GET, POST" });
  }

  await db.prepare(`
    CREATE TABLE IF NOT EXISTS life_reset_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      revision INTEGER NOT NULL CHECK (revision >= 1),
      data TEXT NOT NULL CHECK (json_valid(data)),
      updated_at TEXT NOT NULL
    ) STRICT
  `).run();

  if (request.method === "GET") {
    const current = await db.prepare(
      "SELECT revision, data FROM life_reset_state WHERE id = 1",
    ).first();
    return current
      ? json({ revision: current.revision, data: JSON.parse(current.data) })
      : json({ revision: 0, data: defaultLifeResetData() });
  }

  const update = await readJson(request, MAX_LIFE_RESET_BYTES);
  const error = validateLifeReset(update);
  if (error) throw new HttpError(400, error);

  const payload = JSON.stringify(update.data);
  const updatedAt = new Date().toISOString();
  if (update.revision === 0) {
    const inserted = await db.prepare(
      "INSERT OR IGNORE INTO life_reset_state (id, revision, data, updated_at) VALUES (1, 1, ?, ?)",
    ).bind(payload, updatedAt).run();
    if (inserted.meta.changes !== 1) {
      throw new HttpError(409, "Life Reset уже изменён на другом устройстве. Обнови страницу.");
    }
    return json({ revision: 1, data: update.data });
  }

  const saved = await db.prepare(
    "UPDATE life_reset_state SET revision = revision + 1, data = ?, updated_at = ? WHERE id = 1 AND revision = ?",
  ).bind(payload, updatedAt, update.revision).run();
  if (saved.meta.changes !== 1) {
    throw new HttpError(409, "Life Reset изменён на другом устройстве. Обнови страницу перед сохранением.");
  }
  return json({ revision: update.revision + 1, data: update.data });
}
