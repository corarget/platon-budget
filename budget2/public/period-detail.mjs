import {inspectPeriod,paydayRunway} from './private.mjs';
import {today,dateText,esc,money,hhmm} from './model.mjs';
const byn=n=>n==null?'—':money(Math.round(n*100))+' BYN';
const amt=(s,blank=false)=>{const t=String(s??'').trim().replace(/[\s\u00a0\u202f]/g,'');if(blank&&!t)return 0;if(!/^-?\d{1,10}(?:[.,]\d{1,2})?$/.test(t))return null;let [w,d='']=t.replace(',','.').split('.');const n=(Math.abs(Number(w))*100+Number(d.padEnd(2,'0')))*(w.startsWith('-')?-1:1);return Math.abs(n)<=1e11?n:null};
const row=(k,v)=>'<li><span>'+esc(k)+'</span> <strong>'+esc(v)+'</strong></li>';
const list=rows=>'<ul class="xlist">'+rows.join('')+'</ul>';
export async function mountPeriodDetail(host,view){
 if(!host)return;const tag=Symbol();host._periodTag=tag;host.innerHTML='<p role="status">Сверяем периоды…</p>';let d;
 try{d=await inspectPeriod(view,today());}catch{if(host._periodTag===tag)host.innerHTML='<p role="alert">Не удалось рассчитать периоды по данным бюджета.</p>';return}
 if(host._periodTag!==tag||!host.isConnected)return;const m=d.money;if(!m){host.innerHTML='<p role="status">Бюджет недоступен. Итоги не рассчитаны.</p>';return}
 const num=(name,label,v='',placeholder='0,00')=>'<label>'+esc(label)+'<input name="'+name+'" type="text" inputmode="decimal" autocomplete="off" maxlength="24" value="'+esc(v)+'" placeholder="'+esc(placeholder)+'"></label>';
 const historical=m.periods.slice(0,12),w=m.sevenDays;
 host.innerHTML='<details><summary>До зарплаты</summary><div><p>Личный расчёт. Суммы ниже не меняют бюджет.</p>'+
 '<form data-runway>'+num('cash','На руках, BYN',m.balance==null?'':String(m.balance).replace('.',','),'Укажите остаток')+'<div class="xrow">'+num('bills','Будущие платежи, BYN')+num('reserve','Резерв, BYN')+'</div><button type="reset">Сбросить расчёт</button></form><div data-answer aria-live="polite"></div></div></details>'+
 '<details><summary>Итоги зарплатного периода</summary>'+list([row('На руках по записям',byn(m.balance)),row('Отложено по закрытым периодам',byn(m.saved)),row('Потрачено в периоде',byn(m.limits.spent)),row('Остаток лимита',byn(m.limits.remaining)),row('Окно выплаты',m.cycle.windowStart+' — '+m.cycle.target),row('Расходы за последние 7 дней',byn(w.total)),row('Предыдущие 7 дней',w.previousTracked?byn(w.previousTotal):'Нет полной истории')])+
 (historical.length?'<h3>История периодов</h3>'+list(historical.map(p=>row(dateText(p.start)+' – '+dateText(p.end),money(p.spentCents)+' BYN'))):'')+'</details>'+
 (d.forecast?'<details><summary>Прогноз часов к концу месяца</summary>'+list([row('При текущем темпе',hhmm(d.forecast.minutes)),row('Оценка заработка',d.forecast.eurCents===null?'—':money(d.forecast.eurCents)+' EUR'),...d.forecast.categories.map(x=>row(x.name,hhmm(x.minutes)))])+'<small>Оценка по зарегистрированным будням и выходным. Не выплата.</small></details>':'');
 const form=host.querySelector('[data-runway]'),out=host.querySelector('[data-answer]');function calculate(){const c=amt(form.elements.cash.value),b=amt(form.elements.bills.value,true),r=amt(form.elements.reserve.value,true);
 const result=paydayRunway(d.asOf,m.limits.lastPayment,c,b,r);out.innerHTML=result?list(result.rows.map(x=>row('До '+dateText(x.date)+' · '+x.days+' дн.',money(x.perDay)+' BYN/день'))):'<p>Укажите корректные суммы в BYN.</p>';}
 form.addEventListener('input',calculate);form.addEventListener('submit',e=>{e.preventDefault();calculate()});form.addEventListener('reset',()=>setTimeout(calculate,0));calculate();
}
