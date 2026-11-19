import { backupPayload } from "./read-backup.mjs";

const form = document.getElementById("import-form");
const input = document.getElementById("backup");
const status = document.getElementById("status");
const button = form.querySelector("button");

form.addEventListener("submit", async event => {
  event.preventDefault();
  const file = input.files[0];
  if (!file || button.disabled) return;
  if (file.size > 64_000_000) {
    status.textContent = "Архив слишком большой. Скачай с Somee только файлы сайта.";
    return;
  }

  button.disabled = true;
  status.textContent = "Читаю резервную копию…";
  try {
    const body = backupPayload(new Uint8Array(await file.arrayBuffer()));
    status.textContent = "Переношу данные…";
    const response = await fetch("/setup/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result?.imported) throw new Error(result?.error ?? "Импорт не завершился.");
    status.textContent = `Готово. Месяцев перенесено: ${result.months}, расходов: ${result.transactions}.`;
    form.hidden = true;
  } catch (error) {
    status.textContent = error instanceof SyntaxError ? "В архиве повреждён JSON." : error.message;
    button.disabled = false;
  }
});
