import {today,dayOK,weekStart,offset,dateText,duration,timeWords,money,canWrite,esc as e} from './model.mjs';
import {monthForecast} from './engine/hours-forecast.mjs';
import {payoutWindow} from './engine/paycycle.mjs';
const date=(key,i)=>key+'-'+String(i).padStart(2,'0');
const keyOK=key=>typeof key==='string'&&dayOK(key+'-01');
const lastDay=key=>new Date(Date.UTC(+key.slice(0,4),+key.slice(5,7),0)).getUTCDate();
const minutes=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const label=key=>dateText(key+'-01',{month:'long',year:'numeric'}).replace(/ г\.$/,'');
const pct=(n,total)=>total?Math.round(n/total*100):0;
const clockDay=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const forms=(v,target)=>'<button type="button" class="tok-btn ink" data-kind="work" aria-expanded="'+v+'" aria-controls="'+target+'">+ Часы</button>';
const types=rows=>[...rows.entries()].map(([name,minutes])=>({name,minutes})).filter(v=>v.minutes>0).sort((a,b)=>b.minutes-a.minutes||a.name.localeCompare(b.name,'ru'));
function group(cats){const out=new Map();for(const t of Array.isArray(cats)?cats:[]){if(typeof t?.name==='string'&&t.name.trim()&&minutes(t.minutes)>0){const k=t.name.trim();out.set(k,(out.get(k)||0)+t.minutes)}}return out}
function knownMonth(s,key){return (s.hourMonths||[]).find(m=>m?.key===key)}
export function hoursRate(s,key,asOf=today()){
  if(s.unavailable?.includes('budget'))return null;
  if(Object.hasOwn(s.rateByMonth||{},key))return minutes(s.rateByMonth[key]);
  if(s.mode!=='private'||key===asOf.slice(0,7))return minutes(s.rateCents);
  if(s.rateCents===null||!Array.isArray(s.hourlyRates))return null;
  const r=s.hourlyRates.filter(x=>dayOK(x?.from)&&x.from.endsWith('-01')&&x.from<=key+'-01'&&minutes(x.cents)!==null).sort((a,b)=>b.from.localeCompare(a.from))[0];
  return r?minutes(r.cents):300;
}
export function monthHours(s,key,asOf=today()){
  const unavailable=s.unavailable?.includes('hours')||!keyOK(key)||key>asOf.slice(0,7);
  if(unavailable)return {key,days:[],minutes:null,activeDays:null,average:null,categories:[],eur:null,forecast:null};
  const stated=knownMonth(s,key),cap=key===asOf.slice(0,7)?+asOf.slice(-2):lastDay(key);
  const rows=(s.records||[]).filter(r=>r?.kind==='work'&&!r.pending&&dayOK(r.day)&&r.day.slice(0,7)===key&&+r.day.slice(-2)<=cap);
  const actual=new Map(), authoritative=new Map();
  for(const a of Array.isArray(stated?.days)?stated.days:[]){
    if(Number.isInteger(a?.day)&&a.day>=1&&a.day<=cap&&minutes(a.minutes)!==null)authoritative.set(a.day,{day:a.day,minutes:a.minutes,categories:types(group(a.categories))});
  }
  for(const r of rows){
    const len=duration(r.start,r.end)??(r.open!==true?minutes(r.minutes):null);
    if(!(len>0))continue;
    const day=+r.day.slice(-2),name=String(r.category||'Без типа').trim()||'Без типа';
    const a=actual.get(day)||{minutes:0,categories:new Map()};a.minutes+=len;a.categories.set(name,(a.categories.get(name)||0)+len);actual.set(day,a);
  }
  const days=Array.from({length:cap},(_,i)=>{
    const day=i+1,a=actual.get(day);
    return authoritative.get(day)||(a?{day,minutes:a.minutes,categories:types(a.categories)}:{day,minutes:0,categories:[]});
  });
  const wholeMonth=cap===lastDay(key),sourceSummaryOnly=wholeMonth&&authoritative.size===0&&stated&&minutes(stated.minutes)!==null;
  const sum=sourceSummaryOnly?stated.minutes:days.reduce((a,b)=>a+b.minutes,0);
  const active=sourceSummaryOnly&&minutes(stated.activeDays)!==null?stated.activeDays:days.filter(d=>d.minutes>0).length;
  const cats=sourceSummaryOnly?group(stated.categories):group(days.flatMap(d=>d.categories));
  const rate=hoursRate(s,key,asOf);
  const forecast=key===asOf.slice(0,7)?monthForecast(days,asOf):null;
  return {key,days,minutes:sum,activeDays:active,average:active?Math.round(sum/active):0,categories:types(cats),eur:rate==null?null:Math.round(sum/60)*rate,forecast:forecast?{...forecast,eurCents:rate===null?null:Math.round(forecast.minutes/60)*rate}:null};
}
export function weekHours(s,day=today(),asOf=today()){
  if(s.unavailable?.includes('hours')||!dayOK(day))return null;
  const start=weekStart(day),cache=new Map();
  let sum=0;
  for(let d=start;d<=day&&d<=asOf;d=offset(d,1)){
    const k=d.slice(0,7);
    if(!cache.has(k))cache.set(k,monthHours(s,k,asOf));
    sum+=cache.get(k).days[+d.slice(-2)-1]?.minutes||0;
  }
  return sum;
}
const fmt=v=>v==null?'—':timeWords(v);
const eur=v=>v==null?'—':money(v)+' €';
const datum=(id,title,value)=>'<div><span>'+title+'</span><strong id="'+id+'">'+value+'</strong></div>';
const worked=(s,iso)=>monthHours(s,iso.slice(0,7)).days[+iso.slice(-2)-1]?.minutes??(s.unavailable?.includes('hours')?null:0);
function switcher(keys,key){
  const at=keys.indexOf(key),p=keys[at-1],n=keys[at+1];
  return '<div class="ph-month"><button type="button" data-hours-month="'+(p||'')+'" aria-label="Предыдущий месяц" '+(p?'':'disabled')+'>‹</button><details class="ph-month-pop"><summary>'+e(label(key))+'</summary><div class="ph-month-list">'+[...keys].reverse().map(k=>'<button type="button" data-hours-month="'+k+'" data-hours-key="'+k+'" aria-pressed="'+(k===key)+'">'+e(label(k))+'</button>').join('')+'</div></details><button type="button" data-hours-month="'+(n||'')+'" aria-label="Следующий месяц" '+(n?'':'disabled')+'>›</button></div>';
}
function breakout(cats,total){
  if(!cats.length)return '<p class="ph-empty">'+(total?'Разбивки по типам нет.':'За этот период записей нет.')+'</p>';
  return '<table class="ph-table"><thead><tr><th scope="col">Тип работы</th><th scope="col">Доля</th><th scope="col">Время</th></tr></thead><tbody>'+cats.map(row=>'<tr><th scope="row">'+e(row.name)+'</th><td><div class="ph-share"><progress max="100" value="'+Math.min(100,pct(row.minutes,total))+'" aria-label="'+e('Доля '+row.name)+'"></progress><span>'+pct(row.minutes,total)+'%</span></div></td><td>'+fmt(row.minutes)+'</td></tr>').join('')+'</tbody></table>';
}
function ledger(s,u,list){
 return list.length?'<div class="ph-ledger">'+list.map(r=>{
   const recorded=duration(r.start,r.end)??(r.open!==true?minutes(r.minutes):null);
   const desc=r.start?(r.start+(r.end?'–'+r.end:'')):r.minutes>0?'Из таблицы':'';
   const mark=r.start&&!r.end&&recorded==null?'Нет окончания':fmt(recorded);
   const editable=canWrite(s,u.cap,'work',true)&&r.canEdit!==false, oldOpen=!!r.start&&!r.end&&recorded==null;
   return '<div class="ph-ledger-row"><time datetime="'+e(r.day)+'">'+e(dateText(r.day,{day:'numeric',month:'short'}))+'</time><div><strong>'+e(r.category||'Работа')+'</strong><span>'+e(desc)+'</span></div><b>'+mark+'</b>'+(editable?'<button type="button" class="ph-edit" '+(oldOpen?'data-close-work':'data-edit')+'="'+e(r.id)+'" aria-label="'+e((oldOpen?'Указать конец записи: ':'Изменить запись: ')+(r.category||'Работа')+', '+dateText(r.day)+' '+desc)+'">'+(oldOpen?'Указать конец':'Изменить')+'</button>':'')+'</div>';
 }).join('')+'</div>':'<p class="ph-empty">Записей пока нет.</p>';
}
const queueSlot=s=>s.queue?.some(r=>r.kind==='work')?'<details class="ph-panel ph-queue"><summary>Сверка очереди</summary><a href="#tools">Открыть ожидающие записи ↗</a></details>':'';
const reportSlot=(s,day='')=>s.mode!=='private'?'':day?'<div class="ph-reports" data-hours-report="'+day+'"></div>':'<details class="ph-panel ph-report-fold"><summary>Отчёты Playfood</summary><div class="ph-reports" data-hours-report=""></div></details>';
function overviewWeek(s,u,asOf,shown){
 const start=dayOK(u.hoursOverviewWeek)?weekStart(u.hoursOverviewWeek):weekStart(asOf),end=offset(start,6);
 const following=offset(start,7),prev=offset(start,-7),focused=shown>=start&&shown<=end?shown:'';
 const all=Array.from({length:7},(_,i)=>offset(start,i));
 const html=all.map(iso=>{
   const future=iso>asOf,v=future?null:worked(s,iso),read=future?'Впереди':fmt(v),name=dateText(iso)+', '+read;
   return '<button type="button" data-hours-over-day="'+iso+'" data-hours-over-label="'+e(name)+'" aria-controls="hours-overview-ledger" aria-label="'+e(name)+'" aria-pressed="'+(focused===iso)+'" '+(future?'disabled':'')+'><span>'+e(dateText(iso,{weekday:'short'}))+'</span><b>'+Number(iso.slice(-2))+'</b><strong>'+(future?'—':v==null?'—':clockDay(v))+'</strong></button>';
 }).join('');
 const hint=focused?dateText(focused)+', '+fmt(worked(s,focused)):'Выберите день';
 return '<details class="ph-panel ph-overview-week" '+(u.hoursWeekOpen?'open':'')+'><summary>Неделя по дням</summary><div class="ph-week-step"><button type="button" data-hours-over-week="'+prev+'" aria-label="Предыдущая календарная неделя">‹</button><button type="button" data-hours-over-week="'+weekStart(asOf)+'" '+(start===weekStart(asOf)?'disabled':'')+'>Сегодня</button><button type="button" data-hours-over-week="'+following+'" aria-label="Следующая календарная неделя" '+(following>asOf?'disabled':'')+'>›</button></div><p class="ph-preview ph-over-preview" data-hours-over-preview data-reset="'+e(hint)+'">'+e(hint)+'</p><div class="ph-calendar ph-seven" aria-label="Дни календарной недели">'+html+'</div></details>';
}
function forecastCard(s,m){
 const f=m.forecast;
 return '<section class="ph-panel ph-forecast"><h2>Прогноз до конца месяца</h2><dl><div><dt>Часы</dt><dd>'+(f?'≈ '+fmt(f.minutes):'—')+'</dd></div><div><dt>Заработок</dt><dd>'+(f?.eurCents!=null?'≈ '+eur(f.eurCents):'—')+'</dd></div><div><dt>Рабочих дней</dt><dd>'+(m.activeDays??'—')+'</dd></div><div><dt>Среднее за рабочий день</dt><dd>'+fmt(m.average)+'</dd></div></dl>'+(f?.categories?.some(x=>x.name!=='Без типа')?'<details><summary>Прогноз по типам работы</summary>'+breakout(f.categories,f.minutes)+'</details>':'')+'</section>';
}
function report(s,u,m,keys){
 const asOf=today(), chosen=m.days.find(x=>date(m.key,x.day)===u.hoursDay),month=u.hoursChart!=='trend', week=u.hoursRange?u.hoursRange==='week':!!globalThis.matchMedia?.('(max-width: 650px)').matches;
 const set=m.days, cap=set.length;let pick=chosen?date(m.key,chosen.day):'';
 const anchor=Number.isInteger(u.hoursWeekEnd)?u.hoursWeekEnd:(chosen?.day||cap);
 const end=week?Math.min(cap,Math.max(7,anchor)):cap,from=week?Math.max(1,end-6):1,show=month?set:set.slice(from-1,end),peak=Math.max(1,...show.map(x=>x.minutes));
 const payDates=new Set((s.cash?.incomes||[]).filter(r=>dayOK(r.date)).map(r=>r.date));
 const days=show.map(d=>{
   const iso=date(m.key,d.day),pay=payDates.has(iso),name=dateText(iso)+(pay?', выплата':'')+', '+fmt(d.minutes);
   return '<button type="button" data-hours-day="'+iso+'" data-hours-label="'+e(name)+'" aria-pressed="'+(iso===pick)+'" aria-controls="hours-day-detail" aria-label="'+e(name)+'" class="'+(iso===asOf?'is-today ':'')+(pay?'is-payday':'')+'">'+
   (month?'<span>'+d.day+'</span><strong>'+(d.minutes?clockDay(d.minutes):'—')+'</strong>':'<i style="--height:'+Math.max(2,Math.round(d.minutes*100/peak))+'%"></i><span>'+d.day+'</span>')+'</button>';
 }).join('');
 const shift=month?(new Date(m.key+'-01T12:00Z').getUTCDay()+6)%7:0;
 const payroll=payoutWindow({months:s.months||{}},m.key);
 const payday=(s.cash?.incomes||[]).filter(r=>r.month===m.key&&dayOK(r.date)).at(-1)?.date;
 const reportPay=s.unavailable?.includes('budget')?'':dayOK(payday)?'Выплата '+dateText(payday):'Окно выплаты: '+payroll.start+'–'+payroll.end+' · '+label(payroll.month);
 const daysLabel=show.length?dateText(date(m.key,show[0].day))+' – '+dateText(date(m.key,show.at(-1).day)):'';
 const chartToggle=(k,value,title,on)=>'<button type="button" data-hours-'+k+'="'+value+'" aria-pressed="'+on+'">'+title+'</button>';
 const future=month&&cap?Array.from({length:lastDay(m.key)-cap},(_,i)=>'<button type="button" class="is-future" disabled aria-label="'+e(dateText(date(m.key,cap+i+1))+', впереди')+'"><span>'+(cap+i+1)+'</span><strong>—</strong></button>').join(''):'';
 return '<div class="ph-report-top">'+switcher(keys,m.key)+(reportPay?'<span>'+e(reportPay)+'</span>':'')+'</div>'+
 '<section class="ph-panel ph-stats-summary"><div class="ph-main-stat"><span>Заработано по записям</span><strong id="hours-month-eur">'+eur(m.eur)+'</strong></div><div class="ph-report-metrics">'+datum('hours-month-total','Всего за месяц',fmt(m.minutes))+datum('hours-active','Рабочих дней',m.activeDays??'—')+datum('hours-average','В среднем за рабочий день',fmt(m.average))+'</div></section>'+
 (m.minutes==null?'':'<div class="ph-report-grid"><section class="ph-panel ph-activity"><div class="ph-head"><h2>'+(month?'Календарь часов':'График часов')+'</h2><div class="ph-choices" role="group" aria-label="Вид статистики">'+chartToggle('chart','calendar','Календарь',month)+chartToggle('chart','trend','График',!month)+'</div></div>'+
 (month?'':'<div class="ph-trendhead"><span>'+e(daysLabel)+'</span><div class="ph-choices" role="group" aria-label="Период графика">'+chartToggle('range','week','7 дней',week)+chartToggle('range','month','Месяц',!week)+'</div></div>'+(week?'<div class="ph-week-step" aria-label="Неделя графика"><button type="button" data-hours-week="'+Math.max(7,end-7)+'" aria-label="Предыдущая неделя" '+(from===1?'disabled':'')+'>‹</button><button type="button" data-hours-week="'+cap+'" '+(end===cap?'disabled':'')+'>'+(m.key===asOf.slice(0,7)?'Сегодня':'Конец месяца')+'</button><button type="button" data-hours-week="'+Math.min(cap,end+7)+'" aria-label="Следующая неделя" '+(end===cap?'disabled':'')+'>›</button></div>':''))+
 '<p class="ph-preview" data-hours-preview data-reset="'+e(chosen?dateText(pick)+', '+fmt(chosen.minutes):'Выберите день')+'">'+(chosen?e(dateText(pick)+', '+fmt(chosen.minutes)):'Выберите день')+'</p>'+
 (month?'<div class="ph-calendar" aria-label="Время по дням">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<span aria-hidden="true">'+x+'</span>').join('')+(shift?'<i style="grid-column:span '+shift+'" aria-hidden="true"></i>':'')+days+future+'</div>':'<div class="ph-trend'+(show.length>14?' ph-trend-dense':'')+'" role="group" aria-label="Время по дням"><div style="--count:'+Math.max(1,show.length)+'">'+days+'</div></div>')+
 '</section><section class="ph-panel" id="hours-day-detail" aria-label="Разбивка часов"><div class="ph-head"><div><h2>Разбивка '+(pick?'за '+e(dateText(pick)):'за месяц')+'</h2><p>Всего: '+fmt(chosen?chosen.minutes:m.minutes)+'</p></div>'+(pick?'<button type="button" class="ph-reset" data-hours-clear>Весь месяц</button>':'')+'</div>'+breakout(chosen?chosen.categories:m.categories,chosen?chosen.minutes:m.minutes)+(pick?reportSlot(s,pick):'')+'</section></div>');
}
export function hours(s,u,{formView}={}){
 const asOf=today(), current=asOf.slice(0,7);
 const known=[current,...(s.hourMonths||[]).map(x=>x?.key),...(s.records||[]).filter(r=>r?.kind==='work').map(x=>x.day?.slice(0,7))];
 const keys=[...new Set(known.filter(x=>keyOK(x)&&x<=current))].sort();
 const section=['today','journal','stats'].includes(u.hoursView)?u.hoursView:'today';
 const month=monthHours(s,keys.includes(u.hoursMonth)?u.hoursMonth:current,asOf), cur=month.key===current?month:monthHours(s,current,asOf);
 const form=u.form?.kind==='work'&&formView?formView(s,u):'';
 const shown=u.hoursRecordDay&&dayOK(u.hoursRecordDay)?u.hoursRecordDay:asOf;
 const work=(s.records||[]).filter(x=>x?.kind==='work'&&!x.pending&&dayOK(x.day)).sort((a,b)=>(b.day+b.start).localeCompare(a.day+a.start));
 const newButton=canWrite(s,u.cap,'work')?forms(!!form,'ph-entry'):'';
 const entry='<div id="ph-entry">'+form+'</div>';
 return '<div class="ph-root"><div class="ph-title"><h1>Часы</h1><button type="button" class="icon-btn refresh" data-act="refresh" aria-label="Обновить часы">↻</button></div><div class="ph-nav" role="group" aria-label="Разделы часов">'+[['today','Сегодня'],['journal','Все записи'],['stats','Статистика']].map(([key,title])=>'<button type="button" data-hours-view="'+key+'" aria-pressed="'+(section===key)+'">'+title+'</button>').join('')+'</div>'+
 (s.unavailable?.includes('hours')?'<p class="ph-empty" role="status">Таблица часов недоступна.</p>':'')+
 (section==='stats'?(form?entry:'')+report(s,u,month,keys):section==='journal'?
 '<section class="ph-panel"><div class="ph-head"><h2>Записи из таблицы</h2>'+switcher(keys,month.key)+'</div>'+(form?entry:'')+ledger(s,u,work.filter(r=>r.day.startsWith(month.key)))+'</section>':
 '<div class="ph-overview"><section class="ph-panel ph-primary"><div class="ph-head"><h2>Итоги месяца</h2><span>'+e(label(current))+'</span></div><div class="ph-main-stat"><span>Заработано по записям</span><strong id="hours-month-eur">'+eur(cur.eur)+'</strong></div><div class="ph-periods">'+datum('hours-day-total','Сегодня',fmt(worked(s,asOf)))+datum('hours-week-total','За неделю',fmt(weekHours(s,asOf,asOf)))+datum('hours-month-total','Часы за месяц',fmt(cur.minutes))+'</div><button type="button" class="ph-more" data-hours-view="stats">Подробная статистика ↗</button></section>'+
 '<div class="ph-entry"><section class="ph-panel ph-entry-head"><h2>Записать время</h2>'+newButton+'</section>'+entry+forecastCard(s,cur)+'</div>'+
 overviewWeek(s,u,asOf,shown)+'<section class="ph-panel ph-today" id="hours-overview-ledger"><div class="ph-head"><h2>'+(shown===asOf?'Сегодняшние записи':'Записи за '+e(dateText(shown)))+'</h2><button type="button" class="ph-more" data-hours-view="'+(shown===asOf?'journal':'today')+'">'+(shown===asOf?'Весь журнал ↗':'Сегодня')+'</button></div>'+ledger(s,u,work.filter(x=>x.day===shown))+'</section>'+queueSlot(s)+reportSlot(s)+'</div>')+'</div>';
}
const reportLabels={morning:'Утренние приоритеты',evening:'Вечерние итоги',weekly:'Итоги недели'};
function loadReports(host,adapter){
 if(!host||!adapter?.reports)return;
 const day=host.dataset.hoursReport||'';
 const title=day?'Отчёты за выбранный день':'Отчёты Playfood';
 if(host.dataset.loading)return;
 host.dataset.loading='true';host.innerHTML='<h3>'+title+'</h3><p role="status">Загрузка отчётов…</p>';
 Promise.resolve().then(()=>adapter.reports(day||undefined)).then(payload=>{
   if(!host.isConnected)return;
   if(!Array.isArray(payload?.reports))throw Error();
   const rows=payload.reports.filter(x=>dayOK(x?.date)&&Object.hasOwn(reportLabels,x.kind)&&(!day||x.date===day));
   host.innerHTML='<h3>'+title+'</h3>'+(rows.length?'<ul>'+rows.map(r=>'<li><a href="/api/work-reports/open?date='+r.date+'&amp;kind='+r.kind+'" target="_blank" rel="noopener noreferrer">'+reportLabels[r.kind]+' · '+e(dateText(r.date))+' ↗</a></li>').join('')+'</ul>':'<p>Сохранённых отчётов нет.</p>');
 }).catch(()=>{if(host.isConnected){host.innerHTML='<h3>'+title+'</h3><p role="status">Не удалось загрузить отчёты.</p><button type="button" class="ph-reset" data-hours-reports-retry>Повторить</button>';delete host.dataset.loading;}});
}
export function bindHours(shell,{s,u,redraw,readForm,adapter}={}){
 const host=shell?.querySelector('.ph-root');if(!host||host.dataset.bound)return;
 host.dataset.bound='true';
 const advance=async (target)=>{readForm?.();await redraw();if(target?.dataset?.hoursOverDay)shell.querySelector('[data-hours-over-day="'+target.dataset.hoursOverDay+'"]')?.focus({preventScroll:true});else if(target?.dataset?.hoursDay)shell.querySelector('[data-hours-day="'+target.dataset.hoursDay+'"]')?.focus({preventScroll:true});else if(target?.dataset?.hoursView)shell.querySelector('.ph-nav [data-hours-view="'+target.dataset.hoursView+'"]')?.focus({preventScroll:true});else if(target?.dataset?.hoursMonth)shell.querySelector('.ph-month summary')?.focus({preventScroll:true});else if(target?.dataset?.hoursChart)shell.querySelector('[data-hours-chart="'+target.dataset.hoursChart+'"]')?.focus({preventScroll:true});else if(target?.dataset?.hoursRange)shell.querySelector('[data-hours-range="'+target.dataset.hoursRange+'"]')?.focus({preventScroll:true});};
 host.addEventListener('click',ev=>{
   const b=ev.target.closest('button');if(!b||b.disabled)return;
   if(b.hasAttribute('data-hours-reports-retry')){loadReports(b.closest('[data-hours-report]'),adapter);return}
   const d=b.dataset;
   if(d.hoursView){u.hoursView=d.hoursView;u.hoursRecordDay='';if(d.hoursView==='today')u.hoursOverviewWeek='';u.hoursMonth='';u.hoursDay='';u.hoursWeekEnd=null;void advance(b)}
   else if(d.hoursMonth&&keyOK(d.hoursMonth)&&d.hoursMonth<=today().slice(0,7)){u.hoursMonth=d.hoursMonth;u.hoursDay='';u.hoursWeekEnd=null;void advance(b)}
   else if(d.hoursChart){u.hoursChart=d.hoursChart;void advance(b)}
   else if(d.hoursRange){u.hoursRange=d.hoursRange;u.hoursWeekEnd=null;void advance(b)}
   else if(d.hoursOverWeek&&dayOK(d.hoursOverWeek)&&d.hoursOverWeek<=today()){u.hoursOverviewWeek=d.hoursOverWeek;u.hoursWeekOpen=true;u.hoursRecordDay=d.hoursOverWeek===weekStart(today())?today():d.hoursOverWeek;void advance(b)}
   else if(d.hoursOverDay&&dayOK(d.hoursOverDay)&&d.hoursOverDay<=today()){u.hoursRecordDay=d.hoursOverDay;u.hoursWeekOpen=true;void advance(b)}
   else if(d.hoursWeek){const n=Number(d.hoursWeek);if(n>=1&&n<=31){u.hoursWeekEnd=n;void advance(b)}}
   else if(d.hoursDay&&dayOK(d.hoursDay)){u.hoursDay=u.hoursDay===d.hoursDay?'':d.hoursDay;void advance(b)}
   else if(b.hasAttribute('data-hours-clear')){u.hoursDay='';void advance(b)}
 });
 const hint=host.querySelector('[data-hours-preview]');
 const preview=ev=>{const b=ev.target.closest('[data-hours-day]');if(b&&hint)hint.textContent=b.dataset.hoursLabel;};
 const reset=ev=>{if(hint&&ev.target.closest('[data-hours-day]'))hint.textContent=hint.dataset.reset;};
 host.addEventListener('pointerover',preview);host.addEventListener('pointerout',reset);host.addEventListener('focusin',preview);host.addEventListener('focusout',reset);
 const weekHint=host.querySelector('[data-hours-over-preview]');
 const overPreview=ev=>{const b=ev.target.closest('[data-hours-over-day]');if(b&&weekHint&&!b.disabled)weekHint.textContent=b.dataset.hoursOverLabel;};
 const overReset=ev=>{if(weekHint&&ev.target.closest('[data-hours-over-day]'))weekHint.textContent=weekHint.dataset.reset;};
 host.addEventListener('pointerover',overPreview);host.addEventListener('pointerout',overReset);host.addEventListener('focusin',overPreview);host.addEventListener('focusout',overReset);
 const weeks=host.querySelector('.ph-overview-week');weeks?.addEventListener('toggle',()=>{u.hoursWeekOpen=weeks.open});
 for(const slot of host.querySelectorAll('[data-hours-report]')){const fold=slot.closest('details');if(!fold)loadReports(slot,adapter);else fold.addEventListener('toggle',()=>{if(fold.open)loadReports(slot,adapter)});}

}
