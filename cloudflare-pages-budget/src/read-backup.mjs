import { unzipSync } from "fflate";
import { MAX_BUDGET_BYTES, MAX_IMPORT_BYTES, validateBudget, validGoogleUrl } from "./validation.mjs";

const wanted = {
  "app_data/budget.json": MAX_BUDGET_BYTES,
  "app_data/hours-journal.json": 250_000,
  "app_data/hours-source.json": 4_096,
  "hours.ashx": 65_536,
};

const normalizePath = path => path.replaceAll("\\", "/").replace(/^\.\//, "").toLowerCase();

export function backupPayload(bytes) {
  if (bytes.byteLength > 64_000_000) throw new Error("Архив слишком большой. Скачай с Somee только файлы сайта.");
  const selected = new Map();
  let archive;
  try {
    archive = unzipSync(bytes, { filter({ name, originalSize }) {
      const path = normalizePath(name);
      const relative = Object.keys(wanted).find(key => path === key || path.endsWith("/" + key));
      if (!relative) return false;
      if (selected.has(relative) || originalSize > wanted[relative]) throw new Error("Неоднозначный или слишком большой архив.");
      selected.set(relative, name);
      return true;
    } });
  } catch {
    throw new Error("Не удалось распаковать ZIP. Проверь, что это резервная копия сайта с Somee.");
  }

  function read(name, optional = false) {
    const original = selected.get(name);
    if (!original && optional) return null;
    if (!original) throw new Error("В архиве не найден " + name + ".");
    const content = archive[original];
    if (!content || content.byteLength > wanted[name]) throw new Error("Файл в архиве превышает лимит: " + name + ".");
    return new TextDecoder().decode(content);
  }

  const budget = JSON.parse(read("app_data/budget.json"));
  const error = validateBudget(budget);
  if (error) throw new Error(error);
  const hoursUrl = JSON.parse(read("app_data/hours-source.json")).url?.trim();
  if (!validGoogleUrl(hoursUrl)) throw new Error("Проверь адрес Google Apps Script в резервной копии.");

  const googleToken = /\bWriteToken\s*=\s*"([^"\\\r\n]+)"\s*;/.exec(read("hours.ashx"))?.[1];
  if (!googleToken || googleToken.length > 512) throw new Error("Ключ записи часов не найден в hours.ashx.");
  const receipts = JSON.parse(read("app_data/hours-journal.json", true) ?? "[]");
  if (!Array.isArray(receipts)) throw new Error("Неверный формат журнала часов.");
  const journal = receipts.filter(row => typeof row?.requestId === "string" && row.requestId).slice(0, 200);

  const body = JSON.stringify({ budget, hoursUrl, journal, googleToken });
  if (new TextEncoder().encode(body).byteLength > MAX_IMPORT_BYTES) throw new Error("Резервная копия превышает лимит переноса.");
  return body;
}
