const fmt = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Minsk',year:'numeric',month:'2-digit',day:'2-digit'});
export const today = (now=new Date())=>fmt.format(now);
export const clock = (now=new Date())=>new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Minsk',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
export function dayOK(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||s<'2000-01-01'||s>'2099-12-31')return false;const d=new Date(s+'T12:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s}
export const offset=(s,n)=>{let d=new Date(s+'T12:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
export const weekStart=s=>offset(s,-((new Date(s+'T12:00Z').getUTCDay()+6)%7));
export const monStart=s=>s.slice(0,7)+'-01';
export const dateText=(s,opt={day:'numeric',month:'long'})=>dayOK(s)?new Intl.DateTimeFormat('ru-RU',{...opt,timeZone:'UTC'}).format(new Date(s+'T12:00Z')):'Без срока';
export const money=(n)=>new Intl.NumberFormat('ru-RU',{minimumFractionDigits:n%100===0?0:2,maximumFractionDigits:2}).format(n/100);
export function cents(s){let v=String(s??'').trim().replace(/\s/g,'').replace(',','.'); if(!/^\d{1,9}(\.\d{1,2})?$/.test(v))return null;let [a,b='']=v.split('.'),n=Number(a)*100+Number(b.padEnd(2,'0'));return n>0&&Number.isSafeInteger(n)?n:null}
export const hm=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
export const validClock=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t??'');
export function duration(a,b){if(!validClock(a)||!validClock(b)||a===b)return null;return (hm(b)-hm(a)+1440)%1440}
export function hhmm(min){return Math.floor(min/60)+':'+String(min%60).padStart(2,'0')}
export const timeWords=min=>Math.floor(min/60)+' ч'+(min%60?' '+(min%60)+' мин':'');
export function totals(records,from,to){let v={expense:0,income:0,mins:0,count:0};for(const r of records){if(r.day<from||r.day>to||r.pending)continue;if(r.kind==='work'){const d=duration(r.start,r.end)??(r.open!==true&&Number.isSafeInteger(r.minutes)&&r.minutes>0?r.minutes:null);if(!d)continue;v.mins+=d}else if(['expense','income'].includes(r.kind)&&Number.isSafeInteger(r.cents)&&r.cents>0){v[r.kind]+=r.cents}else continue;v.count++}return v}
export function chartDays(records,from,to){let a=[];for(let s=from;s<=to&&a.length<366;s=offset(s,1))a.push({day:s,...totals(records,s,s)});return a}
export function validate(data,records=[],opts={}){if(!dayOK(data.day))throw Error('Укажите существующую дату.');const common={day:data.day,note:String(data.note||'').trim().slice(0,250)};if(data.kind==='work'){let len=duration(data.start,data.end);const open=!data.end&&opts.allowOpen===true;if(!validClock(data.start)||(!len&&!open))throw Error('Укажите начало и конец смены или выберите «Без окончания».');if(open&&records.some(r=>r.kind==='work'&&r.open!==false&&validClock(r.start)&&!r.end&&r.id!==data.id))throw Error('Сначала завершите открытую смену.');const abs=r=>Date.parse(r.day+'T00:00Z')/60000+hm(r.start),beg=abs(data);if(records.some(r=>r.kind==='work'&&validClock(r.start)&&(r.end?validClock(r.end):r.open!==false)&&(!data.id||r.id!==data.id)&&beg<(r.end?abs(r)+duration(r.start,r.end):Infinity)&&abs(r)<(open?Infinity:beg+len)))throw Error('В это время уже есть рабочая запись. Проверьте начало и конец.');return {...common,kind:'work',category:data.category||'Работа',start:data.start,end:data.end}}let n=cents(data.amount);if(n===null)throw Error('Введите сумму больше нуля с точностью до копеек.');if(!['income','expense'].includes(data.kind))throw Error('Выберите тип записи.');return {...common,kind:data.kind,cents:n,category:String(data.category||'Другое').trim().slice(0,80)||'Другое'}}
export function safeLink(s){try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
export const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function normalizedTasks(a){let map=new Map();for(let x of a){if(!x||!x.title)continue;let key=x.canonicalId||(x.source||'')+':'+(x.id||x.url||[x.title,x.day,x.time].join('|'));if(!map.has(key))map.set(key,x)}return [...map.values()].filter(x=>!x.done).sort((a,b)=>(a.day||'9999').localeCompare(b.day||'9999')||(a.time||'24').localeCompare(b.time||'24')||(b.priority||0)-(a.priority||0)||a.title.localeCompare(b.title,'ru'))}
export const cats={work:['Работа'],expense:['Продукты','Кафе','Транспорт','Дом','Здоровье','Развлечения','Другое'],income:['Зарплата','Подработка','Возврат','Другое']};


export function categoriesFor(s,kind,date=today()){
 if(s.mode==='private'){if(kind==='work')return s.hourTypes||[];if(kind==='income')return ['Зарплата'];let m=date.slice(0,7),key=Object.keys(s.months||{}).filter(x=>x<=m).sort().at(-1);return key?(s.months[key]?.categories||[]).filter(c=>!c.archived).map(c=>c.name):[]}
 return s.categories?.[kind]||cats[kind]||[]
}
export function canWrite(s,cap,kind,edit=false){if(s.mode!=='private')return (edit?cap.edit:cap.write)!==false;return kind==='work'?!!s.apiCaps?.hours&&(!edit||!!s.apiCaps?.edit):!!s.apiCaps?.budget}
