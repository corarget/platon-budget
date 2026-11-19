const make = document.getElementById("new-link");
const result = document.getElementById("pair-result");
const link = document.getElementById("pair-url");
const status = document.getElementById("pair-status");
const share = document.getElementById("share-link");
if (navigator.share) share.hidden = false;
make.addEventListener("click", async () => {
  make.disabled = true;
  status.textContent = "";
  try {
    const response = await fetch("/api/devices/pair", {method:"POST"});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    link.value = new URL(data.path, location.origin).href;
    result.hidden = false;
    status.textContent = "Ссылка готова. Отправь её себе и открой на телефоне.";
  } catch (error) {
    status.textContent = error.message || "Не удалось создать ссылку.";
  } finally {
    make.disabled = false;
  }
});
document.getElementById("copy-link").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(link.value);
    status.textContent = "Ссылка скопирована.";
  } catch {
    link.focus();
    link.select();
    status.textContent = "Скопируй выделенную ссылку.";
  }
});
share.addEventListener("click", () => navigator.share({url:link.value}).catch(() => {}));
