import MonthSwitcher from './MonthSwitcher';
import SwipePages from './SwipePages';
import {ArrowUpRight, CalendarRange, Clock3} from 'lucide-react';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import DayCalendar,{calendarDate,dayLabel} from './DayCalendar';
import QuickDate from './QuickDate';
import WorkReports from './WorkReports';
import HoursActivity,{formatHours as dur,formatHourClock,type HoursDay} from './HoursActivity';
import {payoutWindow} from './paycycle';
import {Data,today,readPreference,setPreference,monthLabel,calendarWeekStart,shiftDate} from './domain';
import {newTransactionId} from './ids';import {normalizeTime} from './time';import {categoryColor,taskTypes,rankTaskTypes} from './chart-utils';
import {HourRow as Row,HourJob,restoreJobs,persistJobs,jobPayload,hourJobConfirmed,requestJSON} from './hour-outbox';
import {sameStart,visibleHourRows} from './hour-records';
import {notify} from './notifications';
import {parseDuration, durationEnd, elapsedSession} from './duration';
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
export default function FreshHours({budget,active,reopen}:{budget:Data|null,active:boolean,reopen:number}){
 const [snapshot]=useState<any>(()=>readPreference('hoursSnapshot',null)),[jobs,setJobs]=useState<HourJob[]>(restoreJobs);const jobsRef=useRef(jobs),refreshGate=useRef<symbol|null>(null),generation=useRef(0);
 const updateJobs=(fn:(items:HourJob[])=>HourJob[])=>{const next=fn(jobsRef.current);persistJobs(next);jobsRef.current=next;setJobs(next)};
 const [expandedTypes,setExpandedTypes]=useState(false),[addingType,setAddingType]=useState(false),[newType,setNewType]=useState(''),[typeBusy,setTypeBusy]=useState(false),[pending,setPending]=useState<Row|null>(()=>readPreference('hoursPending',null));
 const [data,setData]=useState<any>(snapshot?.data||null),[recent,setRecent]=useState<Row[]>(snapshot?.recent||[]),[view,setView]=useState('today'),[selected,setSelected]=useState(()=>readPreference('hoursMonth',today().slice(0,7))),[day,setDay]=useState<number|null>(null),[draft,setDraft]=useState<HourDraft>(initialHourDraft),[editing,setEditing]=useState<Row|null>(null),[loading,setLoading]=useState(!snapshot?.data),[error,setError]=useState(''),[note,setNote]=useState(''),[stamp,setStamp]=useState(snapshot?.stamp||''),[source,setSource]=useState(''),[connected,setConnected]=useState(!!snapshot?.connected),[offline,setOffline]=useState(!navigator.onLine);const lock=useRef(false), beforeEdit=useRef<HourDraft|null>(null),draftDay=useRef(today());
 const [editedRowKey,setEditedRowKey]=useState('');
 const drawerRef=useRef<HTMLDialogElement>(null);
 const [entryOpen,setEntryOpen]=useState(false),[entryMode,setEntryMode]=useState<'duration'|'range'|'session'>('duration'),[duration,setDuration]=useState(''),[tick,setTick]=useState(Date.now());
 useEffect(()=>{if(!active)return;const timer=window.setInterval(()=>setTick(Date.now()),1000);return()=>window.clearInterval(timer)},[active]);
 const weekDays=Array.from({length:7},(_,i)=>shiftDate(calendarWeekStart(today()),i));
 const lastRead=useRef(0),lastData=useRef(snapshot?.data?JSON.stringify([snapshot.data,snapshot.recent||[]]):'');
 const pendingCalendarDay=useRef<number|null>(null);
 const [reportDisplay,setReportDisplay]=useState<'calendar'|'trend'>('calendar');
 useLayoutEffect(()=>{const dialog=drawerRef.current;if(!dialog)return;if(active&&view==='today'&&(entryOpen||editing)){if(!dialog.open)dialog.showModal();dialog.querySelector<HTMLInputElement>(entryMode==='duration'?'input[aria-label="Часы и минуты"]':entryMode==='range'?'input[aria-label="Начало работы"]':'input')?.focus()}else if(dialog.open)dialog.close();return()=>{if(dialog.open)dialog.close()}},[active,entryOpen,editing,view,entryMode]);
 useLayoutEffect(()=>{if(active){changeView('today');setDay(null)}},[reopen]);
 useEffect(()=>{setPreference('hoursMonth',selected);setDay(pendingCalendarDay.current);pendingCalendarDay.current=null},[selected]);
 const adopt=(r:any,response:Response)=>{setConnected(!!r.connected||!!r.saved);setOffline(response.headers.get('X-Platon-Offline')==='1');if(r.data?.schemaVersion===1){const stamp=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Minsk'});const signature=JSON.stringify([r.data,r.recent||[]]);if(signature!==lastData.current){lastData.current=signature;setData(r.data);setRecent(r.recent||[])}
 const rows:Row[]=Array.isArray(r.data.entries)?r.data.entries:r.recent||[];
 if(!response.headers.get('X-Platon-Offline'))setPending(previous=>{
  if(previous&&rows.some(row=>row.end&&sameStart(previous,row)))return null;
  return previous;
 });
 setSelected(m=>r.data.months.some((x:HM)=>x.key===m)?m:r.data.months.at(-1)?.key||m);setStamp(stamp);if(!response.headers.get('X-Platon-Offline'))setPreference('hoursSnapshot',{data:r.data,recent:r.recent||[],stamp,connected:!!r.connected||!!r.saved})}};
 async function resolveConflict(jobId:string){
  if(!await refresh(true))return;
  updateJobs(items=>items.filter(job=>job.id!==jobId));
  const message='Данные обновлены. Открой запись и внеси изменения заново.';
  setNote(message);
  notify(message,'info');
 }
 async function refresh(requireLive=false){
  if(lock.current||(!requireLive&&refreshGate.current)){
   if(requireLive)setError('Дождись завершения текущего запроса и повтори загрузку.');
   return false;
  }
  const ticket=Symbol();
  refreshGate.current=ticket;
  const version=requireLive?++generation.current:generation.current;
  if(!lastData.current)setLoading(true);
  try{
   const {result,response}=await requestJSON('/hours.ashx?refresh=1',{cache:'no-store'});
   if(version!==generation.current)return false;
   if(requireLive&&(!result.connected||result.data?.schemaVersion!==1||response.headers.get('X-Platon-Offline')==='1')){
    throw Error('Свежие данные недоступны. Проверь соединение и повтори.');
   }
   adopt(result,response);
   lastRead.current=Date.now();
   setError('');
   return true;
  }catch(e:any){
   if(version===generation.current)setError('Не удалось обновить часы. '+e.message);
   return false;
  }finally{
   if(refreshGate.current===ticket){
    refreshGate.current=null;
    setLoading(false);
   }
  }
 }
 useEffect(()=>{
  if(!active)return;
  refresh();persistJobs(jobsRef.current);
  const focus=()=>{if(!document.hidden&&Date.now()-lastRead.current>10000)refresh()},timer=setInterval(focus,30000);
  window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
  return()=>{clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)};
 },[active]);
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
 (async()=>{try{if(job.verify&&!job.original){const checked=await requestJSON('/hours.ashx?refresh=1',{cache:'no-store'});if(!checked.response.headers.get('X-Platon-Offline')&&hourJobConfirmed(job,checked.result)){adopt(checked.result,checked.response);updateJobs(items=>items.filter(j=>j.id!==job.id));return}}const {result:r,response}=await requestJSON('/hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(jobPayload(job))},45000);if(!r.saved)throw Error('Сохранение не подтверждено');adopt(r,response);updateJobs(items=>items.filter(j=>j.id!==job.id))}catch(e:any){updateJobs(items=>items.map(j=>j.id===job.id?{...j,status:'failed',error:e.message,conflict:e.status===409}:j));window.dispatchEvent(new CustomEvent('platon-save-error',{detail:e.status===409?e.message:'Не удалось подтвердить запись часов. Она сохранена в разделе «Время» — можно повторить отправку.'}))}finally{lock.current=false;setLoading(false)}})();
 },[jobs]);

 async function createType(){const name=newType.trim();if(!name||typeBusy)return;if(lock.current){setError('Сначала дождись отправки часов, затем добавь тип');return}if(types.some(t=>t.toLowerCase()===name.toLowerCase())){setError('Этот тип задачи уже существует.');return}setTypeBusy(true);setError('');try{const {result:r,response}=await requestJSON('/hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'addType',category:name})},30000);if(!r.saved)throw Error('Добавление типа не подтверждено');adopt(r,response);setNewType('');setAddingType(false);setNote('Тип добавлен в таблицу')}catch(e:any){setError(e.message)}finally{setTypeBusy(false)}}
 const months:HM[]=data?.months||[],current=months.find(m=>m.key===today().slice(0,7)),td=current?.days.find(d=>d.day===+today().slice(-2)),month=months.find(m=>m.key===selected),types=taskTypes(data),sourceRows:Row[]=Array.isArray(data?.entries)?data.entries:recent, all=visibleHourRows(sourceRows),rows=all.filter(r=>r.date.startsWith(selected)).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)),category=draft.category;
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
 const start=normalizeTime(draft.start),minutes=entryMode==='duration'?parseDuration(duration):null;if(entryMode==='duration'&&!minutes){setError('Введи длительность от 1 минуты до 23:59.');return}const end=entryMode==='duration'?(start&&minutes?durationEnd(start,minutes):null):entryMode==='session'?'':draft.end.trim()?normalizeTime(draft.end):'';if(!start||end===null||start===end){setError('Укажи корректное начало и конец работы');return}
 if(end===''&&!data?.startEntryEnabled){setError('Для записи начала в таблицу обнови Code.gs до v11 и разверни новую версию');return}
 if(!category){setNote('Выбери тип задачи.');return}
 const {endAutofilled,...draftFields}=draft;
 const proposed={...draftFields,start,end,category};
 let original=editing;
 if(original&&original.date.slice(0,7)!==draft.date.slice(0,7)){setError('Выбери дату в том же месяце.');return}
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
 const job:HourJob={id:entry.requestId,entry,original,status:'queued',operationId:original?newTransactionId():undefined},next=[...jobsRef.current,job];
 if(!persistJobs(next)){setError('Не удалось сохранить запись в браузере. Форма сохранена.');return}
 jobsRef.current=next;setJobs(next);
 if(editing){
  stopEdit();
 }else{
  setPending(null);
  setDraft(initialHourDraft());setDuration('');
 }
 setError('');setNote('');setExpandedTypes(false);setAddingType(false);setEntryOpen(false);
 }

 const todayRows=all.filter(r=>r.date===today()).sort((a,b)=>b.start.localeCompare(a.start)),displayToday=[...all].sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)).slice(0,3);
 const editable=(r:Row)=>{if(jobs.some(j=>j.id===r.requestId||(j.original&&j.original.date===r.date&&j.original.start===r.start&&j.original.end===r.end&&j.original.category===r.category)))return null;
  if(Array.isArray(data?.entries)&&r.sourceRow){
   if(!data.editAllEnabled||!normalizeTime(r.start)||(r.end&&!normalizeTime(r.end)))return null;
   return {...r,requestId:r.requestId||newTransactionId()};
  }
  return r.requestId?r:null};
 const editTrigger=useRef<HTMLButtonElement|null>(null);
 const editForm=useRef<HTMLFormElement|null>(null);
 useLayoutEffect(()=>{
  if(editedRowKey)editForm.current?.querySelector<HTMLInputElement>('input[aria-label="Начало работы"]')?.focus();
 },[editedRowKey]);
 function cancelEdit(){
  const trigger=editTrigger.current;
  stopEdit();
  requestAnimationFrame(()=>{if(trigger?.isConnected)trigger.focus();else document.getElementById('hour-form')?.querySelector<HTMLInputElement>('input[aria-label="Начало работы"]')?.focus()});
 }
 function stopEdit(){
  editTrigger.current=null;
  if(beforeEdit.current)setDraft(beforeEdit.current);
  beforeEdit.current=null;setEditing(null);setEditedRowKey('');setEntryOpen(false);setError('');setNote('');
 }
 function editRow(r:Row,key:string,trigger:HTMLButtonElement){
  editTrigger.current=trigger;
  if(!beforeEdit.current)beforeEdit.current=draft;
  setEditing(r);setEntryMode('range');setEntryOpen(true);setEditedRowKey(key);setDraft(r);setError('');setNote('');

 }
 function changeView(next:string){stopEdit();setEntryOpen(false);setView(next)}
 const clockMinutes=(s:string)=>{const v=normalizeTime(s);return v?+v.slice(0,2)*60+(+v.slice(3)):null},startValue=clockMinutes(draft.start),endValue=clockMinutes(draft.end),preview=startValue!==null&&endValue!==null?(endValue-startValue+1440)%1440:0,unfinishedRow=all.find(r=>!r.end&&r.start&&!jobs.some(j=>j.original&&sameStart(j.original,r)));
 const payout=payoutWindow(budget||{months:{},transactions:[]},selected||today().slice(0,7));
 const now=()=>new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Minsk',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
 function openDuration(){changeView('today');setEntryMode('duration');setDuration('');setDraft({...initialHourDraft(),start:'00:00',category:todayRows[0]?.category||rankedTypes[0]||''});setEntryOpen(true)}
 function openSession(){changeView('today');if(unfinishedRow){if(elapsedSession(unfinishedRow.date,unfinishedRow.start,Date.now())>=1440){setError('Сессия длится больше суток. Раздели её на интервалы в таблице.');return}const row=editable(unfinishedRow);if(!row){setError('Сначала дождись подтверждения записи в таблице.');return}editRow(row,'pending',document.querySelector<HTMLButtonElement>('.figma-session')!);setDraft({...row,end:now()});return}if(jobsRef.current.some(j=>!j.entry.end)){setError('Начало сессии уже отправляется.');return}setEntryMode('session');setDraft({...initialHourDraft(),start:now(),category:todayRows[0]?.category||rankedTypes[0]||''});setEntryOpen(true)}
 const hourForm=<form ref={editing?editForm:undefined} className="hour-form" aria-label={editing?'Редактирование часов':'Запись часов'} onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();if(editing)cancelEdit();else setEntryOpen(false);return}if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.currentTarget.requestSubmit()}}}>
 <fieldset disabled={typeBusy}>
  {entryMode==='duration'&&<label>Часы и минуты<input className="figma-duration" aria-label="Часы и минуты" autoComplete="off" inputMode="numeric" placeholder="6:30" value={duration} onChange={e=>setDuration(e.target.value)} required autoFocus/><small>6 = 6 часов; 630 или 6:30 = 6 часов 30 минут</small></label>}
 <QuickDate date={draft.date} onChange={date=>change('date',date)} max={today()}/>
 {entryMode==='duration'&&<details><summary>Условное начало в таблице: {draft.start}</summary><label>Начало<input inputMode="numeric" value={draft.start} onChange={e=>setDraft(d=>({...d,start:e.target.value}))}/></label><p className="hint">Таблица требует интервал. По умолчанию запись начинается условно в 00:00; можно указать фактическое начало.</p></details>}
 {entryMode==='session'&&<p className="hint">Сессия начинается в {draft.start} по Минску.</p>}
 {entryMode==='range'&&<><div className="form-grid">{(['start','end'] as const).map((key,i)=><label key={key}>{i?'До':'С'}<div className="time-field"><input aria-label={i?'Конец работы':'Начало работы'} autoComplete="off" inputMode="numeric" value={draft[key]} maxLength={5} onClick={()=>{if(key==='end'&&draft.endAutofilled)change('end','')}} onChange={e=>change(key,e.target.value)} onKeyDown={e=>{if(editing&&key==='start'&&e.key==='Tab'&&!e.shiftKey){e.preventDefault();editForm.current?.querySelector<HTMLInputElement>('input[aria-label="Конец работы"]')?.focus()}}} onBlur={()=>{const v=normalizeTime(draft[key]);if(v&&v!==draft[key])change(key,v)}} required={key==='start'}/><button type="button" onClick={()=>change(key,now())}>Сейчас</button></div></label>)}</div><div className="entry-preview"><span>{preview?'Длительность: '+dur(preview):'Укажи начало и конец'}</span>{preview>0&&startValue!==null&&endValue!==null&&endValue<startValue&&<small>Окончание на следующий день</small>}</div></>}<div className="type-picker"><span className="field-title">Тип задачи</span><div className="chips">{visibleTypes.map(c=><button type="button" aria-pressed={category===c} style={{'--task-color':categoryColor(c)} as React.CSSProperties} className={category===c?'selected':''} key={c} onClick={()=>change('category',c)}>{c}</button>)}</div><div className="type-actions"><button type="button" className="type-toggle" aria-expanded={expandedTypes} onClick={()=>{
  setExpandedTypes(!expandedTypes);
  if(expandedTypes)setAddingType(false);
 }}><span>{expandedTypes?'Свернуть':'Все типы ('+types.length+')'}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{transform:expandedTypes?'rotate(180deg)':undefined}}><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></button></div>
 {expandedTypes&&<div className="type-creation">
  <button type="button" className="type-add" aria-expanded={addingType} onClick={()=>setAddingType(v=>!v)}>＋ Новый тип</button>
  {addingType&&<div className="new-type"><input aria-label="Название нового типа" placeholder="Название типа" maxLength={80} value={newType} onChange={e=>setNewType(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();createType()}}}/><button type="button" className="secondary" disabled={!newType.trim()||typeBusy||!data?.typeCreationEnabled} onClick={createType}>{typeBusy?'Добавляю…':'Добавить'}</button>{!data?.typeCreationEnabled&&<small>Для добавления типов обнови отдельный Code.gs до v9.</small>}</div>}
 </div>}</div><button className="primary wide" disabled={!connected||offline||!data?.writeEnabled}>{editing?(editing.end?'Сохранить изменения':draft.end.trim()?'Завершить запись':'Сохранить начало'):entryMode==='session'?'Начать сессию':'Сохранить'}</button>{editing?<button type="button" className="quiet" onClick={cancelEdit}>Отменить</button>:<p className="hint" role="status" aria-live="polite">{note||(!connected?(loading?'Подключаюсь к таблице…':'Нет соединения с таблицей. Нажми «Обновить», чтобы повторить.'):offline?'Нет сети. Восстанови соединение и нажми «Обновить».':!data?.writeEnabled?'Запись пока недоступна. Проверь подключение таблицы в настройках.':'Без конца — запишем дату, начало и тип в таблицу. Завершить можно позже.')}</p>}</fieldset></form>;
 const renderRow=(r:Row,i:number,journal=false)=>{
  const key=r.requestId||(r.sourceRow?'sheet-'+r.sourceRow:r.date+r.start+i);
  const original=editable(r), a=clockMinutes(r.start), b=clockMinutes(r.end);
  const duration=r.minutes??(a!==null&&b!==null?(b-a+1440)%1440:0);
  const isEditing=editing!==null&&editedRowKey===key;
  return <div className="record-group" key={key}>
   <div className={'record-line hour-line'+(isEditing?' editing-record':'')}>
    {journal&&<span className="record-date">{r.date.slice(8)}.{r.date.slice(5,7)}</span>}
    <div className="record-summary"><b>{r.start}{r.end?'–'+r.end:''}</b><small className="category-tag" style={{'--task-color':categoryColor(r.category)} as React.CSSProperties}>{r.category}</small></div>
    <b>{r.end?dur(duration):'Не завершено'}</b>
    {original?<button type="button" className="secondary mini" aria-expanded={isEditing} aria-label={(r.end?'Изменить':'Завершить')+' запись '+r.start+(r.end?'–'+r.end:'')+', '+r.category} onClick={e=>isEditing?cancelEdit():editRow(original,key,e.currentTarget)}>{r.end?'Изменить':'Завершить'}</button>:<a className="quiet" aria-label={'Открыть запись '+r.start+(r.end?'–'+r.end:'')+', '+r.category+' в таблице'} href="https://docs.google.com/spreadsheets/" target="_blank" rel="noreferrer">В таблице ↗</a>}
   </div>
   {view==='journal'&&journal&&isEditing&&<div className="record-editor">{hourForm}</div>}
  </div>
 };
 return <SwipePages onStep={step=>{
  const pages=["today","journal","report"] as const;
  const next=pages[pages.findIndex(item=>item===view)+step];
  if(next&&!editing&&!entryOpen){changeView(next);window.scrollTo(0,0)}
 }}><div className="page-heading"><h1>Часы</h1><button type="button" className="primary figma-add" onClick={openDuration}>+ Часы</button><button className="quiet sync-status" onClick={()=>refresh()}>↻ {loading?(stamp?'Данные '+stamp:'Обновляю'):stamp?'Обновлено '+stamp:'Обновить'}</button></div><div className="local-nav" hidden={view==='today'}>{[['today','Сегодня'],['journal','Все записи'],['report','Статистика']].map(([key,label])=><button className={view===key?'selected':''} aria-pressed={view===key} onClick={()=>changeView(key)} key={key}>{label}</button>)}</div>{offline&&<div className="notice" role="status">Нет связи. Показаны последние доступные данные.</div>}{error&&<div className="notice danger" role="alert">{error}<button type="button" className="quiet" aria-label="Закрыть ошибку" onClick={()=>setError('')}>×</button></div>}{jobs.length>0&&<section className="outbox" aria-label="Отправка записей">{jobs.map(job=><div key={job.id} className={job.status==='failed'?'outbox-row failed':'outbox-row'}><div className="outbox-copy"><b>{job.entry.start}{job.entry.end?'–'+job.entry.end:''} · {job.entry.category}</b><span>{job.status==='failed'?job.error:job.status==='sending'?'Отправляется в таблицу':'Ожидает отправки'}</span></div>{job.status==='failed'&&<div className="outbox-actions">{job.conflict?<button type="button" className="secondary mini" onClick={()=>resolveConflict(job.id)}>Загрузить актуальные данные</button>:<button type="button" className="secondary mini" onClick={()=>updateJobs(items=>items.map(j=>j.id===job.id?{...j,status:'queued',error:undefined,verify:true}:j))}>Повторить</button>}<button type="button" className="quiet" onClick={()=>{updateJobs(items=>items.filter(j=>j.id!==job.id));refresh();}}>Снять с отправки</button></div>}</div>)}</section>}
 {view==='today'&&<><div className="entry-layout time-workspace">
 <section className="figma-hero" aria-label="Краткая сводка времени"><div><h2>Отработано на этой неделе</h2><strong>{data?dur(minutesThisWeek(months,today())):'—'}</strong><p>Сегодня {data?dur(td?.minutes||0):'—'} · {monthLabel(today().slice(0,7))} {data?dur(current?.minutes||0):'—'}</p><button type="button" className="figma-session" onClick={openSession}>{unfinishedRow?'Завершить сессию · '+dur(elapsedSession(unfinishedRow.date,unfinishedRow.start,tick)):'Начать сессию'}</button></div><div className="figma-week"><h2>По дням · часы</h2><div className="figma-bars">{weekDays.map((date,i)=>{const value=months.find(m=>m.key===date.slice(0,7))?.days.find(d=>d.day===Number(date.slice(-2)))?.minutes||0;const max=Math.max(1,...weekDays.map(d=>months.find(m=>m.key===d.slice(0,7))?.days.find(x=>x.day===Number(d.slice(-2)))?.minutes||0));return <button key={date} type="button" aria-label={date+' · '+dur(value)} aria-current={date===today()} onClick={()=>{const monthKey=date.slice(0,7),dayNumber=Number(date.slice(-2));changeView('report');if(selected===monthKey)setDay(dayNumber);else{pendingCalendarDay.current=dayNumber;setSelected(monthKey)}}}><span className="figma-bar-track"><span style={{height:(value/max*100)+'%'}}/></span><small>{['ПН','ВТ','СР','ЧТ','ПТ','СБ','ВС'][i]}</small></button>})}</div></div></section>
 <dialog ref={drawerRef} className="panel figma-entry" id="hour-form" aria-label="Внести часы" hidden={!entryOpen&&!editing} onCancel={e=>{e.preventDefault();stopEdit();setEntryOpen(false)}}><button type="button" className="quiet figma-close" aria-label="Закрыть форму" onClick={()=>{stopEdit();setEntryOpen(false)}}>×</button><header className="workspace-form-head"><h2>{editing?'Изменить запись':entryMode==='session'?'Рабочая сессия':'Внести часы'}</h2><Clock3 size={22} aria-hidden="true"/></header>{!editing&&unfinishedRow&&<div className="pending-session"><div><b>Не завершено: {unfinishedRow.start}</b><span>{unfinishedRow.date} · {unfinishedRow.category}</span></div><button type="button" className="secondary mini" onClick={e=>{const row=editable(unfinishedRow);if(row)editRow(row,'pending',e.currentTarget)}}>Завершить</button></div>}{editing&&!editing.end&&<div className="pending-session"><div><b>Начало уже в таблице: {editing.start}</b><span>Укажи конец — обновим эту же строку</span></div></div>}{!editing&&pending&&!all.some(row=>sameStart(pending,row))&&<div className="pending-session"><div><b>Начато в {pending.start}</b><span>{pending.date===today()?'Сегодня':new Date(pending.date+'T12:00').toLocaleDateString('ru-RU')} · допиши конец, когда закончишь</span></div><button className="quiet" type="button" onClick={()=>{setPending(null);setPreference('hoursPending',null);setDraft(d=>({...d,start:'',end:'',requestId:undefined,endAutofilled:false}));setNote('Начатая запись отменена')}}>Отменить начало</button></div>}{error&&<p role="alert" className="hint">{error}</p>}{hourForm}</dialog><section className="panel today-records"><div className="panel-heading"><div><h2>Последние записи</h2><p className="hint">{data?todayRows.length+' записей · '+dur(td?.minutes||0):'—'}</p></div><button className="quiet" onClick={()=>{setSelected(today().slice(0,7));changeView('journal')}}>Все записи</button></div>{!data?<p className="empty">Загрузка записей…</p>:!displayToday.length?<p className="empty">Пока пусто. Сохранённая запись появится здесь.</p>:<div className="record-list">{displayToday.map((r,i)=>renderRow(r,i,true))}</div>}{!data?.entries&&data&&<p className="hint">Источник пока передаёт только журнал сайта. Полный список доступен с Code.gs v8.</p>}</section><aside className="time-overview" aria-label="Сводка времени">
  <section className="hours-month-card">
   <div className="panel-heading"><h2>Календарь и отчёты</h2><span>{monthLabel(today().slice(0,7))}</span></div>
   <strong className="hours-month-number">{data?dur(current?.minutes||0):'—'}</strong>
   
   <button type="button" className="stats-link" onClick={()=>{setSelected(today().slice(0,7));changeView('report')}}>Показать дни <ArrowUpRight size={18} aria-hidden="true"/></button>
  </section>
  {active&&<WorkReports/>}
 </aside></div></>}
 {view==='journal'&&<section className="panel">
  <div className="panel-heading"><h2>Записи из таблицы</h2>
   {months.length>0&&<label className="journal-month">Месяц<select value={selected} onChange={e=>{stopEdit();setSelected(e.target.value);setDay(null)}}>{[...months].sort((a,b)=>b.key.localeCompare(a.key)).map(m=><option value={m.key} key={m.key}>{monthLabel(m.key)}</option>)}</select></label>}
  </div>
  {!data?.entries&&<p className="hint">Сейчас доступны только записи сайта. Для полного журнала обнови отдельный Code.gs.</p>}
  <div className="record-list">{rows.map((r,i)=>renderRow(r,i,true))}</div>{!rows.length&&<p className="empty">Нет записей за выбранный месяц.</p>}
 </section>}
 {view==='report'&&month&&(()=>{
  const stats=day===null?null:month.days.find(item=>item.day===day);
  const date=day===null?null:calendarDate(selected,day);
  const categories=date?stats?.categories||[]:month.categories;
  const total=date?stats?.minutes||0:month.minutes;
  const minByDay=new Map(month.days.map(item=>[item.day,item.minutes]));
  const now=today();
  return <div className="hours-insight report-page">
   <div className="report-toolbar">
    <MonthSwitcher value={selected} months={months.map(m=>m.key)} onChange={key=>{setSelected(key);setDay(null)}}/>
    <small>Выплата {payout.start}–{payout.end} · {monthLabel(payout.month)}</small>
   </div>
   <section className="panel report-board" aria-label="Сводка за месяц">
    <dl className="report-metrics">
     <div><dt>Всего за месяц</dt><dd>{dur(month.minutes)}</dd></div>
     <div><dt>Рабочих дней</dt><dd>{month.activeDays}</dd></div>
     <div><dt>В среднем за рабочий день</dt><dd>{dur(Math.round(month.minutes/Math.max(1,month.activeDays)))}</dd></div>
     <div><dt>Оценка заработка</dt><dd>{Math.round(month.minutes/60)*3} €</dd></div>
    </dl>
   </section>
   <section className="panel hours-display">
    <div className="panel-heading hours-display-toolbar">
     <h2>{reportDisplay==='calendar'?'Календарь часов':'График часов'}</h2>
     <div className="activity-range" role="group" aria-label="Вид статистики часов">
      <button type="button" aria-pressed={reportDisplay==='calendar'} onClick={()=>setReportDisplay('calendar')}>Календарь</button>
      <button type="button" aria-pressed={reportDisplay==='trend'} onClick={()=>setReportDisplay('trend')}>График</button>
     </div>
    </div>
    {reportDisplay==='calendar'?<DayCalendar id="hours-day-detail" paydays={budget?.cash?.incomes.map(row=>row.date)} month={selected} selected={day} onSelect={setDay}
     maxDay={selected===now.slice(0,7)?Number(now.slice(-2)):undefined} detail={null}
     dayValue={number=>{
      const minutes=minByDay.get(number)||0;
      return minutes?{compact:formatHourClock(minutes),full:dur(minutes)}:null;
     }}/>:<HoursActivity key={selected} month={selected} days={month.days} selected={day} onSelect={setDay}/>}
   </section>
   <section className="panel report-breakdown" id="hours-day-detail" aria-label="Работа за выбранный день">
    <div className="report-section-head">
     <div aria-live="polite"><h2>{date?'Разбивка за '+dayLabel(date):'Разбивка за месяц'}</h2><p className="hint">Всего {dur(total)}</p></div>
     {date&&<button type="button" className="secondary mini" onClick={()=>setDay(null)}>Весь месяц</button>}
    </div>
    {categories.length>0?<table className="report-table">
     <thead><tr><th scope="col">Задача</th><th scope="col">Доля времени</th><th scope="col">Время</th></tr></thead>
     <tbody>{[...categories].sort((a,b)=>b.minutes-a.minutes).map(item=>{
      const share=Math.round(item.minutes/Math.max(1,total)*100);
      return <tr key={item.name}><th scope="row">{item.name}</th>
       <td><div className="report-share"><progress max={100} value={share} aria-label={'Доля '+item.name}/><span>{share}%</span></div></td>
       <td>{dur(item.minutes)}</td>
      </tr>;
     })}</tbody>
    </table>:<p className="report-empty">{total?'Детализация по задачам недоступна.':date?'За этот день записей нет.':'За этот месяц нет записей.'}</p>}
    {date&&active&&<WorkReports key={date} date={date}/>}
   </section>
  </div>;
 })()}
 {view==='report'&&!month&&<section className="panel"><p className="empty">{loading?'Загружаю статистику…':'За этот месяц нет данных.'}</p></section>}
 {!connected&&!loading&&<section className="panel"><h2>Подключение таблицы</h2><form onSubmit={async e=>{e.preventDefault();try{const {result:r,response}=await requestJSON('/hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:source})},30000);adopt(r,response)}catch(e:any){setError(e.message)}}}><label>Адрес Apps Script<input type="url" required value={source} onChange={e=>setSource(e.target.value)}/></label><button className="primary">Подключить</button></form></section>}</SwipePages>;
}
