import {extraChoice,extraTemporal,bindExtraControls,updateExtraChoice,validateExtraForm} from './tok-extra-controls.mjs';
import{esc as e,today,dateText,money,cents,dayOK}from'./model.mjs';
import{palette,applyTheme,colorNames,numDetails}from'./theme.mjs';
import{demoTools}from'./extras-demo.mjs';
const tools=[['budget','Бюджет'],['categories','Категории'],['rates','Рабочие часы'],['data','Данные'],['shop','Список покупок'],['reports','Рабочие отчёты'],['life','Личный прогресс'],['records','Управление записями'],['sync','Источники и очередь'],['apple','Импорт Apple Pay'],['device','Подключить устройство'],['theme','Оформление']];
const titles=Object.fromEntries(tools),kinds={expense:'Расход',income:'Выплата',work:'Часы'},units={pack:'шт.',kg:'кг',l:'л'},months=()=>today().slice(0,7);
const ctl=(label,name,val='',type='text',attrs='')=>{
 const required=/\brequired\b/.test(attrs),min=attrs.match(/\bmin="([^"]+)"/)?.[1],max=attrs.match(/\bmax="([^"]+)"/)?.[1];
 if(type==='date'||type==='month')return extraTemporal(label,name,type,val,{required,min,max});
 if(type==='number'){type='text';attrs=(required?'required ':'')+'inputmode="numeric" pattern="[0-9]+" maxlength="5" '+(min==null?'':'data-num-min="'+e(min)+'" ')+(max==null?'':'data-num-max="'+e(max)+'"')}
 if(type==='color'){type='text';attrs='class="tx-color" placeholder="#123456" minlength="7" maxlength="7" pattern="#[a-fA-F0-9]{6}" required spellcheck="false" autocapitalize="off"'}
 return `<label>${label}<input type="${type}" name="${name}" value="${e(val)}" ${attrs}></label>`;
};
const txt=(label,name,val='',max=2000)=>`<label>${label}<textarea name="${name}" rows="2" maxlength="${max}">${e(val)}</textarea></label>`;
const pick=(label,name,opts,v)=>extraChoice(label,name,opts,v);
const b=(label,act,id='',attr='')=>`<button type="button" data-x="${act}" data-id="${e(id)}" ${attr}>${e(label)}</button>`;
const form=(action,fields,label,id='')=>`<form novalidate data-xform="${action}" data-id="${e(id)}">${fields}<button type="submit">${e(label)}</button></form>`;
const ul=items=>`<ul class="xlist">${items.map(v=>'<li>'+v+'</li>').join('')}</ul>`;
const asOpts=Object.entries;
const detail=(name,body)=>`<details><summary>${e(name)}</summary>${body}</details>`;
const minput=(label,name,v='',required=true)=>ctl(label,name,v,'text',`inputmode="decimal" maxlength="13" ${required?'required':''}`);
const monetary=(v,allowZero=false)=>{if(allowZero&&/^0(?:[.,]0{1,2})?$/.test(String(v).trim()))return 0;let n=cents(v);if(n===null||n>1e11)throw Error('Проверьте сумму: не более двух знаков после запятой.');return n};
const asY=v=>String(v??0).replace('.',',');
const mainSections=[['budget','Бюджет','#settings-budget'],['categories','Категории','#settings-categories'],['rates','Часы','#settings-hours'],['data','Данные','#settings-data']];
const groupName=k=>['sync','device','records','apple','theme'].includes(k)?'data':k;
const hashSections={settings:'budget',tools:'budget','settings-budget':'budget','settings-categories':'categories','settings-hours':'rates','settings-data':'data','hours-source':'data','settings-sync':'sync','settings-device':'device','settings-records':'records','settings-apple':'apple','settings-appearance':'theme',shopping:'shop',reports:'reports',progress:'life',life:'life'};
const selectedHash=()=>{const key=location.hash.slice(1).toLowerCase();return Object.hasOwn(hashSections,key)?hashSections[key]:'budget'};
const useLink=(label,url,id='')=>`<a class="tx-settings-link" href="${url}" ${id?`data-xtool="${id}"`:''}><span>${label}</span><b aria-hidden="true">↗</b></a>`;
const menu=key=>mainSections.map(([id,text,url])=>`<a href="${url}" data-xtool="${id}" ${groupName(key)===id?'aria-current="page"':''}>${text}</a>`).join('');
const shortcuts=[['Список покупок','#shopping','shop'],['Рабочие отчёты','#reports','reports'],['Личный прогресс','#progress','life']];
const administrator=[['Источники и очередь','#settings-sync','sync'],['Подключить устройство','#settings-device','device'],['Управление записями','#settings-records','records'],['Apple Pay','#settings-apple','apple'],['Оформление','#settings-appearance','theme']];
let curMonth=months(),lastMode=null;
export function setExtrasSection(section){return Object.hasOwn(titles,section);}
export function renderExtras(s){
 if(lastMode!==s.mode){lastMode=s.mode;curMonth=months()}
 const area=selectedHash(),feature=shortcuts.some(x=>x[2]===area);
 return `<div class="xtools tx-settings" data-area="${area}" data-open="yes"><div class="tok-chapter"><h1>${feature?titles[area]:'Настройки'}</h1></div>${feature?'':`<nav class="tx-settings-nav" aria-label="Разделы настроек">${menu(area)}</nav>`}
 <section class="xpanel tx-settings-panel" aria-label="${feature?'Инструмент':'Выбранный раздел'}">${!mainSections.some(x=>x[0]===area)?`<a class="tx-settings-back" href="#settings-data">‹ ${feature?'Инструменты':'Данные'}</a>`:''}<h2 tabindex="-1" ${feature||mainSections.some(x=>x[0]===area)?'class="sr"':''}></h2><div class="xerr" role="alert" hidden></div><div class="xbody"></div></section>${s.mode==='demo'?'<button type="button" class="xexit" data-act="demo-exit">Выйти из демо</button>':''}</div>`;
}
const card=(title,body,opt='')=>`<section class="tx-settings-card ${opt}"><h3>${title}</h3>${body}</section>`;
const monthFor=(s,m)=>s.months?.[m]||{...((s.months||{})[Object.keys(s.months||{}).filter(k=>k<m).sort().at(-1)]||{salary:0,payStart:5,payEnd:15}),categories:((s.months||{})[Object.keys(s.months||{}).filter(k=>k<m).sort().at(-1)]?.categories||[]).filter(c=>!c.archived).map(c=>({...c}))};
const categoriesKey=name=>String(name||'').trim().normalize('NFC').toLocaleLowerCase('ru-RU');
const noBudget='<p class="xnote">Бюджет недоступен. <button type="button" data-x="reload">Обновить</button></p>';
function payments(s){
 const rs=s.records.filter(x=>x.kind==='income'&&!x.pending&&(x.category==='Зарплата'||x.payMonth)).sort((a,b)=>b.day.localeCompare(a.day)),last=rs[0];
 return card('Выплата', (last?`<div class="tx-pay-summary"><span>Последняя · ${e(dateText(last.day))}</span><strong>${money(last.cents)} BYN</strong></div>`:'')+
 detail('Записать выплату',form('salary-receipt',ctl('Дата поступления','date',today(),'date',`required max="${today()}"`)+minput('Получено, BYN','amount'),'Сохранить выплату'))+
 (last?detail('История выплат · '+rs.length,ul(rs.map(x=>detail(dateText(x.day)+' '+x.day.slice(0,4)+' · '+money(x.cents)+' BYN',form('salary-receipt',ctl('Дата поступления','date',x.day,'date',`required max="${today()}"`)+minput('Сумма, BYN','amount',asY(x.cents/100)),'Сохранить изменение',x.id)+b('Удалить выплату','drop-record',x.id))))):''));
}
function budget(s,m){
 if(!s.apiCaps?.budget)return noBudget;
 const cfg=monthFor(s,m);
 return `<div class="tx-settings-grid">${card('Общий лимит',form('limit',minput('От зарплаты до зарплаты, BYN','limit',s.periodLimit==null?'':asY(s.periodLimit),false)+'<small>Пустое поле снимает лимит.</small>','Сохранить лимит'))}
 ${card('План зарплаты',ctl('Месяц работы','xmonth',m,'month','required')+form('month',minput('Плановая сумма, BYN','salary',asY(cfg.salary))+'<span class="tx-setting-label">Ожидаемая выплата в следующем месяце</span><div class="xrow tx-two">'+ctl('С числа','start',cfg.payStart??5,'number','required min="1" max="28"')+ctl('По число','end',cfg.payEnd??15,'number','required min="1" max="28"')+'</div>','Сохранить план'))}${payments(s)}</div>`;
}
function categories(s,m){
 if(!s.apiCaps?.budget)return noBudget;
 const cfg=monthFor(s,m),active=cfg.categories.filter(c=>!c.archived),archive=cfg.categories.filter(c=>c.archived);
 const row=c=>`<details class="tx-cat-row"><summary><span>${e(c.name)}</span><span class="tx-cat-limit">${c.limit>0?e(money(Math.round(c.limit*100)))+' BYN':'Без лимита'}</span></summary>${form('category',ctl('Название','category',c.name,'text','required maxlength="50"')+minput('Лимит, BYN','limit',asY(c.limit))+pick('В списке расходов','archive',[['no','Показывать'],['yes','Скрыть']],c.archived?'yes':'no'),'Сохранить',c.name)}${c.archived?'':b('Удалить категорию','category-remove',c.name)}</details>`;
 return card('Категории расходов',ctl('Месяц','xmonth',m,'month','required')+(active.length?active.map(row).join(''):'<p class="xnote">Нет активных категорий.</p>')+
 `<details class="tx-add-category"><summary>＋ Добавить категорию</summary>${form('new-category',ctl('Название','category','','text','required maxlength="50"')+minput('Лимит, BYN','limit','0'),'Добавить')}</details>`+
 (archive.length?detail('Архив · '+archive.length,archive.map(row).join('')):''));
}
function rates(s){
 const future=new Date(today().slice(0,7)+'-01T12:00Z');future.setUTCMonth(future.getUTCMonth()+1);const next=future.toISOString().slice(0,7),rs=s.hourlyRates||[];
 const amount=s.rateCents==null?'—':e(money(s.rateCents))+' EUR/ч';
 const change=s.apiCaps?.budget?detail('Изменить ставку',form('rate',ctl('С какого месяца','from',next,'month',`required min="${next}"`)+minput('Ставка, EUR/ч','rate'),'Сохранить ставку')):'';
 const history=rs.length?detail('История ставок',ul(rs.map(r=>`<strong>${e(r.from)} · ${e(money(r.cents))} EUR/ч</strong>${r.from.slice(0,7)>=next?b('Отменить','cancel-rate',r.from):''}`))):'';
 const kinds=s.hourTypes?.length?`<ul class="tx-type-list">${s.hourTypes.map(t=>'<li>'+e(t)+'</li>').join('')}</ul>`:'<p>Нет доступных видов.</p>';
 const add=s.apiCaps?.typeCreationEnabled?detail('＋ Добавить вид работы',form('type',ctl('Название','type','','text','required maxlength="80"'),'Добавить')):'';
 return '<div class="tx-settings-grid">'+card('Почасовая ставка','<div class="tx-pay-summary"><span>Сейчас</span><strong>'+amount+'</strong></div>'+change+history)+card('Виды работы',kinds+add)+'</div>';
}
function dataSettings(s){
 const cash=s.cash,earliest=[today(),...s.records.filter(r=>['expense','income'].includes(r.kind)).map(r=>r.day)].sort()[0];
 const opening=s.apiCaps?.budget?detail('Начальный остаток',form('opening',ctl('Дата начала учёта','date',cash?.openingDate||earliest,'date',`required max="${earliest}"`)+minput('Остаток на начало дня, BYN','amount',asY(cash?.openingBalance)),'Сохранить остаток')):'';
 const connection=s.mode==='private'?`<details ${location.hash==='#hours-source'?'open':''}><summary>Подключение Google-таблицы</summary>${form('hours-source',ctl('URL развёртывания Apps Script','url','','url','required maxlength="400" autocomplete="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec"'),'Проверить и подключить')}</details>`:'';
 return `<div class="tx-settings-grid">${card('Бюджет и таблица',opening+connection+`<div class="tx-settings-actions">${b('Скачать бюджет · JSON','json-export')}${b('Скачать журнал · CSV','csv')}</div>`)}
 ${card('Управление',`<div class="tx-settings-links">${administrator.map(x=>useLink(...x)).join('')}</div>`)}
 ${card('Отдельные инструменты',`<div class="tx-settings-links">${shortcuts.map(x=>useLink(...x)).join('')}</div>`)}</div>`;
}
const csvCell=v=>{let t=String(v??'');if(/^[\s]*[=+@\-]/.test(t))t="'"+t;return '"'+t.replaceAll('"','""')+'"'};
function csv(s){const body=[['Дата','Вид записи','Категория','Сумма, BYN','Начало','Конец','Заметка'],...s.records.map(r=>[r.day,kinds[r.kind],r.category,r.cents==null?'':(r.cents/100).toFixed(2).replace('.',','),r.start,r.end,r.note])].map(row=>row.map(csvCell).join(';')).join('\r\n');const url=URL.createObjectURL(new Blob(['\ufeff',body],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='budget-'+today()+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}
function recs(s,term='',limit=25){const rows=s.records.filter(r=>r.kind!=='work'&&[r.day,r.note,r.category].join(' ').toLowerCase().includes(term.toLowerCase())).sort((a,b)=>b.day.localeCompare(a.day));return ul(rows.slice(0,limit).map(r=>`<strong>${e(r.category)} · ${e(money(r.cents))} BYN</strong><small>${e(r.day)} · ${e(kinds[r.kind])}${r.note?' · '+e(r.note):''}</small>${b('Удалить запись','drop-record',r.id)}`))+(rows.length>limit?b('Показать ещё','more-records'):'')+(!rows.length?'<p>Подходящих записей нет.</p>':'')}
function sync(s){const feedNames={primary:'Личный календарь',study:'Учёба',work_calendar:'Рабочий календарь',notion:'Notion',todoist:'Todoist'},feedStates={ok:'синхронизирован',failed:'ошибка загрузки',invalid:'ответ не распознан',expired:'сведения просрочены',stale:'сведения устарели',unconfigured:'не подключён'};const sourceNames={budget:'Бюджет',hours:'Таблица часов',feed:'Дела',marks:'Отметки',queue:'Очередь'},phases={draft:'На устройстве',unconfirmed:'Отправка не подтверждена',rejected:'Отклонено',archived:'В архиве очереди'};return '<p>Статус относится к последней загрузке. Отметка задачи меняет только этот дневник.</p>'+ul(Object.entries(sourceNames).map(([key,name])=>e(name)+': '+(s.mode==='demo'?'демо':s.unavailable?.includes(key)?'нет данных':'доступно')))+ul((s.sources||[]).map(v=>`<strong>${e(v.label||v.name||feedNames[v.source]||v.id||'Источник')}</strong><small>${e(feedStates[v.state]||v.status||'Нет сведений о статусе')}</small>`))+'<h3>Очередь записей</h3>'+((s.queue||[]).length?ul(s.queue.map(j=>`<strong>${e(kinds[j.kind]||j.kind)} · ${e(j.day)}</strong><small>${e(phases[j.phase]||j.phase)}</small>${j.phase!=='archived'?b(j.phase==='draft'?'Отправить черновик':'Сверить с источником','queue-check',j.id)+b('В архив очереди','queue-archive',j.id):''}`)):'<p>Очередь пуста.</p>')+'<h3>Выполненные дела</h3>'+((s.tasks||[]).some(t=>t.done)?ul(s.tasks.filter(t=>t.done).map(t=>e(t.title)+(s.apiCaps?.marks?b('Вернуть в дневник','task-undo',t.id):''))):'<p>В загруженной ленте нет отмеченных дел.</p>')+b('Обновить источники','reload')}
const qtyFields=(r={})=>'<div class="xrow">'+ctl('Количество','qty',asY((r.qty??1000)/1000),'text','inputmode="decimal" required maxlength="10"')+pick('Единица','unit',asOpts(units),r.unit||'pack')+'</div>';
export function estimatedPriceCents(row){const q=row?.quote;if(!q||!Number.isSafeInteger(q.priceCents)||q.priceCents<=0||!Number.isSafeInteger(row.qty)||row.qty<=0)return null;let factor;if(q.basis===row.unit)factor=row.qty/1000;else if(q.basis==='pack'&&q.pack?.unit===row.unit&&q.pack?.milli>0)factor=row.qty/q.pack.milli;else if(row.unit==='pack'&&q.pack?.unit===q.basis&&q.pack?.milli>0)factor=row.qty/1000*q.pack.milli/1000;else return null;return Math.round(factor*q.priceCents)}
function shop(s,items){const pending=items.filter(r=>!r.checked),known=pending.map(estimatedPriceCents).filter(Number.isSafeInteger),sum=known.reduce((a,b)=>a+b,0);const estimate=pending.length?'<p class="xnote">Оценка оставшихся покупок: '+(known.length?'<strong>'+e(money(sum))+' BYN</strong>':'цены пока неизвестны')+(known.length!==pending.length?' · без оценки: '+(pending.length-known.length):'')+'. Не расход журнала.</p>':'';return estimate+form('shop-add',ctl('Что купить','name','','text','required maxlength="100" placeholder="Например, молоко 2 л"')+b('Разобрать количество из названия','parse-quantity')+qtyFields(),'В список')+(items.length?ul(items.map(r=>`<strong>${r.checked?'✓ ':''}${e(r.displayName||r.name)}</strong><small>${e(asY(r.qty/1000))} ${e(units[r.unit])} · ${r.quote?e(money(r.quote.priceCents))+' BYN / '+e(units[r.quote.basis]):'без цены'}</small>${b(r.checked?'Вернуть в список':'Отметить покупку','shop-toggle',r.id)}${detail('Количество и цена',form('shop-edit',ctl('Название','name',r.name,'text','required maxlength="100"')+qtyFields(r),'Сохранить позицию',r.id)+form('shop-price',minput('Цена за единицу, BYN','price','')+pick('За что цена','basis',asOpts(units),r.unit),'Сохранить свою цену',r.id)+(s.mode==='private'?form('search-price',ctl('Поиск по каталогам','query',r.name,'text','maxlength="100" required'),'Найти цены',r.id):'<p>Онлайн-каталоги доступны в личном режиме.</p>')+`<div data-offers="${e(r.id)}"></div>`+(r.quote?b('Снять цену','remove-price',r.id):'')+b('Удалить позицию','shop-delete',r.id))}`)):'<p class="xnote">Список пуст. Добавьте первую покупку.</p>')+(items.some(r=>r.checked)?b('Удалить отмеченные','shop-clear'):'')}
function reports(date,rs){const kinds={morning:'Утренний',evening:'Вечерний',weekly:'Недельный'};return form('reports',ctl('Дата отчёта (пусто — последние)','date',date,'date'),'Показать отчёты')+(rs.length?ul(rs.filter(r=>Object.hasOwn(kinds,r.kind)&&dayOK(r.date)).map(r=>`<a href="/api/work-reports/open?kind=${e(r.kind)}&amp;date=${e(r.date)}" target="_blank" rel="noopener noreferrer">${e(kinds[r.kind])} · ${e(r.date)} ↗</a>`)):'<p class="xnote">Сохранённых отчётов за выбранный период нет.</p>')}
function apple(d){return `<p>Импорт покупок через команду iPhone: ${d.enabled?'подключён':'не подключён'}. Это запись расходов, не платёж.</p>`+b(d.enabled?'Заменить ключ':'Создать ключ','apple-key')+(d.enabled?b('Отозвать ключ','apple-revoke'):'')+detail('Как использовать ключ','<p>В личной команде iPhone оставьте прежний адрес приёма покупок основного Budget: <code>/api/apple-pay</code>. Адрес этого интерфейса не заменяет адрес получателя. Обновите только заголовок <code>Authorization: Bearer КЛЮЧ</code>. Не передавайте ключ в ссылке или сообщении.</p>')+'<h3>Требуют сверки</h3>'+((d.pending||[]).length?ul(d.pending.map(r=>`<strong>${e(r.merchant||'Покупка')} · ${e(r.amount)} ${e(r.currency||'валюта не указана')}</strong><small>${e(r.purchased_at)}</small>${form('apple-approve',minput('Фактическая сумма в BYN','amount',r.currency==='BYN'?r.amount:''),'Записать как расход',r.id)}${b('Отклонить','apple-discard',r.id)}`)):'<p>Все операции разобраны.</p>')}
const appearanceDetails=v=>{let c={...palette('paper'),...v};return detail('Своя палитра и параметры',form('custom-theme','<fieldset><legend>Цвета</legend>'+Object.entries(colorNames).map(([k,label])=>ctl(label,k,c[k],'color')).join('')+'</fieldset><fieldset><legend>Поверхности и поля</legend>'+Object.entries(numDetails).map(([k,[label,min,max]])=>ctl(label,k,c[k],'number',`min="${min}" max="${max}" required`)).join('')+'</fieldset>'+ctl('Свой фон · WebP до 72 КБ','backgroundFile','','file','accept="image/webp"')+pick('Текущий фон','bgMode',[['keep','Сохранить'],['remove','Снять фон']],'keep')+'<small>Файл синхронизируется только после сохранения. Внешние ссылки на фон не загружаются.</small>','Сохранить оформление'))};
function life(l,date){const d=l.data,c=d.campaign,dd=d.daily[date]||{quests:[],checkins:{},review:''};return detail('Цель и направление',form('life-direction',txt('К чему стремлюсь','vision',d.direction.vision)+txt('Чего избегаю','antiVision',d.direction.antiVision)+txt('Кем хочу быть','identity',d.direction.identity,800)+txt('Цель на год','yearGoal',d.direction.yearGoal,1200)+txt('Ограничения (по одному в строке)','constraints',d.direction.constraints.join('\n')),'Сохранить направление'))+detail(c.title||'Текущий проект',form('life-campaign',ctl('Проект','title',c.title,'text','required maxlength="120"')+txt('Результат','outcome',c.outcome,1200)+ctl('Начало','startDate',c.startDate,'date','required')+ctl('Завершение','endDate',c.endDate,'date','required')+ctl('Следующий шаг','nextStep',c.nextStep,'text','maxlength="300"')+ctl('Готовность, %','progress',c.progress,'number','required min="0" max="100"'),'Сохранить проект'))+detail('Оценка сфер',ul(d.areas.map(a=>form('life-area',ctl(e(a.name)+' · оценка от 0 до 10','score',a.score??'','number','min="0" max="10"')+txt('Заметка','note',a.note,500),'Обновить оценку',a.id))))+'<h3>Запись дня</h3>'+ctl('День дневника','lifeday',date,'date','required')+form('life-day',txt('Что откладывал','avoidance',dd.checkins.avoidance)+txt('Что получилось','result',dd.checkins.result)+txt('На что ушло время','waste',dd.checkins.waste)+txt('Итог дня','review',dd.review),'Сохранить запись')+ul(dd.quests.map(q=>e(q.title)+' · '+(q.done?'выполнено':'в плане')+' '+b(q.done?'Вернуть':'Выполнить','life-toggle',q.id)))+(dd.quests.length<5?form('life-quest',ctl('Новая задача дня','title','','text','required maxlength="180"'),'Добавить задачу'):'')}
const noDemo='<p>В демо нет подключения к этому источнику. Личные данные не загружаются.</p>';
const validScriptUrl=value=>typeof value==='string'&&value.length<=400&&/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(value);
async function settingsRequest(path,body){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),body?31000:15000);
 try{
  const res=await fetch(path,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:ctrl.signal,...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{method:'GET'})});
  const err=(message)=>Object.assign(new Error(message),{status:res.status});
  if(res.status===401||res.status===403)throw err('Личная сессия истекла. Подключите устройство.');
  if(!res.ok||res.headers.get('X-Platon-Offline'))throw err(body?'Источник не подтверждён. Обновите часы перед повтором.':'Свежую копию получить не удалось.');
  const raw=await res.json().catch(()=>null);
  if(!raw||typeof raw!=='object'||raw.error)throw err(body?'Подключение не подтверждено.':'Сервер не подтвердил копию.');
  return raw;
 }finally{clearTimeout(timer)}
}
function saveJSON(data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download='platon-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function demoCopy(s){
 return {months:s.months||{},transactions:s.records.filter(x=>x.kind==='expense'&&!x.pending).map(x=>({id:x.id,date:x.day,amount:x.cents/100,category:x.category,note:x.note||''})),cash:s.cash||null,periodLimit:s.periodLimit??null,hourlyRates:s.hourlyRates||[]};
}
const checkedAck=(r)=>{if(r?.saved!==true)throw Error('Подтверждение не получено. Проверьте состояние перед повтором.')};
export function bindExtras(shell,{state,adapter,refresh,notify}){let s=state,a=adapter;const root=shell.querySelector('.xtools');if(!root)return;bindExtraControls(root);if(s.mode==='demo'){try{({s,a}=demoTools(s,adapter))}catch{root.innerHTML='<h1>Настройки</h1><p role="alert">Не удалось прочитать демонстрационные настройки на этом устройстве. Личные данные не изменены.</p><button class="xexit" data-act="demo-exit">Выйти из демо</button>';return}}const $=q=>root.querySelector(q),body=$('.xbody'),heading=$('.xpanel h2'),err=$('.xerr');let area=root.dataset.area||'budget',stamp=0,busy=false,items=[],offers=new Map(),appleData,lifeData,lifeDate=today(),reportDate='',currentAppearance,term='',limit=25,confirmFn=null,confirmInvoker=null,secretTimer,destructSecret=()=>{};
const displayError=ex=>{if(!root.isConnected)return;err.hidden=false;err.textContent=ex?.message||'Не удалось выполнить действие. Проверьте соединение.'};
const timely=(tag)=>tag===stamp&&root.isConnected;
function validated(d,field){if(!Array.isArray(d?.[field]))throw Error('Источник вернул неполный ответ.');return d[field]}
function ask(question,go){confirmInvoker=document.activeElement?.matches?.('button,input,summary')?document.activeElement:confirmInvoker;confirmFn=go;root.querySelector('.xconfirm')?.remove();let node=document.createElement('div');node.className='xconfirm';node.innerHTML=`<p>${e(question)}</p><div class="xrow">${b('Подтвердить','yes')}${b('Отмена','no')}</div>`;body.prepend(node);node.scrollIntoView({block:'nearest'});node.querySelector('[data-x=no]').focus()}
function secret(value,label){destructSecret();let node=document.createElement('div');node.className='xbox xsecret';node.innerHTML=`<p>${e(label)}</p>${ctl('Одноразовое отображение','onetime','','text','readonly autocomplete="off" spellcheck="false" autocapitalize="off"')}${b('Скрыть','hide-secret')}`;body.prepend(node);const el=node.querySelector('input');el.value=value;el.focus();el.select();clearTimeout(secretTimer);const hide=()=>{el.value='';node.remove();clearTimeout(secretTimer);document.removeEventListener('visibilitychange',onHide);window.removeEventListener('pagehide',hide);window.removeEventListener('hashchange',hide);destructSecret=()=>{}};destructSecret=hide;window.addEventListener('hashchange',hide,{once:true});const onHide=()=>{if(document.hidden)hide()};document.addEventListener('visibilitychange',onHide);window.addEventListener('pagehide',hide,{once:true});secretTimer=setTimeout(hide,60000)}
async function paint(focus=false){destructSecret();const tag=++stamp;let r=area;confirmFn=null;offers.clear();err.hidden=true;heading.textContent=titles[r];body.innerHTML='<p role="status">Загрузка…</p>';try{let html;
if(r==='budget')html=budget(s,curMonth)+(s.mode==='private'&&s.apiCaps?.budget?'<div data-period-detail></div>':'');else if(r==='categories')html=categories(s,curMonth);else if(r==='rates')html=rates(s);else if(r==='data')html=dataSettings(s);
else if(r==='shop'){const rows=validated(await a.shopping(),'items');if(!timely(tag))return;items=rows;html=shop(s,items)}
else if(r==='records')html='<p>Исправляйте записи в <a href="#archive">Архиве</a>. Удалять здесь можно только расходы и выплаты.</p>'+b('Скачать журнал CSV','csv')+ctl('Найти по дате, категории или заметке','xsearch',term,'search')+'<div class="xrecords">'+recs(s,term,limit)+'</div>';
else if(r==='sync')html=sync(s);
else if(r==='device')html=s.mode==='demo'?noDemo:'<p>Выпустите одноразовую ссылку только для своего устройства. Тот, кто откроет ссылку, получит доступ к журналу.</p>'+b('Создать ссылку','device-pair');
else if(r==='reports')html=s.mode==='demo'?noDemo:reports(reportDate,validated(await a.reports(reportDate),'reports'));
else if(r==='apple'){if(s.mode==='demo')html=noDemo;else{let d=await a.apple();if(!timely(tag))return;validated(d,'pending');appleData=d;html=apple(d)}}
else if(r==='life'){if(s.mode==='demo')html=noDemo;else{let d=await a.life();if(!timely(tag))return;if(!Number.isSafeInteger(d?.revision)||d?.data?.schemaVersion!==1)throw Error('Данные дневника недоступны.');lifeData=d;html=life(d,lifeDate)}}
else if(r==='theme'){let d=await a.appearance();if(!timely(tag))return;currentAppearance=d.appearance;html='<p>Палитра меняет цвета журнала. Сохранённые фон и прочие параметры не удаляются.</p><div class="xrow">'+b('Светлая палитра','theme','paper')+b('Тёмная палитра','theme','night')+'</div>'+appearanceDetails(currentAppearance)}
if(!timely(tag))return;body.innerHTML=html;if(r==='budget'&&s.mode==='private'){const host=body.querySelector('[data-period-detail]');if(host)import('./period-detail.mjs').then(m=>{if(timely(tag)&&host.isConnected)return m.mountPeriodDetail(host,s)}).catch(()=>{if(host.isConnected)host.textContent='Расчёт зарплатного периода недоступен.'})}if(focus)heading.focus({preventScroll:true})}catch(ex){if(!timely(tag))return;body.innerHTML=b('Повторить загрузку','retry-read');displayError(ex)}}
async function reload(msg){const ok=await refresh();if(ok!==false)notify(msg);else notify('Ответ получен, но список не обновлён. Сверьте данные.')}
async function shopWrite(action,f){checkedAck(await a.shop(action,f));await paint();notify('Список покупок обновлён')}
async function lifeWrite(fn){const d=structuredClone(lifeData.data);fn(d);const res=await a.saveLife({revision:lifeData.revision,data:d});if(res?.revision!==lifeData.revision+1)throw Error('Запись не подтверждена.');await paint();notify('Дневник обновлён')}
const dayEntry=d=>(d.daily[lifeDate]??={quests:[],checkins:{avoidance:'',result:'',waste:''},review:''});
const editMonth=(fn)=>a.editBudget(d=>{const m=d.months[curMonth]??=structuredClone(monthFor(d,curMonth));fn(m,d)},s.budgetRevision);
function removePrompt(action,id){if(action==='drop-record'){const r=s.records.find(x=>x.id===id);if(!r||r.kind==='work')return;ask('Удалить '+(kinds[r.kind]||'запись').toLowerCase()+' «'+r.category+'» за '+r.day+' на '+money(r.cents)+' BYN? Отменить это нельзя.',async()=>{await a.dropRecord(id);await reload('Запись удалена')})}else if(action==='shop-delete'){const row=items.find(x=>x.id===id);if(row)ask('Удалить «'+row.name+'» из списка?',()=>shopWrite('delete',{id}))}else if(action==='shop-clear'){const ids=items.filter(x=>x.checked).map(x=>x.id);if(ids.length)ask('Удалить отмеченные позиции ('+ids.length+')?',()=>shopWrite('clear',{ids}))}}
async function use(action,id){if(action==='yes'){const fn=confirmFn;confirmFn=null;root.querySelector('.xconfirm')?.remove();if(fn)await fn();return}if(action==='no'){confirmFn=null;root.querySelector('.xconfirm')?.remove();if(confirmInvoker?.isConnected){confirmInvoker.focus()}else heading.focus();return}if(action==='hide-secret'){destructSecret();heading.focus();return}if(action==='retry-read')return paint();if(action==='reload')return reload('Источники обновлены');if(action==='csv'){csv(s);return}
if(action==='json-export'){
 if(s.mode==='demo'){saveJSON(demoCopy(s));return}
 let got;try{got=await settingsRequest('/budget.ashx')}catch(ex){if(ex.status===401||ex.status===403)await refresh();throw ex}
 if(!Number.isSafeInteger(got.revision)||!got.data?.months||typeof got.data.months!=='object'||Array.isArray(got.data.months)||!Array.isArray(got.data.transactions))throw Error('Копия бюджета неполная.');
 if(root.isConnected){saveJSON(got.data);notify('Копия бюджета скачивается')}return;
}
if(action==='category-remove'){
 const row=monthFor(s,curMonth).categories.find(c=>c.name===id);if(!row)return;
 const used=s.records.some(x=>x.kind==='expense'&&x.day.startsWith(curMonth)&&categoriesKey(x.category)===categoriesKey(id));
 return ask(used?'Скрыть категорию «'+id+'»? Расходы останутся в истории.':'Удалить категорию «'+id+'»?',async()=>{
  await editMonth((m,d)=>{const index=m.categories.findIndex(c=>c.name===id);if(index<0)throw Error('Категория изменилась.');
   if(d.transactions.some(x=>x.date.startsWith(curMonth)&&categoriesKey(x.category)===categoriesKey(id)))m.categories[index].archived=true;else m.categories.splice(index,1);
  });return reload(used?'Категория скрыта':'Категория удалена');
 });
}if(action==='more-records'){limit+=25;$('.xrecords').innerHTML=recs(s,term,limit);return}
if(['drop-record','shop-delete','shop-clear'].includes(action))return removePrompt(action,id);
if(action==='cancel-rate')return ask('Отменить запланированную ставку с '+id+'?',async()=>{await a.setRate({from:id,cancel:true});await reload('Изменение ставки отменено')});
if(action==='theme'){if(!['paper','night'].includes(id))return;let v=palette(id,currentAppearance);checkedAck(await a.setAppearance(v));applyTheme(v);currentAppearance=v;await paint();notify('Палитра сохранена');return}
if(action==='parse-quantity'){const f=body.querySelector('[data-xform=shop-add]'),{parseProductLine}=await import('./engine/shopping-parser.mjs');const parsed=parseProductLine(f.elements.name.value.trim());if(!Number.isFinite(parsed.value)||parsed.value<=0){notify('Количество не распознано. Укажите его в поле ниже.');f.elements.qty.focus();return}f.elements.name.value=parsed.name;updateExtraChoice(f.elements.unit,parsed.unit||'pack');f.elements.qty.value=asY(parsed.value);notify('Количество разобрано. Проверьте перед добавлением.');return}
if(action==='shop-toggle'){const row=items.find(x=>x.id===id);if(row)await shopWrite('toggle',{id,checked:!row.checked});return}
if(action==='remove-price')return ask('Снять сохранённую цену позиции?',()=>shopWrite('price',{id,quote:null}));
if(action==='apply-offer'){const item=offers.get(id);if(!item)return;await shopWrite('price',{id:item.rowId,quote:item.offer,checkedAt:item.offer.checkedAt});return}
if(action==='task-undo'){await a.task(id,false);return reload('Отметка дневника снята')}
if(action==='queue-check'){await a.retry(id);return reload('Запись сверена с источником')}
if(action==='queue-archive')return ask('Убрать запись из активной очереди? Это не отменяет отправку и не меняет таблицу.',async()=>{await a.acknowledgeQueue(id);await reload('Черновик в архиве очереди')});
if(action==='device-pair'){const res=await a.pair();if(!/^\/connect#[A-Za-z0-9_-]{43}$/.test(res?.path||''))throw Error('Ссылка не подтверждена.');secret(location.origin+res.path,'Откройте на своём устройстве. Срок: '+Number(res.expiresMinutes)+' мин. Здесь ссылка исчезнет через минуту.');return}
if(action==='apple-key'){const create=async()=>{const d=await a.appleAction('create');if(d?.enabled!==true||!/^[A-Za-z0-9_-]{43}$/.test(d.key||''))throw Error('Ключ не подтверждён.');await paint();if(root.isConnected&&area==='apple')secret(d.key,'Скопируйте ключ в свою команду iPhone. Он показан один раз и исчезнет через минуту.')};if(appleData.enabled)return ask('Заменить ключ? Прежняя команда перестанет работать до замены ключа.',create);return create()}
if(action==='apple-revoke')return ask('Отозвать ключ? Команда iPhone больше не сможет добавлять расходы.',async()=>{const d=await a.appleAction('revoke');if(d?.enabled!==false)throw Error('Отзыв не подтверждён.');await paint();notify('Ключ отозван')});
if(action==='apple-discard')return ask('Отклонить операцию без добавления расхода?',async()=>{const d=await a.appleAction('discard',{id});if(d?.ok!==true)throw Error('Отказ не подтверждён.');await paint();notify('Операция отклонена')});
if(action==='life-toggle')return lifeWrite(d=>{const q=dayEntry(d).quests.find(q=>q.id===id);if(!q)throw Error('Задача изменилась.');q.done=!q.done})}
async function submit(action,f,id){validateExtraForm(f);const val=Object.fromEntries(new FormData(f));if(action==='month'){const salary=monetary(val.salary,true)/100,start=Number(val.start),end=Number(val.end);if(!(start>=1&&end<=28&&start<=end))throw Error('Окно выплаты: с 1-го по 28-е, начало не позже окончания.');await editMonth(m=>Object.assign(m,{salary,payStart:start,payEnd:end}));await reload('Настройки месяца сохранены');return}
if(action==='limit'){const n=val.limit.trim()===''?null:monetary(val.limit)/100;await a.editBudget(d=>{d.periodLimit=n},s.budgetRevision);return reload('Лимит сохранён')}
if(action==='category'||action==='new-category'){
 const n=monetary(val.limit,true)/100,nm=val.category.trim(),key=categoriesKey(nm);
 if(!key||nm.length>50)throw Error('Укажите название категории.');
 await editMonth((m,d)=>{
  if(m.categories.some(c=>(action!=='category'||c.name!==id)&&categoriesKey(c.name)===key))throw Error('Такая категория уже есть.');
  if(action==='new-category'){if(m.categories.length>=100)throw Error('Не более 100 категорий в месяце.');m.categories.push({name:nm,limit:n});return}
  const c=m.categories.find(c=>c.name===id);if(!c)throw Error('Категория изменилась.');
  if(c.name!==nm)for(const tx of d.transactions){if(tx.date.startsWith(curMonth)&&categoriesKey(tx.category)===categoriesKey(id))tx.category=nm}
  c.name=nm;c.limit=n;c.archived=val.archive==='yes';
 });
 return reload('Категории сохранены');
}
if(action==='salary-receipt'){
 const amount=monetary(val.amount);
 if(!dayOK(val.date)||val.date>today())throw Error('Укажите дату полученной выплаты.');
 const existing=id&&s.records.find(x=>x.kind==='income'&&x.id===id);
 if(id&&!existing)throw Error('Выплата изменилась. Обновите бюджет.');
 if(s.records.some(x=>x.kind==='income'&&(x.category==='Зарплата'||x.payMonth)&&x.id!==id&&x.day.slice(0,7)===val.date.slice(0,7)))throw Error('За этот месяц выплата уже есть. Откройте её для правки.');
 await a.put({kind:'income',day:val.date,cents:amount,category:'Зарплата',note:''},existing?.id);
 return reload('Выплата сохранена');
}
if(action==='hours-source'){
 if(s.mode!=='private')return;
 if(s.unavailable?.includes('queue')||s.queue?.some(x=>x.kind==='work'&&x.phase!=='archived'))throw Error('Перед заменой источника сверьте записи часов в очереди.');
 const url=val.url.trim();
 if(!validScriptUrl(url))throw Error('Укажите ссылку Apps Script вида https://script.google.com/macros/s/…/exec.');
 return ask('Подключить эту Google-таблицу вместо текущей?',async()=>{
  let found;try{found=await settingsRequest('/hours.ashx',{url})}
  catch(ex){if(ex.status===401||ex.status===403){await refresh();throw ex}throw Error('Источник не подтверждён. Обновите часы перед повтором.')}
  if(found.connected!==true||found.data?.schemaVersion!==1||!Array.isArray(found.data.entries)||!Array.isArray(found.data.months))throw Error('Таблица не подтвердила подключение. Обновите часы перед повтором.');
  const field=f.elements.url;if(field)field.value='';
  return reload('Таблица часов подключена');
 });
}
if(action==='opening'){const date=val.date,n=monetary(val.amount,true)/100;if(!dayOK(date)||date>today()||s.records.some(r=>['expense','income'].includes(r.kind)&&r.day<date))throw Error('Дата не может быть в будущем или позже первой операции.');await a.editBudget(d=>{d.cash={...d.cash,openingDate:date,openingBalance:n,incomes:d.cash?.incomes||[]}},s.budgetRevision);return reload('Начальный остаток сохранён')}
if(action==='rate'){if(!dayOK(val.from+'-01')||val.from<=months())throw Error('Выберите будущий месяц.');const n=monetary(val.rate,true);if(n>1000000)throw Error('Ставка не может превышать 10 000 EUR/ч.');await a.setRate({from:val.from+'-01',cents:n});return reload('Будущая ставка сохранена')}
if(action==='type'){if(!val.type.trim())throw Error('Укажите название.');await a.addType(val.type.trim());return reload('Тип работы добавлен')}
if(action==='shop-add'||action==='shop-edit'){const unit=val.unit,n=String(val.qty).trim().replace(',','.');if(!/^\d+(\.\d{1,3})?$/.test(n))throw Error('Количество должно быть положительным, не более трёх знаков после запятой.');const qty=Math.round(Number(n)*1000);if(!qty||qty>1000000||unit==='pack'&&qty%1000)throw Error('Количество: до 1000 единиц. Для штук нужно целое число.');let name=val.name.trim();if(!name)throw Error('Введите название покупки.');if(action==='shop-add'){const key=f.dataset.key||(f.dataset.key=crypto.randomUUID());await shopWrite('add',{id:key,name,qty,unit});return}const row=items.find(x=>x.id===id);if(!row)throw Error('Позиция не найдена.');await shopWrite('edit',{id,name,qty,unit,quote:row.quote||null,checkedAt:row.quote?.checkedAt});return}
if(action==='shop-price'){const priceCents=monetary(val.price);if(priceCents>1000000)throw Error('Цена не должна превышать 10 000 BYN.');return shopWrite('price',{id,quote:{source:'manual',basis:val.basis,priceCents}})}
if(action==='search-price'){const q=val.query.trim(),results=await a.prices(q,{fresh:true}),products=validated(results,'products'),node=[...root.querySelectorAll('[data-offers]')].find(n=>n.dataset.offers===id);if(!node)return;
const asDate=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))?dateText(new Date(t).toISOString().slice(0,10)):'дата неизвестна';node.innerHTML=(results.unavailable?'<p>Магазины не ответили. Ниже могут быть сохранённые цены.</p>':'')+(products.length?ul(products.slice(0,15).map(p=>{let key=crypto.randomUUID();offers.set(key,{offer:p,rowId:id});return `<strong>${e(p.label)}</strong><small>${e(p.source)}${p.difference?' · '+e(p.difference):''} · ${e(money(p.priceCents))} BYN / ${e(units[p.basis])} · ${p.snapshot?'сохранено':'каталог'}, ${e(asDate(p.checkedAt))}</small>${b('Выбрать цену','apply-offer',key)}`})): '<p>Предложений не найдено.</p>');return}
if(action==='custom-theme'){let v={...palette('paper'),...currentAppearance};for(const k of Object.keys(colorNames)){if(!/^#[a-f0-9]{6}$/i.test(val[k]))throw Error('Проверьте цвета.');v[k]=val[k]}for(const [k,[,min,max]] of Object.entries(numDetails)){const n=Number(val[k]);if(!Number.isInteger(n)||n<min||n>max)throw Error('Проверьте параметры оформления.');v[k]=n}const file=val.backgroundFile;if(val.bgMode==='remove')v.backgroundImage='';else if(file?.size){if(file.size>72000||file.type!=='image/webp')throw Error('Выберите изображение WebP размером до 72 КБ.');v.backgroundImage=await new Promise((ok,no)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=()=>no(Error('Не удалось прочитать файл.'));reader.readAsDataURL(file)})}checkedAck(await a.setAppearance(v));applyTheme(v);currentAppearance=v;await paint();notify('Оформление сохранено');return}
if(action==='reports'){if(val.date&&!dayOK(val.date))throw Error('Проверьте дату отчёта.');reportDate=val.date;return paint()}
if(action==='apple-approve'){const amount=monetary(val.amount)/100;return ask('Добавить подтверждённый расход на '+asY(amount)+' BYN?',async()=>{const ack=await a.appleAction('approve',{id,amount});if(ack?.status!=='posted')throw Error('Расход не подтверждён. Сверьте операцию.');await reload('Расход подтверждён')})}
if(action==='life-direction'){const cons=val.constraints.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);if(cons.length>12||cons.some(t=>t.length>180))throw Error('Не более 12 ограничений, каждое до 180 символов.');return lifeWrite(d=>Object.assign(d.direction,{...val,constraints:cons}))}
if(action==='life-campaign'){if(val.startDate>val.endDate)throw Error('Дата окончания раньше начала.');return lifeWrite(d=>Object.assign(d.campaign,{...val,title:val.title.trim(),progress:Number(val.progress)}))}
if(action==='life-area')return lifeWrite(d=>{const ar=d.areas.find(x=>x.id===id);if(!ar)throw Error('Сфера не найдена.');Object.assign(ar,{score:val.score===''?null:Number(val.score),note:val.note,updatedAt:today()})});
if(action==='life-day')return lifeWrite(d=>Object.assign(dayEntry(d),{review:val.review,checkins:{avoidance:val.avoidance,result:val.result,waste:val.waste}}));
if(action==='life-quest')return lifeWrite(d=>{let day=dayEntry(d);if(day.quests.length>=5||!val.title.trim())throw Error('До пяти задач в день; название не должно быть пустым.');day.quests.push({id:crypto.randomUUID(),kind:'extra',title:val.title.trim(),done:false})})}
async function run(fn,node){if(busy)return;busy=true;err.hidden=true;if(node)node.disabled=true;try{await fn()}catch(ex){displayError(ex)}finally{busy=false;if(node)node.disabled=false}}
root.addEventListener('click',ev=>{const btn=ev.target.closest('button');if(!btn)return;if(btn.dataset.x)run(()=>use(btn.dataset.x,btn.dataset.id),btn)});
root.addEventListener('submit',ev=>{if(!ev.target.dataset.xform)return;ev.preventDefault();const f=ev.target;confirmInvoker=f.querySelector('[type=submit]');run(()=>submit(f.dataset.xform,f,f.dataset.id),f.querySelector('[type=submit]'))});
root.addEventListener('input',ev=>{if(ev.target.name==='xsearch'){term=ev.target.value;limit=25;$('.xrecords').innerHTML=recs(s,term,limit)}});
root.addEventListener('change',ev=>{if(ev.target.name==='xmonth'&&dayOK(ev.target.value+'-01')){curMonth=ev.target.value;paint().then(()=>root.querySelector('[data-tx-calendar=month] summary')?.focus({preventScroll:true}))}if(ev.target.name==='lifeday'&&dayOK(ev.target.value)){lifeDate=ev.target.value;paint().then(()=>root.querySelector('input[name=lifeday]')?.closest('details')?.querySelector('summary')?.focus({preventScroll:true}))}});
root.addEventListener('keydown',ev=>{if(ev.key!=='Escape')return;if(root.querySelector('.xconfirm')){use('no');return}if(root.querySelector('.xsecret')){use('hide-secret');heading.focus();return}});paint()}
