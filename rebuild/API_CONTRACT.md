# Контракты Platon Budget

Проверено 18.12.2026 по маршрутам действующего Cloudflare Worker v258, серверным обработчикам и контрактным тестам. Знак † отмечает расширения, подтверждённые в действующем Worker, но отсутствующие в базовом серверном исходнике. Проверка выполнялась чтением кода. Запросы к личным данным и проверка записи на рабочем сервере не проводились.

## Транспорт и доступ

Относительные пути от корня своего origin, credentials same-origin, cache no-store, POST с Content-Type application/json, UTF-8. Все пределы тела ниже в байтах. Секреты и персональные ответы не логировать. Приватные API требуют действующей cookie, исключения только для подключения и входящего импорта Apple Pay. Не вызывать Google Sheets напрямую. Проверять HTTP, JSON, поле error и предметное подтверждение. Обычно успех 200. Не считать HTML, редирект, таймаут, неполный JSON или X-Platon-Offline подтверждением записи.

- GET /connect отдаёт страницу входа. Одноразовая или личная ссылка несёт token во фрагменте #, очистить фрагмент из истории до дальнейших переходов. POST /connect (256) принимает {token}, 43 символа [A-Za-z0-9_-], отвечает {connected:true}, устанавливает __Host-platon на 180 дней, HttpOnly Secure SameSite=Lax Path=/. Неверный, повторно использованный одноразовый или истёкший ключ даёт 401.
- GET /devices для подключённого устройства. POST /api/devices/pair с {} возвращает {path,expiresMinutes:15}. Составить ссылку от текущего origin, показать только по запросу, разрешить скопировать и поделиться. Не сохранять токен.
- Защищённые страницы без сеанса получают 303 на /connect. API возвращает {error:string}. 400 — параметры или JSON, 401 — восстановить вход, 403 — отказ, в том числе чужой Origin, 404 — объект отсутствует, 405 — метод, 409 — конфликт, 413 — размер, 415 — формат, 422 — нельзя провести покупку, 502 — ошибка источника часов, 503 — сервис или зависимость недоступны. На 401/403 убрать личные данные из отображения и прервать операции. Не выдавать кэш за актуальные сведения. Не заменять неизвестный ответ пустым объектом.
- GET /setup доступен для первичного переноса, после заполнения базы 303 на /. POST /setup/import (2 200 000) исключительно для пустой базы, {budget:{revision,data},hoursUrl,googleToken,journal}. Токен непустой до 512 символов, journal до 200 объектов с requestId. 201 {imported:true,transactions:number,months:number}, повтор 409. Обычная копия бюджета не является архивом импорта.

## Бюджет

GET /budget.ashx → {revision,data}. POST /budget.ashx (1 950 000) → передать **полный** {revision,data} с неизменённой историей ставок, получить {revision} с увеличением на единицу, возможен также data. revision — целое безопасное ≥0. Не отбрасывать неизвестные поля. На 409 заново прочитать данные и сверить исходный объект до продолжения. Никакой записи поверх чужой версии.

~~~ts
type MonthKey = string  // YYYY-MM
type DateKey = string   // действительная YYYY-MM-DD
type Category = {name:string,limit:number,archived?:boolean}
type Month = {salary:number,categories:Category[],payStart?:number,payEnd?:number}
type Tx = {id:string,date:DateKey,amount:number,category:string,note?:string|null}
type Income = {id:string,month:MonthKey,date:DateKey,amount:number,countInBalance?:boolean}
type Budget = {
  months:Record<MonthKey,Month>, transactions:Tx[],
  cash?:null|{openingDate:DateKey,openingBalance:number,incomes:Income[]},
  periodLimit?:number|null, hourlyRates?:{from:DateKey,cents:number}[]
}
~~~

- Денежные поля бюджета — **числа в BYN**, до двух дробных разрядов, 0…1 000 000 000. amount и заданный periodLimit строго положительны. Строковый id длиной 1…100 уникален среди всех трат и поступлений.
- 1…600 месяцев, до 100 категорий в каждом, имена непустые до 50, уникальные без учёта регистра. 1 ≤ payStart ≤ payEnd ≤ 28, целые, по умолчанию 5 и 15. До 20 000 трат, category существует в месяце date, note до 200.
- openingDate не позже сегодня и первой траты. До 600 поступлений, по одному на существующий month, дата от начала учёта до сегодня включительно по Минску.
- † hourlyRates — до 600 строго возрастающих записей с первого числа месяца, cents — целые евроценты за час 0…1 000 000. POST /budget.ashx отдельной командой строго из двух полей {revision,hourlyRateChange:{from,cents}} либо {revision,hourlyRateChange:{from,cancel:true}}. Только будущие месяцы. Ожидать {revision,data}, перепроверить историю через GET при сомнении. Если команда недоступна, сохранить историю без изменений и сообщить об ограничении. Не имитировать команду перезаписью бюджета.

## Рабочее время

GET /hours.ashx?refresh=1 → {connected:true,data,recent}. POST /hours.ashx (10 000). Подключение {url} принимает только https://script.google.com/macros/s/<идентификатор>/exec, меняет источник после успешного чтения. Ответ как у GET. Не слать произвольные action.

~~~ts
type Cat = {name:string,minutes:number}
type Day = {day:number,minutes:number,sessions:number,categories:Cat[]}
type HoursMonth = {key:string,minutes:number,sessions:number,activeDays:number,
  categories:Cat[],days:Day[],warnings?:number,sheetMinutes?:number|null}
type Row = {date:string,start:string,end:string,category:string,requestId?:string,
  minutes?:number,sourceRow?:number,unfinished?:boolean}
type HoursData = {schemaVersion:1,months:HoursMonth[],entries?:Row[],allowedTypes?:string[],
  writeEnabled?:boolean,startEntryEnabled?:boolean,typeCreationEnabled?:boolean,
  editAllEnabled?:boolean,editReceiptsEnabled?:boolean,generatedAt?:string,
  sourceSheet?:string,scriptVersion?:string}
~~~

- recent — до 200 квитанций Row с requestId, savedAt, updatedAt. Может быть пустым при успешной записи. entries авторитетнее и включает ручные строки. Не складывать оба списка. При отсутствии entries помечать доступный журнал как неполный.
- При writeEnabled передавать {action:"entry",requestId,date,start,end,category,note:""}. Дата ISO, время HH:mm в 24-часовом формате. Открытая запись допускает end:"" только при startEntryEnabled. Тип из allowedTypes. В проверенном серверном скрипте запись ограничена 2026 годом, другие развёртывания могут отличаться. Сохранять введённое при отказе.
- При editAllEnabled и editReceiptsEnabled отправить те же поля с action:"edit" и дополнительно {operationId,originalDate,originalStart,originalEnd,originalCategory,originalRow}. originalRow — номер строкой или "". Снимок исходных значений точный, включая пустой конец. Для строки без requestId создать его. Оба идентификатора соответствуют [A-Za-z0-9_-]{10,100}. Повтор той же операции сохраняет оба, другая правка получает новый operationId. Правка только в рамках месяца. При завершении без других правок можно сохранить исходный тип. Неоднозначная или изменённая строка даёт 409. DELETE для часов отсутствует.
- При typeCreationEnabled отправить {action:"addType",category}. После trim 1…80 символов без перевода строки и начального =, +, @, -. Ответ всех трёх действий {connected:true,saved:true,edited:boolean,data,recent}, для edit требуется edited:true. Дополнительно в data возможны row, duplicate, typeAdded. Для сверки после сбоя читать свежие данные.

## План дня и отметки †

GET /today-feed.ashx → {nowMs:number,sources:[{source,state,updatedMs?}],items:[{id,source,title,start,end,url?}]}. Источники primary, study, notion, todoist, дополнительно work_calendar. Состояния ok, failed, invalid, expired, stale, unconfigured. id — 24 строчных hex. start и end — дата, ISO-время с зоной или null. У календарей оба обязательны, у рабочего календаря только интервал с положительной длительностью. Не раскрывать исходное название рабочего звонка.

GET /today-marks.ashx → {marks:string[]}, до 2048 ключей. POST /today-marks.ashx (256) строго {key,marked:boolean} → {key,marked}, проверить оба значения. Календарь c:<id>, Notion n:<id>, Todoist t:<id>:<срок>, где срок для null равен "-", дата остаётся YYYY-MM-DD, момент переводится в UTC через toISOString(). Ключ учитывает повторение. При 409 обновить ленту и отметки, не повторять устаревшее действие. Сбой чтения отметок запрещает изменение статуса. Не писать во внешние системы. При отсутствии этих маршрутов сообщить о недоступности соответствующей функции.

## Покупки и цены

GET /api/shopping → {items:[{id,name,displayName,qty,unit,checked,quote,autoUnit,legacyDefault}]}, от новых к старым. До 300 товаров. id соответствует [a-f0-9-]{36}. Имя 1…100 после trim. qty — целые тысячные единицы, priceCents — целые копейки BYN, оба 1…1 000 000. unit и basis принимают pack, kg, l. Для pack количество кратно 1000. unit:auto при вводе хранится как pack с autoUnit:true.

POST /api/shopping (16 384) → {saved:true}. Каждая строка перечисляет поля помимо action. После изменения перечитать список, поскольку условная запись может ничего не изменить.

| action | Поля и условия |
|---|---|
| add | id,name,qty,unit, разрешён auto. Повтор id не дублирует, предел списка даёт 409 |
| edit | id,name,qty,unit,quote,checkedAt?. При auto только quote:null |
| amount | id,qty,unit без auto |
| toggle | id,checked:boolean |
| price | id,quote,checkedAt?. null снимает оценку |
| estimate | id,name,unit,quote,checkedAt?,inferUnit?. Только каталог, для неизменённого некупленного товара без цены. Подстановка basis возможна для autoUnit или legacyDefault |
| delete | id |
| clear | ids:string[], максимум 300. Сервер удаляет именно переданные id |

GET /api/shopping/price?q=<кодированный запрос> → {query,products,unavailable}. Запрос 1…100. Наличие quick разрешает быстрый поиск по сохранённым данным, fresh обходит кэш. Возможны сохранённые предложения при unavailable:true. Quote — null, ручная {source:"manual",priceCents,basis} либо предложение {source,id,label,priceCents,basis,pack?,path?,url?,snapshot?,difference?,checkedAt?,manufacturer?,brand?}. Каталоги edostavka, green, sosedi. id предложения — положительное целое, pack — null или {unit:"kg"|"l",milli:number}. Передавать проверенное время checkedAt также на уровне запроса. Для подбора учитывать eligible, когда поле доступно.

## Прочие сервисы

- GET /api/work-reports?date=YYYY-MM-DD → {reports:[{kind,date}]}. Без date возвращаются последние доступные по виду. morning и evening совпадают по дате, weekly ищется с выбранной даты до +4 дней включительно. GET /api/work-reports/open?kind=…&date=… открывать навигацией, 303 в Google Docs или 404. Текст отчёта сервер не выдаёт.
- GET /api/apple-pay/settings → {enabled,pending:[{id,purchased_at,amount,currency,merchant}]} до 50. POST туда же (1024) с {action:"create"} создаёт или заменяет ключ и возвращает {enabled:true,key}, revoke → {enabled:false}, discard с id → {ok:true}, approve с id и amount в BYN → {status}. id здесь 64 строчных hex. Перечитать список и бюджет.
- Входящий POST /api/apple-pay (2048) для автоматизации с Authorization Bearer и отдельным ключом из 43 символов. {amount,currency?,merchant?,purchasedAt,id?,test?}. Положительная сумма до 1 млрд, BYN до двух знаков, иначе до трёх. Валюта из трёх букв, ISO 8601 с зоной и секундами, допустимо до +5 минут в пределах сегодня. id до 100 букв ASCII, цифр, точек, подчёркиваний и дефисов. Дедупликация по id либо сочетанию даты, суммы, валюты, продавца. test:true → {status:"test",received:true}. Иначе status posted, pending или discarded. BYN проводится автоматически, прочее требует подтверждения суммы BYN.
- GET /life.ashx → {revision,data}, для нового состояния revision=0. POST (500 000) полный {revision,data} → {revision} с увеличением на 1, возможен 409. data.schemaVersion=1. areas до 30 объектов {id,name,score,baseline,baselineDate,note,updatedAt}, уникальный id из букв ASCII, цифр, _ и - до 80, имя 1…60, оценки целые 0…10, score и updatedAt могут быть null, даты ISO, note до 500. direction содержит antiVision и vision до 2000, identity до 800, yearGoal до 1200, constraints до 12 строк по 180. campaign содержит title 1…120, outcome до 1200, startDate ≤ endDate, nextStep до 300, progress целое 0…100. daily — словарь до 500 дат со значениями {quests,checkins,review}. До пяти quests {id,kind,title,done}, уникальный в дне id 1…40, kind main/operations/personal/extra, title до 180, done логический. checkins содержит avoidance,result,waste. Каждое поле и review до 2000.
- GET /api/appearance → {revision,appearance,updatedAt}, пустое состояние 0,null,null. POST (122 880) полный {appearance} → {saved:true,revision}. Проверки предыдущей версии при записи нет. Формат пользовательских параметров сохранять независимо от разработки нового интерфейса. Поля canvasColor,panelColor,surfaceColor,inputColor,borderColor,textColor,mutedColor,accentColor в формате #RRGGBB. Целые backgroundOpacity и borderOpacity 0…100, overlayOpacity 0…80, panelOpacity, surfaceOpacity и inputOpacity 40…100, blur 0…24, radius 8…24, controlRadius 6…16, shadowOpacity 0…60. backgroundImage — пустая строка, допустимый HTTPS-адрес, data:image/webp;base64 либо linear-gradient до 100 000 символов. Не подставлять произвольный код.
