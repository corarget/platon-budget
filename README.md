# Platon Budget

Личный трекер рабочего времени, расходов и покупок. Корзина подбирает цены в минских каталогах Е-доставки, Green и «Соседей». Для синхронизации приложению нужны Cloudflare Workers и D1, а для учёта времени можно подключить Google Apps Script.

## Сборка и проверки

Нужен Node.js 24.

```bash
npm ci
npm run build
npm test
```

Сборка создаёт Cloudflare Workers Build Output в `cloudflare-worker-ready/.cloudflare/output/v1/`. Тесты запускают Worker с локальной D1 и проверяют вход, подключение телефона, корзину и поиск цен.

## Где что лежит

- `cloudflare-pages-budget/src` — Worker, D1, авторизация, клиенты магазинов и снимки открытых каталогов.
- `cloudflare-pages-budget/site` — версия интерфейса, которую обслуживает Worker.
- `frontend_source` — исходники интерфейса времени и расходов. Для отдельной сборки в этой папке выполни `npm ci` и `npm run build`.
- `cloudflare-worker-ready/shopping` и `hours-chart` — исходники дополнительных экранов и графиков.
- `cloudflare-verify` — проверки Worker и каталогов.

Для своего развёртывания настрой отдельную базу D1 с привязкой `DB` и добавь `ACCESS_KEY` в секреты Worker. Данные приложения и персональные ссылки хранятся вне репозитория.

Google Apps Script лежит в `google-script/Code.gs`. Для подключения укажи в свойствах скрипта `SOURCE_ID`, `SOURCE_SHEET` и `WRITE_TOKEN`, затем добавь URL развёртывания и тот же токен в настройки трекера.
