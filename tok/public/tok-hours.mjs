import {clock,today} from './model.mjs';
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const digits=/^([0-9]{1,2})([0-9]{2})$/;
const separated=/^([0-9]{1,2}):([0-9]{2})$/;
export function normalizeClock(input) {
  const raw=String(input??'').normalize('NFKC').trim();
  const match=raw.match(separated)||raw.match(digits);
  if(!match||+match[1]>23||+match[2]>59)return '';
  return match[1].padStart(2,'0')+':'+match[2];
}
const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
export function inspectWorkClocks(f={}) {
  const start=normalizeClock(f.start),end=normalizeClock(f.end);
  const base={start,end,minutes:null,overnight:false};
  if(!start)return {...base,field:'start',error:'Введите начало в формате ЧЧ:ММ, например 09:30.'};
  if(!end)return {...base,field:'end',error:'Введите конец в формате ЧЧ:ММ, например 17:45.'};
  if(start===end)return {...base,field:'end',error:'Начало и конец не могут совпадать.'};
  const diff=min(end)-min(start);
  return {start,end,minutes:(diff+1440)%1440,overnight:diff<0,field:null,error:''};
}
function intervalText(record) {
  if(record.minutes==null)return '';
  const hours=Math.floor(record.minutes/60),mins=record.minutes%60;
  const duration=[hours?hours+' ч':'',mins?mins+' мин':''].filter(Boolean).join(' ');
  return duration+(record.overnight?' · конец на следующий день':'');
}
export function workFields(f={}) {
  const info=inspectWorkClocks(f);
  return `<div class="tok-work-fields" data-tok-work><div class="times tok-work-times">
<label for="start">С<input required id="start" type="text" name="start" inputmode="numeric" enterkeyhint="next" autocomplete="off" spellcheck="false" maxlength="5" aria-label="С: начало работы" value="${e(f.start)}"></label>
<label for="end">До<input required id="end" type="text" name="end" inputmode="numeric" enterkeyhint="done" autocomplete="off" spellcheck="false" maxlength="5" aria-label="До: конец работы" value="${e(f.end)}"></label></div>
<output class="tok-work-duration" data-tok-duration for="start end" aria-live="polite">${intervalText(info)}</output></div>`;
}
export function normalizeWorkInput(input) {
  if(!input||!['start','end'].includes(input.name)||!input.closest?.('[data-tok-work]'))return false;
  const next=normalizeClock(input.value);
  if(next&&next!==input.value){input.value=next;return true}
  return false;
}
export function syncWorkFields(form) {
  const section=form?.querySelector('[data-tok-work]');
  if(!section)return null;
  const start=section.querySelector('[name=start]'),end=section.querySelector('[name=end]');
  const info=inspectWorkClocks({start:start.value,end:end.value});
  const output=section.querySelector('[data-tok-duration]');
  const text=intervalText(info);
  if(output.textContent!==text)output.textContent=text;
  return info;
}

export function initialWorkDraft(base={}, {record=null,resuming=false,now=new Date()}={}) {
  if(record||base.id!=null)return {...base};
  if(resuming&&(base.endAutofilled===false||(base.endAutofilled==null&&Object.hasOwn(base,'end'))))return {...base};
  return {...base,end:clock(now),endAutofilled:true};
}
// Confirmed use frequency, not hours or estimated earnings. Preserve source order on ties.
export function rankWorkTypes(types=[],records=[],asOf=today()) {
  const clean=x=>String(x??'').trim().normalize('NFC').toLocaleLowerCase('ru');
  const counts=new Map();
  for(const row of records){
    if(row?.kind!=='work'||row.pending||typeof row.day!=='string'||row.day>asOf)continue;
    const k=clean(row.category);if(k)counts.set(k,(counts.get(k)||0)+1);
  }
  return [...new Set(types)].map((name,index)=>({name,index,count:counts.get(clean(name))||0})).sort((a,b)=>b.count-a.count||a.index-b.index).map(x=>x.name);
}
