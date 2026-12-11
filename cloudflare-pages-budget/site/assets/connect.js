const token = location.hash.slice(1);
if (token) {
  history.replaceState(null, "", location.pathname);
  const status = document.getElementById("status");
  status.textContent = "Подключаю это устройство…";
  try {
    const response = await fetch("/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!response.ok) throw new Error((await response.json()).error);
    location.replace("/setup");
  } catch (error) {
    status.textContent = error.message || "Не удалось подключить устройство.";
  }
}
