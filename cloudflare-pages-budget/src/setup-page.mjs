export function setupPage() {
  return new Response(`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0d0d12"><title>Перенос с Somee · Platon</title>
<style>
:root{font-family:system-ui,sans-serif;color-scheme:dark;background:#0d0d12;color:#f7f2f7}
body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:20px;box-sizing:border-box}
main{width:min(100%,460px);box-sizing:border-box;background:#18171e;border:1px solid #514050;border-radius:16px;padding:24px}
h1{margin:0 0 12px;font-size:24px}p{color:#b8adbe;line-height:1.5}label{display:grid;gap:8px}
input,button{box-sizing:border-box;width:100%;border-radius:9px;min-height:46px;font:inherit;padding:10px 12px}
input{border:1px solid #544659;background:#17161d;color:#f7f2f7}
button{margin-top:16px;border:0;background:#ff69ac;color:#24101d;font-weight:700;cursor:pointer}
button:disabled{opacity:.65;cursor:wait}a{color:#f7a3c3}
</style></head><body><main>
<h1>Перенос с Somee</h1>
<p>Выбери резервный ZIP с Somee. Из него перенесутся бюджет и подключение к Google-таблице.</p>
<form id="import-form">
<label>Архив с Somee <input id="backup" type="file" accept=".zip,application/zip" required></label>
<button type="submit">Перенести</button></form>
<p id="status" role="status"></p>
<a href="/">Открыть трекер</a>
</main><script type="module" src="/assets/setup.js"></script></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    },
  });
}
