import {esc as e,today,dayOK} from './model.mjs';
let id=0;
const ruMonth=new Intl.DateTimeFormat('ru-RU',{month:'long',timeZone:'UTC'}),ruDay=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'],monthOK=v=>/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const timeOK=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const iso=d=>d.toISOString().slice(0,10),midpoint=x=>new Date(x+'T12:00:00Z');
const monthAt=(y,m)=>iso(new Date(Date.UTC(y,m,1,12))).slice(0,7);
const range=(x,min,max)=>(!min||x>=min)&&(!max||x<=max);
function limits(kind,{min,max}={}){
 if(kind==='date')return {min:min||'2000-01-01',max:max||'2099-12-31'};
 if(kind==='month')return {min:min||'2000-01',max:max||'2099-12'};
 return {min:'',max:''};
}
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
function fmt(kind,v){if(kind==='month'&&monthOK(v))return cap(ruMonth.format(midpoint(v+'-01')))+' '+v.slice(0,4);if(kind==='date'&&dayOK(v))return ruDay.format(midpoint(v));return v||'Не выбрано'}
export function extraChoice(label,name,opts,v,{draft=false}={}){
 return '<fieldset class="tx-choice" data-tx-choice><legend>'+label+'</legend><input type="hidden" name="'+e(name)+'" '+(draft?'data-dfield="'+e(name)+'"':'')+' value="'+e(v)+'"><div class="tx-options">'+opts.map(([k,t])=>'<button type="button" aria-pressed="'+(String(k)===String(v))+'" data-tx-option="'+e(k)+'">'+e(t)+'</button>').join('')+'</div></fieldset>';
}
export function extraTemporal(label,name,kind,v,opts={}){
 const {min,max}=limits(kind,opts),key='tx-'+(++id),attr=opts.draft?'data-dfield="'+e(name)+'"':'',safeV=String(v??'');
 if(kind==='time')return '<label class="tx-field">'+label+'<input type="text" name="'+e(name)+'" '+attr+' data-tx-time value="'+e(safeV)+'" inputmode="numeric" placeholder="ЧЧ:ММ" maxlength="5" autocomplete="off" spellcheck="false"></label>';
 return '<details class="tx-field tx-calendar" data-tx-calendar="'+kind+'" data-tx-min="'+e(min)+'" data-tx-max="'+e(max)+'" '+(opts.required?'data-tx-required':'')+'><summary><span>'+label+'</span><strong data-tx-read>'+e(fmt(kind,safeV))+'</strong></summary><input type="hidden" name="'+e(name)+'" '+attr+' value="'+e(safeV)+'"><div class="tx-picker" id="'+key+'"><div class="tx-grid-host"></div><label class="tx-direct-label" for="'+key+'-direct">Ввести вручную</label><div class="tx-direct"><input id="'+key+'-direct" type="text" data-tx-direct inputmode="text" autocomplete="off" spellcheck="false" maxlength="'+(kind==='date'?10:7)+'" placeholder="'+(kind==='date'?'ГГГГ-ММ-ДД':'ГГГГ-ММ')+'" value="'+e(safeV)+'"><button type="button" data-tx-set>Выбрать</button></div><p data-tx-error role="alert" hidden></p>'+(opts.required?'':'<button type="button" data-tx-clear>Снять дату</button>')+'</div></details>';
}
function setChoice(root,v,signal=true){
 const input=root.querySelector('input[type=hidden]');if(!input)return;input.value=v;
 root.querySelectorAll('[data-tx-option]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.txOption===v)));
 if(signal)input.dispatchEvent(new Event('input',{bubbles:true}));
}
export function updateExtraChoice(input,v){const wrap=input.closest('[data-tx-choice]');if(wrap)setChoice(wrap,v,false)}
function validator(box,v){const {txCalendar:k,txMin:min,txMax:max}=box.dataset;return (k==='date'?dayOK(v):monthOK(v))&&range(v,min,max)}
function normalize(v,kind){let s=v.trim();if(kind==='date'&&/^\d{2}\.\d{2}\.\d{4}$/.test(s))return s.split('.').reverse().join('-');if(kind==='month'&&/^\d{2}\.\d{4}$/.test(s))return s.split('.').reverse().join('-');return s}
function draw(box,anchor,focus){
 const kind=box.dataset.txCalendar,input=box.querySelector('input[type=hidden]'),min=box.dataset.txMin,max=box.dataset.txMax,host=box.querySelector('.tx-grid-host');
 let [y,m]=anchor.split('-').map(Number);m--;const isDate=kind==='date',current=monthAt(y,m),prev=isDate?monthAt(y,m-1):monthAt(y-1,0),next=isDate?monthAt(y,m+1):monthAt(y+1,11);
 const title=isDate?fmt('month',current):String(y);
 box.dataset.txAnchor=current;
 const nav=(dir,off,word)=>'<button type="button" data-tx-nav="'+dir+'" aria-label="'+word+'"'+(off?' disabled':'')+'>'+ (dir<0?'‹':'›') +'</button>';
 const control=(v,text)=>'<button type="button" data-tx-value="'+e(v)+'" aria-label="'+e(fmt(kind,v))+'" aria-pressed="'+(input.value===v)+'"'+(!validator(box,v)?' disabled':'')+'>'+e(text)+'</button>';
 let buttons='';
 if(isDate){const first=midpoint(current+'-01'),n=(first.getUTCDay()+6)%7,maxd=new Date(Date.UTC(y,m+1,0)).getUTCDate();buttons=weekdays.map(d=>'<span aria-hidden="true">'+d+'</span>').join('')+'<span aria-hidden="true"></span>'.repeat(n);for(let d=1;d<=maxd;d++)buttons+=control(current+'-'+String(d).padStart(2,'0'),String(d))}
 else{for(let n=0;n<12;n++){const val=monthAt(y,n);buttons+=control(val,cap(ruMonth.format(midpoint(val+'-01')).slice(0,3)))}}
 host.innerHTML='<div class="tx-calendar-nav">'+nav(-1,(isDate?prev+'-31':monthAt(y-1,11))<min,'Назад')+'<strong aria-live="polite">'+e(title)+'</strong>'+nav(1,(isDate?next+'-01':monthAt(y+1,0))>max,'Вперёд')+'</div><div class="tx-calendar-grid '+(isDate?'tx-days':'tx-months')+'">'+buttons+'</div>';
 if(focus){const requested=host.querySelector('[data-tx-nav="'+focus+'"]:not(:disabled)');(requested||host.querySelector('[data-tx-value]:not(:disabled)'))?.focus({preventScroll:true})}
}
function adopt(box,v){
 const input=box.querySelector('input[type=hidden]'),error=box.querySelector('[data-tx-error]'),direct=box.querySelector('[data-tx-direct]');
 if(v&&!validator(box,v)||!v&&box.hasAttribute('data-tx-required')){error.textContent='Проверьте формат и диапазон даты.';error.hidden=false;direct.setAttribute('aria-invalid','true');direct.focus();return}
 input.value=v;direct.value=v;direct.removeAttribute('aria-invalid');error.hidden=true;box.querySelector('[data-tx-read]').textContent=fmt(box.dataset.txCalendar,v);box.open=false;box.querySelector('summary').focus({preventScroll:true});input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));
}
function open(box){
 if(!box.open)return;
 const input=box.querySelector('input[type=hidden]'),min=box.dataset.txMin,max=box.dataset.txMax;
 let current=validator(box,input.value)?input.value.slice(0,7):today().slice(0,7);
 current=Math.max(0,+current.slice(0,4))<+min.slice(0,4)||current<min.slice(0,7)?min.slice(0,7):current>max.slice(0,7)?max.slice(0,7):current;
 draw(box,current);
}
export function bindExtraControls(root){
 root.addEventListener('toggle',ev=>{const box=ev.target;if(box.matches?.('[data-tx-calendar]'))open(box)},true);
 root.addEventListener('click',ev=>{
  const b=ev.target.closest('button');
  if(b?.hasAttribute('data-tx-option')){setChoice(b.closest('[data-tx-choice]'),b.dataset.txOption);return}
  const box=b?.closest('[data-tx-calendar]');if(!box)return;
  if(b.hasAttribute('data-tx-set'))return adopt(box,normalize(box.querySelector('[data-tx-direct]').value,box.dataset.txCalendar));
  if(b.hasAttribute('data-tx-clear'))return adopt(box,'');
  if(b.hasAttribute('data-tx-value'))return adopt(box,b.dataset.txValue);
  if(b.hasAttribute('data-tx-nav')){let [y,m]=(box.dataset.txAnchor||today().slice(0,7)).split('-').map(Number),n=Number(b.dataset.txNav);draw(box,box.dataset.txCalendar==='date'?monthAt(y,m-1+n):monthAt(y+n,m-1),n)}
 });
 root.addEventListener('keydown',ev=>{
  const box=ev.target.closest('[data-tx-calendar][open]');if(!box)return;
  if(ev.key==='Enter'&&ev.target.hasAttribute('data-tx-direct')){ev.preventDefault();ev.stopPropagation();adopt(box,normalize(ev.target.value,box.dataset.txCalendar))}
  if(ev.key==='Escape'){ev.stopPropagation();box.open=false;box.querySelector('summary').focus({preventScroll:true})}
 },true);
 root.addEventListener('input',ev=>{const input=ev.target;if(!input.hasAttribute('data-tx-time'))return;const numbers=input.value.replace(/\D/g,'').slice(0,4);const value=numbers.length>2?numbers.slice(0,2)+':'+numbers.slice(2):numbers;if(value!==input.value)input.value=value},true);
 root.addEventListener('focusout',ev=>{const input=ev.target;if(!input.hasAttribute('data-tx-time'))return;const numbers=input.value.replace(/\D/g,'');if(numbers.length===3){input.value='0'+numbers.slice(0,1)+':'+numbers.slice(1);input.dispatchEvent(new Event('input',{bubbles:true}))}if(input.value&&!timeOK(input.value))input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid')});
}
export function validateExtraForm(form){
 for(const el of form.elements){
  if(el.type==='hidden'||el.type==='submit'||el.type==='button'||el.disabled)continue;
  const n=el.value?Number(el.value):null,min=el.dataset?.numMin,max=el.dataset?.numMax;
  if(!el.validity?.valid||(n!==null&&(min!=null&&n<Number(min)||max!=null&&n>Number(max)))){
   el.focus({preventScroll:false});throw Error('Проверьте поле «'+(el.labels?.[0]?.textContent?.trim()||el.name)+'».');
  }
 }
 for(const box of form.querySelectorAll('[data-tx-calendar]')){
  const hidden=box.querySelector('input[type=hidden]'),direct=box.querySelector('[data-tx-direct]'),v=hidden.value,uncommitted=box.open&&normalize(direct.value,box.dataset.txCalendar)!==v;
  if(uncommitted||(v?!validator(box,v):box.hasAttribute('data-tx-required'))){
   box.open=true;direct.focus();
   throw Error(uncommitted?'Сначала выберите введённую дату.':'Проверьте дату.');
  }
 }
}
