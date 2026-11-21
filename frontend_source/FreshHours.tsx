import {hasVisibleItems,readChoice,visibleItems} from './personalization';
import {LayoutItems} from './LayoutItems';
import {SquarePen,ChartNoAxesColumnIncreasing,List,ArrowUpRight, CalendarRange, Clock3} from 'lucide-react';
import WorkspaceHeader from './WorkspaceHeader';
import EntryScreen,{EntryComposer} from './EntryScreen';
import type {HoursOverview} from './Overview';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import DayCalendar,{calendarDate,dayLabel} from './DayCalendar';
import QuickDate from './QuickDate';
import HoursActivity,{formatHours as dur,formatHourClock,type HoursDay} from './HoursActivity';
import {payoutWindow,workedMonthForPayDate} from './paycycle';
import {Data,today,readPreference,setPreference,monthLabel,groupByDay,calendarWeekStart} from './domain';
import {newTransactionId} from './ids';import {normalizeTime} from './time';import {categoryColor,taskTypes,rankTaskTypes} from './chart-utils';
import {HourRow as Row,HourJob,restoreJobs,persistJobs,jobPayload,hourJobConfirmed,requestJSON} from './hour-outbox';
import {sameStart,visibleHourRows} from './hour-records';
type Cat={name:string,minutes:number};type HM={key:string,minutes:number,activeDays:number,sessions:number,categories:Cat[],days:HoursDay[]};
type HourDraft = Row & {endAutofilled?: boolean};
function initialHourDraft(): HourDraft {
 return {date:today(),start:'',end:'',category:''};
}
export function minutesThisWeek(months:HM[],date:string) {
 const start=calendarWeekStart(date);
 return months.reduce((total,month)=>total+month.days.reduce((minutes,day)=>{
  const key=calendarDate(month.key,day.day);
  return key>=start&&key<=date?minutes+day.minutes:minutes;
 },0),0);
}
export default function FreshHours({budget,active,reopen,onOverview}:{budget:Data|null,active:boolean,reopen:number,onOverview?:(summary:HoursOverview)=>void}){
 const [snapshot]=useState<any>(()=>readPreference('hoursSnapshot',null)),[jobs,setJobs]=useState<HourJob[]>(restoreJobs);const jobsRef=useRef(jobs),refreshGate=useRef(false),generation=useRef(0);
 const updateJobs=(fn:(items:HourJob[])=>HourJob[])=>{const next=fn(jobsRef.current);persistJobs(next);jobsRef.current=next;setJobs(next)};
 const [expandedTypes,setExpandedTypes]=useState(false),[addingType,setAddingType]=useState(false),[newType,setNewType]=useState(''),[typeBusy,setTypeBusy]=useState(false),[pending,setPending]=useState<Row|null>(()=>readPreference('hoursPending',null));
 const [data,setData]=useState<any>(snapshot?.data||null),[recent,setRecent]=useState<Row[]>(snapshot?.recent||[]),[view,setView]=useState('today'),[selected,setSelected]=useState(()=>readPreference('hoursMonth',today().slice(0,7))),[day,setDay]=useState<number|null>(null),[draft,setDraft]=useState<HourDraft>(initialHourDraft),[editing,setEditing]=useState<Row|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[note,setNote]=useState(''),[stamp,setStamp]=useState(snapshot?.stamp||''),[source,setSource]=useState(''),[connected,setConnected]=useState(!!snapshot?.connected),[offline,setOffline]=useState(!navigator.onLine);const lock=useRef(false), beforeEdit=useRef<HourDraft|null>(null),draftDay=useRef(today());
 const [editedRowKey,setEditedRowKey]=useState('');
 const [reportDisplay,setReportDisplay]=useState<'calendar'|'trend'>(()=>readChoice('hoursReportDisplay',['calendar','trend'] as const,'calendar'));
 useLayoutEffect(()=>{if(active){setReportDisplay(readChoice('hoursReportDisplay',['calendar','trend'] as const,'calendar'));changeView(readChoice('hoursStartView',['today','report','journal'],'today'));setDay(null)}},[active,reopen]);
 useEffect(()=>{setPreference('hoursMonth',selected);setDay(null)},[selected]);
 const adopt=(r:any,response:Response)=>{setConnected(!!r.connected||!!r.saved);setOffline(response.headers.get('X-Platon-Offline')==='1');if(r.data?.schemaVersion===1){const stamp=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Minsk'});setData(r.data);setRecent(r.recent||[]);
 const rows:Row[]=Array.isArray(r.data.entries)?r.data.entries:r.recent||[];
 if(!response.headers.get('X-Platon-Offline'))setPending(previous=>{
  if(previous&&rows.some(row=>row.end&&sameStart(previous,row)))return null;
  return previous;
 });
 setSelected(m=>r.data.months.some((x:HM)=>x.key===m)?m:r.data.months.at(-1)?.key||m);setStamp(stamp);if(!response.headers.get('X-Platon-Offline'))setPreference('hoursSnapshot',{data:r.data,recent:r.recent||[],stamp,connected:!!r.connected||!!r.saved})}};
 async function refresh(){if(lock.current||refreshGate.current)return;refreshGate.current=true;const version=generation.current;setLoading(true);try{const {result:r,response}=await requestJSON('./hours.ashx?refresh=1',{cache:'no-store'});if(version!==generation.current)return;adopt(r,response);setError('')}catch(e:any){if(version===generation.current)setError('Не удалось обновить часы. '+e.message)}finally{refreshGate.current=false;setLoading(false)}}
 useEffect(()=>{refresh();persistJobs(jobsRef.current);const timer=setInterval(()=>{if(!document.hidden)refresh()},30000),focus=()=>{if(!document.hidden)refresh()};window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);return()=>{clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)}},[]);
 useEffect(()=>{
  function updateDraftDate(){
   const date=today();
   if(editing||draftDay.current===date)return;
   draftDay.current=date;
   setDraft({date,start:'',end:'',category:''});
  }
  updateDraftDate();
  window.addEventListener('focus',updateDraftDate);
  document.addEventListener('visibilitychange',updateDraftDate);
  return ()=>{
   window.removeEventListener('focus',updateDraftDate);
   document.removeEventListener('visibilitychange',updateDraftDate);
  };
 },[editing]);
 useEffect(()=>{setPreference('hoursPending',pending)},[pending]);
 useEffect(()=>{if(lock.current)return;const job=jobs.find(j=>j.status==='queued');if(!job)return;lock.current=true;generation.current++;updateJobs(items=>items.map(j=>j.id===job.id?{...j,status:'sending',error:undefined}:j));
 (async()=>{try{if(job.verify){const checked=await requestJSON('./hours.ashx?refresh=1',{cache:'no-store'});if(!checked.response.headers.get('X-Platon-Offline')&&hourJobConfirmed(job,checked.result)){adopt(checked.result,checked.response);updateJobs(items=>items.filter(j=>j.id!==job.id));return}}const {result:r,response}=await requestJSON('./hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(jobPayload(job))},45000);if(!r.saved)throw Error('Сохранение не подтверждено');adopt(r,response);updateJobs(items=>items.filter(j=>j.id!==job.id))}catch(e:any){updateJobs(items=>items.map(j=>j.id===job.id?{...j,status:'failed',error:e.message}:j));window.dispatchEvent(new CustomEvent('platon-save-error',{detail:'Не удалось подтвердить запись часов. Она сохранена в разделе «Время» — можно повторить отправку.'}))}finally{lock.current=false;setLoading(false)}})();
 },[jobs]);

 async function createType(){const name=newType.trim();if(!name||typeBusy)return;if(lock.current){setError('Сначала дождись отправки часов, затем добавь тип');return}if(types.some(t=>t.toLowerCase()===name.toLowerCase())){setError('Этот тип задачи уже существует.');return}setTypeBusy(true);setError('');try{const {result:r,response}=await requestJSON('./hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'addType',category:name})},30000);if(!r.saved)throw Error('Добавление типа не подтверждено');adopt(r,response);setNewType('');setAddingType(false);setNote('Тип добавлен в таблицу')}catch(e:any){setError(e.message)}finally{setTypeBusy(false)}}
 const months:HM[]=data?.months||[],current=months.find(m=>m.key===today().slice(0,7)),td=current?.days.find(d=>d.day===+today().slice(-2)),month=months.find(m=>m.key===selected),types=taskTypes(data),sourceRows:Row[]=Array.isArray(data?.entries)?data.entries:recent, all=visibleHourRows(sourceRows),rows=all.filter(r=>r.date.startsWith(selected)).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)),category=draft.category;
 const weekMinutes=minutesThisWeek(months,today());
 const previousMonthMinutes=months.find(item=>item.key===workedMonthForPayDate(today()))?.minutes||0;
 useEffect(()=>{
  if(data)onOverview?.({todayMinutes:td?.minutes||0,weekMinutes,monthMinutes:current?.minutes||0,activeDays:current?.activeDays||0,previousMonthMinutes});
 },[data,td?.minutes,weekMinutes,current?.minutes,current?.activeDays,previousMonthMinutes,onOverview]);
 function change(key:string,value:string) {
  const suggestEnd = key==='start' && !editing;
  const start = suggestEnd && value.trim().length>=3 ? normalizeTime(value) : null;
  const current = start ? now() : '';
  const end = current===start ? '' : current;
  setDraft(previous=>{
   const next = {...previous,[key]:value,requestId:editing?.requestId};
   if(key==='end') next.endAutofilled=false;
   if(suggestEnd && (previous.endAutofilled || !previous.end.trim())) {
    next.end=end;
    next.endAutofilled=Boolean(end);
   }
   return next;
  });
  setNote('');
 }
 const rankedTypes=rankTaskTypes(types,all,months),popular=rankedTypes.slice(0,4),visibleTypes=expandedTypes?rankedTypes:[...new Set([...popular,...(category&&!popular.includes(category)?[category]:[])])];
 function submit(e:React.FormEvent){e.preventDefault();
 const start=normalizeTime(draft.start),end=draft.end.trim()?normalizeTime(draft.end):'';if(!start||end===null||start===end){setError('Укажи корректное начало и конец работы');return}
 if(end===''&&!data?.startEntryEnabled){setError('Для записи начала в таблицу обнови Code.gs до v11 и разверни новую версию');return}
 if(!category){setNote('Выбери тип задачи.');return}
 const {endAutofilled,...draftFields}=draft;
 const proposed={...draftFields,start,end,category};
 let original=editing;
 if(!original){
  if(all.some(r=>sameStart(r,proposed)&&(normalizeTime(r.end)||'')===end)){
   setError('Такая запись уже есть в журнале.');return;
  }
  const open=all.filter(r=>!r.end&&sameStart(r,proposed));
  if(open.length){
   original=open.length===1?editable(open[0]):null;
   if(!end||!original){setError('Это начало уже есть в журнале. Открой нужную запись, чтобы завершить её.');return}
  }
 }
 const entry={...proposed,requestId:original?.requestId||draft.requestId||newTransactionId()};
 if(jobsRef.current.some(j=>j.id===entry.requestId||(!original&&sameStart(j.entry,entry)&&j.entry.end===entry.end))){
  setError('Эта запись уже отправляется или ожидает повтора');return
 }
 const job:HourJob={id:entry.requestId,entry,original,status:'queued'},next=[...jobsRef.current,job];
 if(!persistJobs(next)){setError('Не удалось сохранить запись в браузере. Форма сохранена.');return}
 jobsRef.current=next;setJobs(next);
 if(editing){
  stopEdit();
 }else{
  setPending(null);
  setDraft(initialHourDraft());
 }
 setError('');setNote('');setExpandedTypes(false);setAddingType(false);
 }

 const todayRows=all.filter(r=>r.date===today()).sort((a,b)=>b.start.localeCompare(a.start)),displayToday=todayRows.slice(0,3);
 const editable=(r:Row)=>{if(jobs.some(j=>j.id===r.requestId||(j.original?.sourceRow&&j.original.sourceRow===r.sourceRow)||(j.original&&j.original.date===r.date&&j.original.start===r.start&&j.original.end===r.end&&j.original.category===r.category)))return null;const matches=recent.filter(s=>s.requestId&&s.date===r.date&&s.start===r.start&&s.end===r.end&&s.category===r.category);return matches.length===1?{...r,...matches[0]}:data?.editAllEnabled&&r.sourceRow&&normalizeTime(r.start)&&(!r.end||normalizeTime(r.end))?{...r,requestId:newTransactionId()}:null};
 function stopEdit(){
  if(beforeEdit.current)setDraft(beforeEdit.current);
  beforeEdit.current=null;setEditing(null);setEditedRowKey('');setError('');setNote('');
 }
 function editRow(r:Row,key:string){
  if(!beforeEdit.current)beforeEdit.current=draft;
  setEditing(r);setEditedRowKey(key);setDraft(r);setError('');setNote('');
  if(view==='today')requestAnimationFrame(()=>document.getElementById('hour-form')?.scrollIntoView({behavior:'smooth',block:'nearest'}));
 }
 function changeView(next:string) {
  window.scrollTo(0,0);
  if(next===view)return;
  stopEdit();
  setView(next);
 }
 const clockMinutes=(s:string)=>{const v=normalizeTime(s);return v?+v.slice(0,2)*60+(+v.slice(3)):null},startValue=clockMinutes(draft.start),endValue=clockMinutes(draft.end),preview=startValue!==null&&endValue!==null?(endValue-startValue+1440)%1440:0,unfinishedRow=all.find(r=>!r.end&&r.start&&!jobs.some(j=>j.original&&sameStart(j.original,r)));
 const payout=payoutWindow(budget||{months:{},transactions:[]},selected||today().slice(0,7));
 const now=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Minsk',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 const hourForm=<form className="hour-form" aria-label={editing?'Редактирование часов':'Запись часов'} onSubmit={submit} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.currentTarget.requestSubmit()}}}>
 <fieldset disabled={typeBusy}>
  <QuickDate date={draft.date} onChange={date=>change('date',date)}/>
  <div className="form-grid">{(['start','end'] as const).map((key,i)=><label key={key}>{i?'До':'С'}<div className="time-field"><input aria-label={i?'Конец работы':'Начало работы'} autoComplete="off" inputMode="numeric" value={draft[key]} maxLength={5} onClick={()=>{if(key==='end'&&draft.endAutofilled)change('end','')}} onChange={e=>change(key,e.target.value)} onBlur={()=>{const v=normalizeTime(draft[key]);if(v&&v!==draft[key])change(key,v)}} required={key==='start'}/><button type="button" onClick={()=>change(key,now())}>Сейчас</button></div></label>)}</div><div className="entry-preview"><span>{preview?'Длительность: '+dur(preview):'Укажи начало и конец'}</span>{preview>0&&startValue!==null&&endValue!==null&&endValue<startValue&&<small>Окончание на следующий день</small>}</div><div className="type-picker"><span className="field-title">Тип задачи</span><div className="chips">{visibleTypes.map(c=><button type="button" aria-pressed={category===c} style={{'--task-color':categoryColor(c)} as React.CSSProperties} className={category===c?'selected':''} key={c} onClick={()=>change('category',c)}>{c}</button>)}</div><div className="type-actions"><button type="button" className="type-toggle" aria-expanded={expandedTypes} onClick={()=>{
  setExpandedTypes(!expandedTypes);
  if(expandedTypes)setAddingType(false);
 }}><span>{expandedTypes?'Свернуть':'Все типы ('+types.length+')'}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{transform:expandedTypes?'rotate(180deg)':undefined}}><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></button></div>
 {expandedTypes&&<div className="type-creation">
  <button type="button" className="type-add" aria-expanded={addingType} onClick={()=>setAddingType(v=>!v)}>＋ Новый тип</button>
  {addingType&&<div className="new-type"><input aria-label="Название нового типа" placeholder="Название типа" maxLength={80} value={newType} onChange={e=>setNewType(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();createType()}}}/><button type="button" className="secondary" disabled={!newType.trim()||typeBusy||!data?.typeCreationEnabled} onClick={createType}>{typeBusy?'Добавляю…':'Добавить'}</button>{!data?.typeCreationEnabled&&<small>Для добавления типов обнови отдельный Code.gs до v9.</small>}</div>}
 </div>}</div><button className="primary wide" disabled={!connected||offline||!data?.writeEnabled}>{editing?(editing.end?'Сохранить изменения':draft.end.trim()?'Завершить запись':'Сохранить начало'):!draft.end.trim()?'Записать начало':'＋ Записать часы'}</button>{editing?<button type="button" className="quiet" onClick={stopEdit}>Отменить</button>:<p className="hint" role="status" aria-live="polite">{note||'Без конца — запишем дату, начало и тип в таблицу. Завершить можно позже.'}</p>}</fieldset></form>;
 const renderRow=(r:Row,i:number,journal=false)=>{
  const key=r.requestId||(r.sourceRow?'sheet-'+r.sourceRow:r.date+r.start+i);
  const original=editable(r), a=clockMinutes(r.start), b=clockMinutes(r.end);
  const duration=r.minutes??(a!==null&&b!==null?(b-a+1440)%1440:0);
  const isEditing=editing!==null&&editedRowKey===key;
  return <div className="record-group" key={key}>
   <div className={'record-line hour-line'+(isEditing?' editing-record':'')}>
    <div className="record-summary"><b>{r.start}{r.end?'–'+r.end:''}</b><small className="category-tag" style={{'--task-color':categoryColor(r.category)} as React.CSSProperties}>{r.category}</small></div>
    <b>{r.end?dur(duration):'Не завершено'}</b>
    {original?<button type="button" className="secondary mini" aria-expanded={isEditing} onClick={()=>isEditing?stopEdit():editRow(original,key)}>{r.end?'Изменить':'Завершить'}</button>:<a className="quiet" href="https://docs.google.com/spreadsheets/" target="_blank" rel="noreferrer">В таблице ↗</a>}
   </div>
   {journal&&isEditing&&<div className="record-editor">{hourForm}</div>}
  </div>
 };
 const outbox=jobs.length>0&&<section className="outbox" aria-label="Отправка записей">{jobs.map(job=><div key={job.id} className={job.status==='failed'?'outbox-row failed':'outbox-row'}><div><b>{job.entry.start}{job.entry.end?'–'+job.entry.end:''} · {job.entry.category}</b><span>{job.status==='failed'?job.error:job.status==='sending'?'Отправляется в таблицу':'Ожидает отправки'}</span></div>{job.status==='failed'&&<button type="button" className="secondary mini" onClick={()=>updateJobs(items=>items.map(j=>j.id===job.id?{...j,status:'queued',error:undefined,verify:true}:j))}>Повторить</button>}</div>)}</section>;
 return <><WorkspaceHeader title="Рабочее время" tabs={[
  {id:'today',label:'Запись',icon:SquarePen},
  {id:'report',label:'Статистика',icon:ChartNoAxesColumnIncreasing},
  {id:'journal',label:'Все записи',icon:List},
 ]} active={view} onSelect={changeView} sync={{loading,stamp,refresh}}/>{offline&&<div className="notice">Нет связи. Показаны последние доступные данные.</div>}{error&&<div className="notice danger" role="alert">{error}<button type="button" className="quiet" aria-label="Закрыть ошибку" onClick={()=>setError('')}>×</button></div>}{view!=='today'&&outbox}
 {view==='today'&&<EntryScreen type="hours"
 composer={<EntryComposer id="hour-form" title={editing?'Изменить запись':'Записать время'} icon={Clock3}>{!editing&&unfinishedRow&&<div className="pending-session"><div><b>Не завершено: {unfinishedRow.start}</b><span>{unfinishedRow.date} · {unfinishedRow.category}</span></div><button type="button" className="secondary mini" onClick={()=>{const row=editable(unfinishedRow);if(row)editRow(row,'pending')}}>Завершить</button></div>}{editing&&!editing.end&&<div className="pending-session"><div><b>Начало уже в таблице: {editing.start}</b><span>Укажи конец — обновим эту же строку</span></div></div>}{!editing&&pending&&!all.some(row=>sameStart(pending,row))&&<div className="pending-session"><div><b>Начато в {pending.start}</b><span>{pending.date===today()?'Сегодня':new Date(pending.date+'T12:00').toLocaleDateString('ru-RU')} · допиши конец, когда закончишь</span></div><button className="quiet" type="button" onClick={()=>{setPending(null);setPreference('hoursPending',null);setDraft(d=>({...d,start:'',end:'',requestId:undefined,endAutofilled:false}));setNote('Начатая запись отменена')}}>Отменить начало</button></div>}{hourForm}</EntryComposer>}
 queue={outbox}
 journal={<LayoutItems group="hoursEntry" items={{journal:<section className="entry-journal"><div className="panel-heading"><div><h2>Сегодняшние записи</h2><p className="hint">{todayRows.length} записей · {data?dur(td?.minutes||0):'…'}</p></div><button className="quiet" onClick={()=>{setSelected(today().slice(0,7));changeView('journal')}}>Весь журнал →</button></div>{!data?<p className="empty">Загрузка записей…</p>:!todayRows.length?<p className="empty">Пока пусто. Сохранённая запись появится здесь.</p>:<div className="record-list">{displayToday.map((r,i)=>renderRow(r,i))}</div>}{!data?.entries&&data&&<p className="hint">Источник пока передаёт только журнал сайта. Полный список доступен с Code.gs v8.</p>}</section>}}/>}
 summary={hasVisibleItems('hoursEntry','journal')&&<aside className="entry-summary personalized-entry-summary" aria-label="Сводка времени">
  <LayoutItems group="hoursEntry" items={{
   today:<div className="quick-metric"><Clock3 size={16} aria-hidden="true"/><h2>Сегодня</h2><strong>{data?formatHourClock(td?.minutes||0):'—'}</strong></div>,
   week:<div className="quick-metric"><CalendarRange size={16} aria-hidden="true"/><h2>За неделю</h2><strong>{data?formatHourClock(minutesThisWeek(months,today())):'—'}</strong></div>,
   month:  <section className="hours-month-card">
   <div className="panel-heading"><h2>За месяц</h2><span>{monthLabel(today().slice(0,7))}</span></div>
   <LayoutItems group="hoursMonth" items={{
    total:<strong className="hours-month-number">{data?dur(current?.minutes||0):'—'}</strong>,
    earnings:<dl className="hours-overview-totals"><div><dt>Оценка заработка</dt><dd>{data?Math.round((current?.minutes||0)/60)*3+' €':'—'}</dd></div></dl>,
    days:<dl className="hours-overview-totals"><div><dt>Рабочих дней</dt><dd>{data?current?.activeDays||0:'—'}</dd></div></dl>,
    average:<dl className="hours-overview-totals"><div><dt>Среднее за рабочий день</dt><dd>{data?dur(Math.round((current?.minutes||0)/Math.max(current?.activeDays||0,1))):'—'}</dd></div></dl>,
   }}/>
   <button type="button" className="stats-link" onClick={()=>{setSelected(today().slice(0,7));changeView('report')}}>Подробная статистика <ArrowUpRight size={18} aria-hidden="true"/></button>
  </section>,
  }}/>
 </aside>}/>}
 {view==='journal'&&<section className="panel journal-panel">
  <div className="panel-heading journal-header"><h2>Журнал времени</h2>
   {months.length>0&&<label className="journal-month">Месяц<select value={selected} onChange={e=>{stopEdit();setSelected(e.target.value);setDay(null)}}>{[...months].sort((a,b)=>b.key.localeCompare(a.key)).map(m=><option value={m.key} key={m.key}>{monthLabel(m.key)}</option>)}</select></label>}
  </div>
  {!data?.entries&&<p className="hint">Сейчас доступны только записи сайта. Для полного журнала обнови отдельный Code.gs.</p>}
  <div className="journal-days">{groupByDay(rows).map(([day,items])=>
   <section className="journal-day" key={day}>
    <header><h3>{dayLabel(day)}</h3></header>
    <div className="record-list">{items.map((r,i)=>renderRow(r,i,true))}</div>
   </section>
  )}</div>
  {!rows.length&&<p className="empty">Нет записей за выбранный месяц.</p>}
 </section>}
 {view==='report'&&month&&(()=>{
  const stats=day===null?null:month.days.find(item=>item.day===day);
  const date=day===null?null:calendarDate(selected,day);
  const categories=date?stats?.categories||[]:month.categories;
  const total=date?stats?.minutes||0:month.minutes;
  const minByDay=new Map(month.days.map(item=>[item.day,item.minutes]));
  const now=today();
  const breakdown=visibleItems('hoursBreakdown');
  const showBreakdown=visibleItems('hoursReport').includes('breakdown');
  return <>
   <div className="report-toolbar">
    <label>Месяц<select aria-label="Месяц статистики" value={selected} onChange={e=>{setSelected(e.target.value);setDay(null)}}>
     {[...months].sort((a,b)=>b.key.localeCompare(a.key)).map(m=><option key={m.key} value={m.key}>{monthLabel(m.key)}</option>)}
    </select></label>
    <small>Выплата {payout.start}–{payout.end} · {monthLabel(payout.month)}</small>
   </div>
   <div className="hours-insight report-page personalized-grid">
   <LayoutItems group="hoursReport" items={{
    summary:hasVisibleItems('hoursFigures')&&<section className="panel report-board" aria-label="Сводка за месяц">
     <dl className="report-metrics"><LayoutItems group="hoursFigures" items={{
      total:<div><dt>Всего за месяц</dt><dd>{dur(month.minutes)}</dd></div>,
      days:<div><dt>Рабочих дней</dt><dd>{month.activeDays}</dd></div>,
      average:<div><dt>В среднем за рабочий день</dt><dd>{dur(Math.round(month.minutes/Math.max(1,month.activeDays)))}</dd></div>,
      earnings:<div><dt>Оценка заработка</dt><dd>{Math.round(month.minutes/60)*3} €</dd></div>,
     }}/></dl>
    </section>,
     chart:<section className="panel hours-display">
    <div className="panel-heading hours-display-toolbar">
     <h2>{reportDisplay==='calendar'?'Календарь часов':'График часов'}</h2>
     <div className="activity-range" role="group" aria-label="Вид статистики часов">
      <button type="button" aria-pressed={reportDisplay==='calendar'} onClick={()=>setReportDisplay('calendar')}>Календарь</button>
      <button type="button" aria-pressed={reportDisplay==='trend'} onClick={()=>setReportDisplay('trend')}>График</button>
     </div>
    </div>
    {reportDisplay==='calendar'?<DayCalendar id={showBreakdown?"hours-day-detail":undefined} month={selected} selected={day} onSelect={setDay}
     maxDay={selected===now.slice(0,7)?Number(now.slice(-2)):undefined} detail={null}
     dayValue={number=>{
      const minutes=minByDay.get(number)||0;
      return minutes?{compact:formatHourClock(minutes),full:dur(minutes)}:null;
     }}/>:<HoursActivity key={selected} month={selected} days={month.days} selected={day} onSelect={setDay}/>}
   </section>,
     breakdown:<section className="panel report-breakdown" id="hours-day-detail" aria-label="Работа за выбранный день">
    <div className="report-section-head">
     <div aria-live="polite"><h2>{date?'Разбивка за '+dayLabel(date):'Разбивка за месяц'}</h2><LayoutItems group="hoursBreakdown" items={{total:<p className="hint">Всего {dur(total)}</p>}}/></div>
     {date&&<button type="button" className="secondary mini" onClick={()=>setDay(null)}>Весь месяц</button>}
    </div>
    {categories.length>0?<table className="report-table">
     <thead><tr><th scope="col">Задача</th><LayoutItems group="hoursBreakdown" items={{share:<th scope="col">Доля времени</th>,time:<th scope="col">Время</th>}}/></tr></thead>
     <tbody>{[...categories].sort((a,b)=>b.minutes-a.minutes).map(item=>{
      const share=Math.round(item.minutes/Math.max(1,total)*100);
      return <tr key={item.name}><th scope="row">{item.name}</th>
       <LayoutItems group="hoursBreakdown" items={{share:<td><div className="report-share"><progress max={100} value={share} aria-label={'Доля '+item.name}/><span>{share}%</span></div></td>,time:<td>{dur(item.minutes)}</td>}}/>
      </tr>;
     })}</tbody>
    </table>:<p className="report-empty">{total?'Детализация по задачам недоступна.':date?'За этот день записей нет.':'За этот месяц нет записей.'}</p>}
   </section>,
    }}/>
  </div></>;
 })()}
 {view==='report'&&!month&&<section className="panel"><p className="empty">{loading?'Загружаю статистику…':'За этот месяц нет данных.'}</p></section>}
 {!connected&&!loading&&<section className="panel"><h2>Подключение таблицы</h2><form onSubmit={async e=>{e.preventDefault();try{const {result:r,response}=await requestJSON('./hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:source})},30000);adopt(r,response)}catch(e:any){setError(e.message)}}}><label>Адрес Apps Script<input type="url" required value={source} onChange={e=>setSource(e.target.value)}/></label><button className="primary">Подключить</button></form></section>}</>;
}
