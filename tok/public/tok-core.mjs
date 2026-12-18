import {esc as e,today,dateText,monStart,weekStart,offset,timeWords,money,totals,chartDays,dayOK,canWrite} from './model.mjs';
import {cashLedger} from './engine/domain.mjs';
import {icon as i} from './icons.mjs';
const coilURL=new URL('./coil.webp',import.meta.url).pathname;
const dateFmt=(value,opt={day:'numeric',month:'long'})=>dateText(value,opt);
const link=(to,label)=>'<a class="tok-jump" href="#'+to+'" aria-label="'+label+'">'+i('arrow',18)+'</a>';
export const tokLogo='<a class="tok-logo" href="#diary" aria-label="ТОК: пульт"><svg viewBox="0 0 42 36" width="38" height="34" aria-hidden="true"><path fill="currentColor" d="M1 22 17 2h10L11 22zM12 30 33 4h9L22 30zM25 35l12-15h5L30 35z"/></svg>ТОК<span>.</span></a>';
const nav=[['diary','Пульт','diary'],['results','Динамика','results'],['archive','Журнал','archive'],['tools','Настройки','tools']];
export function tokFrame(s,u,content,label=''){return '<header class="tok-head">'+tokLogo+'<nav class="tok-nav" aria-label="Разделы">'+nav.map(([key,label,icon])=>'<a href="#'+key+'" '+(u.route===key?'aria-current="page"':'')+' aria-label="'+label+'">'+(key==='tools'?i(icon,17):'')+'<span>'+label+'</span></a>').join('')+'</nav><div class="tok-badges">'+(s.mode==='demo'?'<span class="tok-demo">Демо</span>':'')+label+'</div></header><main id="main" tabindex="-1">'+content+'</main>'}
export const total=amount=>Number.isSafeInteger(amount)?new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100):'—';
function balance(s,d){
 if(s.unavailable?.includes('budget'))return null;
 const raw=s.cash;
 if(s.mode==='demo'&&!raw)return 135000-totals(s.records,'2000-01-01',d).expense;
 if(!raw?.openingDate||!Number.isFinite(raw.openingBalance)||!Array.isArray(raw.incomes))return null;
 const x=cashLedger({cash:raw,transactions:s.records.filter(x=>x.kind==='expense'&&!x.pending&&Number.isSafeInteger(x.cents)).map(x=>({date:x.day,amount:x.cents/100}))},d).balance;
 return Number.isFinite(x)?Math.round(x*100):null;
}
function monthMin(s,d){
 if(s.unavailable?.includes('hours'))return null;
 let m=s.hourMonths?.find(x=>x.key===d.slice(0,7));
 if(d===today()&&Number.isSafeInteger(m?.minutes)){
   const future=totals(s.records,offset(d,1),offset(shiftMonth(d.slice(0,7),1)+'-01',-1)).mins;
   return Math.max(0,m.minutes-future);
 }
 return totals(s.records,monStart(d),d).mins;
}
const add=(s,u,k,t,opt='')=>'<button type="button" class="'+opt+'" data-kind="'+k+'" '+(canWrite(s,u.cap,k)?'':'disabled')+' aria-expanded="'+(u.form?.kind===k)+'" aria-controls="entry-region">'+t+'</button>';
export function tokHero(s,u,d){
 let badBudget=s.unavailable?.includes('budget'),flip=!!u.tokFlip,expense30=badBudget?null:totals(s.records,offset(d,-29),d).expense,free=balance(s,d),m=monthMin(s,d),wk=s.unavailable?.includes('hours')?null:totals(s.records,weekStart(d),d).mins,key=d.slice(0,7),rate=s.rateByMonth?.[key]??s.rateCents,earned=(m!=null&&Number.isSafeInteger(rate))?Math.round(m/60)*rate:null;
 return '<div class="tok-stations"><section class="tok-money'+(flip?' flipped':'')+'"><img class="tok-coil" src="'+coilURL+'" width="520" height="350" alt=""><h2>'+(flip?'Траты за 30 дней':'Остаток')+'</h2><strong id="tok-balance" class="tok-amount">'+total(flip?expense30:free)+' '+((flip?expense30:free)!=null?'<small>BYN</small>':'')+'</strong><div class="tok-money-actions">'+add(s,u,'expense','<span aria-hidden="true">+</span> Расход','tok-btn paper')+'<button type="button" class="tok-btn tok-flip" data-act="tok-flip" aria-pressed="'+flip+'">'+(flip?'Остаток':'Траты')+'</button></div></section><section class="tok-hours"><div><h2>Часы за месяц</h2><strong id="tok-month-hours" class="tok-amount">'+(m==null?'—':timeWords(m))+'</strong></div><div class="tok-work-actions">'+add(s,u,'work','<span aria-hidden="true">+</span> Часы','tok-btn ink')+'</div><div class="tok-week">'+(earned==null?'':'<div class="tok-earned"><span>По записям</span><strong>'+money(earned)+' €</strong></div>')+'<div><span>На неделе</span><strong id="tok-week-hours">'+(wk==null?'—':timeWords(wk))+'</strong></div></div></section></div>';
}
export function tokHeader(d,open){return '<div class="tok-chapter"><h1>Пульт</h1><div><button class="tok-date" type="button" data-act="open-date" aria-label="Выбрать день дневника" aria-expanded="'+open+'" aria-controls="tok-diary-picker">'+dateFmt(d)+' '+i('calendar',17)+'</button><button type="button" class="icon-btn refresh" data-act="refresh" aria-label="Обновить данные">'+i('refresh')+'</button></div></div>'}
export function parseDate(value,month=false){if(typeof value!=='string')return '';let raw=value.trim(),m;const todayVal=today().slice(0,modeLength(month));if(month){if((m=raw.match(/^(\d{2})[./](\d{4})$/)))raw=m[2]+'-'+m[1];return /^\d{4}-\d{2}$/.test(raw)&&dayOK(raw+'-01')&&raw<=todayVal?raw:''}
 if((m=raw.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/)))raw=m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
 return dayOK(raw)?raw:''}
const modeLength=month=>month?7:10;
export function calendar(kind,value,u,opts={}){
 const chosen=dayOK(value)?value:today(),at=u.tokCalendar?.[kind]||chosen.slice(0,7),first=at+'-01',len=new Date(Number(at.slice(0,4)),Number(at.slice(5,7)),0).getDate(),days=Array.from({length:len},(_,j)=>at+'-'+String(j+1).padStart(2,'0')),gap=(new Date(first+'T12:00Z').getUTCDay()+6)%7,max=opts.max||'',name=kind==='diary'?'День пульта':'Дата записи';
 return '<div class="tok-inline-cal" id="'+(kind==='diary'?'tok-diary-picker':'tok-entry-picker')+'"><div class="tok-cal-nav"><button type="button" data-cal-move="-1" data-cal-kind="'+kind+'" aria-label="Предыдущий месяц">‹</button><strong>'+dateFmt(first,{month:'long',year:'numeric'})+'</strong><button type="button" data-cal-move="1" data-cal-kind="'+kind+'" aria-label="Следующий месяц" '+(max&&at>=max.slice(0,7)?'disabled':'')+'>›</button></div><div class="tok-cal-days" role="group" aria-label="'+name+'">'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<span aria-hidden="true">'+x+'</span>').join('')+'<i class="tok-gap" style="grid-column:span '+gap+'" '+(!gap?'hidden':'')+'></i>'+days.map(x=>'<button type="button" '+(kind==='diary'?'data-pickday':'data-day')+'="'+x+'" aria-label="'+dateFmt(x)+'" aria-pressed="'+(x===chosen)+'" '+(max&&x>max?'disabled':'')+'>'+Number(x.slice(8))+'</button>').join('')+'</div></div>';
}
export function tokFormDay(f,u){return '<div class="tok-form-date"><div class="tok-date-short" role="group" aria-label="Быстрый выбор даты">'+[['Сегодня',today()],['Вчера',offset(today(),-1)]].map(([label,value])=>'<button type="button" data-day="'+value+'" aria-pressed="'+(f.day===value)+'">'+label+'</button>').join('')+'<button type="button" data-act="tok-form-date" aria-expanded="'+!!u.tokFormDate+'" aria-controls="tok-entry-picker">'+(f.day===today()||f.day===offset(today(),-1)?'Другая дата':e(dateFmt(f.day)))+' '+i('calendar',15)+'</button></div><input name="day" type="hidden" value="'+e(f.day)+'">'+(u.tokFormDate?calendar('entry',f.day,u):'')+'</div>'}
export function monthField(name,value,max=today().slice(0,7)){return '<label class="tok-month-field">Месяц<input type="text" name="'+name+'" value="'+e(value)+'" maxlength="7" placeholder="ГГГГ-ММ" autocomplete="off" spellcheck="false" aria-label="'+(name==='period'?'Месяц итогов':'Месяц журнала')+'"><span class="tok-month-step"><button type="button" data-month-shift="-1" data-month-field="'+name+'" aria-label="Предыдущий месяц">‹</button><button type="button" data-month-shift="1" data-month-field="'+name+'" aria-label="Следующий месяц" '+(value>=max?'disabled':'')+'>›</button></span></label>'}
export function shiftMonth(value,n){let base=new Date((value||today().slice(0,7))+'-01T12:00Z');if(!Number.isFinite(+base))return today().slice(0,7);base.setUTCMonth(base.getUTCMonth()+n);return base.toISOString().slice(0,7)}
export function mini(s,d){
 const days=chartDays(s.records,offset(d,-6),d),bad=s.unavailable?.includes('budget'),peak=Math.max(1,...days.map(x=>x.expense));
 return '<section class="tok-mini"><div class="subhead"><h2>Пульс трат</h2>'+link('results','Открыть динамику')+'</div><div class="tok-mini-total"><strong>'+total(bad?null:days.reduce((a,x)=>a+x.expense,0))+'</strong>'+(bad?'':' <span>BYN за 7 дней</span>')+'</div>'+(bad?'':'<div class="tok-bars" role="img" aria-label="Расходы по дням: '+days.map(x=>dateFmt(x.day)+', '+total(x.expense)+' BYN').join('; ')+'">'+days.map(x=>'<div><i style="height:'+((x.expense/peak)*77)+'%"></i><span>'+dateFmt(x.day,{weekday:'short'})+'</span></div>').join('')+'</div>')+'</section>';
}
export function spendPanel(s,u){
 const n=u.tokSpan===30?30:7,day=today(),from=offset(day,1-n),days=chartDays(s.records,from,day),max=Math.max(1,...days.map(x=>x.expense)),bad=s.unavailable?.includes('budget'),sum=days.reduce((a,x)=>a+x.expense,0),selected=days.find(x=>x.day===u.tokBar)||days.at(-1),by=new Map();
 for(const r of s.records){if(r.kind==='expense'&&r.day>=from&&r.day<=day&&!r.pending)by.set(r.category,(by.get(r.category)||0)+r.cents)}
 return '<section class="tok-spend"><div class="subhead"><h2>Расходы</h2><div class="tok-period" role="group" aria-label="Период расходов">'+[7,30].map(x=>'<button type="button" data-spend-span="'+x+'" aria-pressed="'+(x===n)+'">'+x+' дней</button>').join('')+'</div></div><div class="tok-amount" id="tok-spend-total">'+total(bad?null:sum)+(bad?'':' <small>BYN</small>')+'</div>'+(bad?'':'<div class="tok-chart" aria-label="Расходы по дням">'+days.map(x=>{let label=dateFmt(x.day)+' · '+total(x.expense)+' BYN';return '<button type="button" data-spend-day="'+x.day+'" title="'+label+'" aria-label="'+label+'" aria-pressed="'+(x.day===selected.day)+'"><i style="height:'+((x.expense/max)*100)+'%"></i></button>'}).join('')+'</div><div class="tok-chart-labels"><span>'+dateFmt(from)+'</span><output id="tok-chart-active">'+dateFmt(selected.day)+' · '+total(selected.expense)+' BYN</output><span>Сегодня</span></div>')+'</section>'+(bad||!by.size?'':'<section class="tok-cat"><div class="subhead"><h2>По категориям</h2></div>'+[...by].sort((a,b)=>b[1]-a[1]).map(([k,v])=>'<div><span>'+e(k)+'</span><meter min="0" max="'+sum+'" value="'+v+'" aria-label="'+e(k)+'"></meter><strong>'+total(v)+' BYN</strong></div>').join('')+'</section>');
}
