import {hasVisibleItems,readChoice,subscribeLayouts} from './personalization';
import {LayoutItems} from './LayoutItems';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';import {CalendarRange,ChartNoAxesColumnIncreasing,Clock3,List,SquarePen,Wallet} from 'lucide-react';
import FreshHours from './FreshHours';
import TrackerShell from './TrackerShell';
import Overview,{type HoursOverview} from './Overview';
import ExtendedWorkspace from './ExtendedWorkspace';
import EntryScreen,{EntryComposer} from './EntryScreen';
import {Data,Tx,budgetMonth,today,money,currencyLabel,sum,parseAmount,readPreference,setPreference} from './domain';import {newTransactionId} from './ids';import {categoryColor} from './chart-utils';
import QuickDate from './QuickDate';
import ExpenseHistory from './ExpenseHistory';
import {emptyFilter,type ExpenseFilter} from './finance';
import WorkspaceHeader from './WorkspaceHeader';
import {periodBalance,spendingPeriods} from './paycycle';
import Preferences from './Preferences';
import {changesTrackerScreen,readTrackerRoute,settingsHref} from './tracker-route';
import ExpenseEdit from './ExpenseEdit';
import {normalizeExpenseAmount} from './expense-amount';
import ExpenseReport from './ExpenseReport';
import ExpenseWeek,{CashPeriodCard} from './ExpenseWeek';
import {expenseWindow} from './expense-window';
import {requestJSON} from './hour-outbox';import {ExpenseJob,expenseJobs,persistExpenses,syncExpense} from './expense-outbox';import {rankTaskTypes} from './chart-utils';
function pageFromHash() {
 const hash=readTrackerRoute().screen.slice(1).split('/')[0];
 const pages=['overview','hours','money','analytics','planning'];
 if(pages.includes(hash))return hash;
 const start=readPreference<string>('startPage','overview');
 return ['overview','hours','money','analytics','planning'].includes(start)?start:'overview';
}
export default function FreshApp({settingsOnly=false}:{settingsOnly?:boolean}={}){
 const [cached]=useState<any>(()=>readPreference('budgetSnapshot',null)),[reopen,setReopen]=useState(0),[page,setPage]=useState(pageFromHash),[data,setData]=useState<Data|null>(cached?.data||null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[budgetLoading,setBudgetLoading]=useState(true),[stamp,setStamp]=useState(cached?.stamp||''),[jobs,setJobs]=useState<ExpenseJob[]>(expenseJobs);
 const [,refreshLayout]=useState(0);
 const [settings,setSettings]=useState(()=>readTrackerRoute().settings);
 useEffect(()=>subscribeLayouts(()=>refreshLayout(value=>value+1)),[]);
 useEffect(()=>{
  if(!settingsOnly&&!location.hash&&readChoice('startPage',['overview','shopping'],'overview')==='shopping')location.replace('/shopping');
 },[]);
 const [hoursOverview,setHoursOverview]=useState<HoursOverview|null>(null);
 const [shoppingCount,setShoppingCount]=useState<number|null>(null);
 useEffect(()=>{
  if(settingsOnly||page!=='overview')return;
  let current=true;
  requestJSON('/api/shopping',{cache:'no-store'}).then(({result})=>{
   if(current&&Array.isArray(result?.items))setShoppingCount(result.items.filter((item:{checked:boolean})=>!item.checked).length);
  }).catch(()=>{if(current)setShoppingCount(null)});
  return ()=>{current=false};
 },[page]);
 const revision=useRef(cached?.revision||0),gate=useRef(false),readGate=useRef(false),epoch=useRef(0),jobsRef=useRef(jobs);
 const updateJobs=(fn:(rows:ExpenseJob[])=>ExpenseJob[])=>{const next=fn(jobsRef.current);persistExpenses(next);jobsRef.current=next;setJobs(next)};
 const adoptBudget=(r:{data:Data,revision:number})=>{const stamp=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Minsk'});revision.current=r.revision;setData(r.data);setStamp(stamp);setPreference('budgetSnapshot',{...r,stamp})};
 async function load(){if(gate.current||readGate.current)return;readGate.current=true;setBudgetLoading(true);const v=epoch.current;try{const {result:r,response}=await requestJSON('./budget.ashx',{cache:'no-store'});if(v!==epoch.current)return;if(response.headers.get('X-Platon-Offline'))throw Error('Нет сети. Показаны последние данные бюджета.');adoptBudget(r)}catch(e:any){if(v===epoch.current)setError(e.message)}finally{readGate.current=false;setBudgetLoading(false)}}
 useEffect(()=>{const nav=(event:HashChangeEvent)=>{
  const {settings:nextSettings}=readTrackerRoute();
  const screenChanged=changesTrackerScreen(event);
  if(!screenChanged&&nextSettings!==null&&readTrackerRoute(new URL(event.oldURL).hash).settings===null){
   history.replaceState({...history.state,trackerSettingsOverlay:true},'');
  }
  setSettings(nextSettings);
  if(!settingsOnly&&screenChanged){window.scrollTo(0,0);setPage(pageFromHash())}
 },saveError=(e:Event)=>setError((e as CustomEvent<string>).detail);
  window.addEventListener('hashchange',nav);
  window.addEventListener('platon-save-error',saveError);
  return()=>{window.removeEventListener('hashchange',nav);window.removeEventListener('platon-save-error',saveError)};
 },[]);
 useEffect(()=>{
  if(settingsOnly)return;
  load();persistExpenses(jobsRef.current);
  const focus=()=>{if(!document.hidden)load()},timer=setInterval(focus,30000);
  window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
  return()=>{clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)};
 },[]);
 const settingsOpen=settings!==null;
 useEffect(()=>{if(settingsOnly&&settingsOpen)load()},[settingsOpen]);
 useEffect(()=>{if(settingsOnly||gate.current)return;const job=jobs.find(j=>j.status==='queued');if(!job)return;gate.current=true;epoch.current++;setBusy(true);updateJobs(rows=>rows.map(j=>j.id===job.id?{...j,status:'sending',error:undefined}:j));(async()=>{try{adoptBudget(await syncExpense(job));updateJobs(rows=>rows.filter(j=>j.id!==job.id))}catch(e:any){updateJobs(rows=>rows.map(j=>j.id===job.id?{...j,status:'failed',error:e.message}:j));setError((job.income?'Поступление':'Расход')+' не подтверждён. Запись сохранена в разделе «Деньги» — можно повторить отправку.')}finally{gate.current=false;setBusy(false);setBudgetLoading(false)}})()},[jobs,busy]);
 const addExpense=(entry:Tx,original:Tx|null)=>{const next=[...jobsRef.current,{id:entry.id,entry,original,status:'queued' as const}];if(next.some((j,i)=>next.findIndex(x=>x.id===j.id)!==i))return false;if(!persistExpenses(next)){setError('Не удалось сохранить расход в браузере. Форма оставлена для повтора.');return false}jobsRef.current=next;setJobs(next);return true};
 async function save(next:Data){if(gate.current)return false;gate.current=true;epoch.current++;setBusy(true);setError('');try{const {result:r}=await requestJSON('./budget.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:next,revision:revision.current})},30000);if(r.revision!==revision.current+1)throw Error('Сохранение не подтверждено');adoptBudget({data:r.data||next,revision:r.revision});return true}catch(e:any){setError(e.message);return false}finally{gate.current=false;setBusy(false)}}
 function reopenSection(section:string){
  window.scrollTo(0,0);
  if(page===section)setReopen(value=>value+1);
 }
 function closeSettings(){
  if(history.state?.trackerSettingsOverlay){history.back();return}
  const {screen}=readTrackerRoute();
  history.replaceState(history.state,'',location.pathname+location.search+screen);
  setSettings(null);
 }
 useEffect(()=>{
  if(settingsOnly||!data)return;
  const layout=readPreference<{notifications?:boolean}>('dashboardLayout',{});
  if(!layout.notifications||!('Notification' in window)||Notification.permission!=='granted')return;
  const month=today().slice(0,7),config=budgetMonth(data.months,month);
  for(const category of config.categories.filter(item=>!item.archived&&item.limit>0)){
   const spent=sum(data.transactions.filter(row=>row.date.startsWith(month)&&row.category===category.name));
   const level=spent>=category.limit?100:spent>=category.limit*.9?90:0;
   if(!level)continue;
   const notice='limitNotice:'+month+':'+category.name+':'+level;
   if(readPreference(notice,false))continue;
   new Notification(level===100?'Лимит превышен':'Почти достигнут лимит',{
    body:category.name+' · '+money(spent)+' / '+money(category.limit)+' '+currencyLabel()
   });
   setPreference(notice,true);
  }
 },[data]);
 const statSource={budget:data,hours:hoursOverview};
 const notice=error&&<div className="notice danger" role="alert">{error}<button className="quiet" aria-label="Закрыть ошибку" onClick={()=>setError('')}>×</button></div>;
 const settingsDialog=settings!==null&&<Preferences key={settings} initialTab={settings} onClose={closeSettings} notice={notice} statSource={statSource} data={data} save={save} busy={busy} loading={budgetLoading} refreshBudget={load}/>;
 if(settingsOnly)return settingsDialog||null;
 return <>
  <TrackerShell page={page} onNavigate={reopenSection} statSource={statSource} settingsOpen={settingsOpen}>
   {settings===null&&notice}
   {page==='overview'&&<Overview budget={data} hours={hoursOverview} shoppingCount={shoppingCount} addExpense={addExpense} pending={new Set(jobs.map(job=>job.id))} onHistory={()=>{location.hash='money/history'}}/>}
   {(page==='analytics'||page==='planning')&&(data
    ?<ExtendedWorkspace page={page} data={data} hours={hoursOverview} save={save} busy={busy} addExpense={addExpense}/>
    :<section className="panel"><p className="empty">{budgetLoading?'Загружаю данные…':'Не удалось загрузить бюджет.'}</p></section>)}
   <div hidden={page!=='hours'}><FreshHours budget={data} active={page==='hours'} reopen={reopen} onOverview={setHoursOverview}/></div>
   <div hidden={page!=='money'}>{data
    ?<Money data={data} active={page==='money'} reopen={reopen} save={save} busy={busy} addExpense={addExpense} jobs={jobs} retry={id=>updateJobs(rows=>rows.map(j=>j.id===id?{...j,status:'queued',error:undefined}:j))} stamp={stamp} loading={budgetLoading} refresh={load}/>
    :<section className="panel"><p>{budgetLoading?'Получаю бюджет…':'Не удалось загрузить бюджет.'}</p><button className="secondary" onClick={load}>Повторить</button></section>}</div>
  </TrackerShell>
  {settingsDialog}
 </>;
}
function Money({data,active,reopen,save,busy,addExpense,jobs,retry,stamp,loading,refresh}:{data:Data,active:boolean,reopen:number,save:(d:Data)=>Promise<boolean>,busy:boolean,addExpense:(row:Tx,original:Tx|null)=>boolean,jobs:ExpenseJob[],retry:(id:string)=>void,stamp:string,loading:boolean,refresh:()=>void}){
 const [savedDraft]=useState(()=>readPreference('moneyDraft',{amount:readPreference('newExpenseAmount',''),date:today(),note:''}));const amountInput=useRef<HTMLInputElement>(null);
 const [expandedTypes,setExpandedTypes]=useState(false),[view,setView]=useState('entry'),[historyFilter,setHistoryFilter]=useState<ExpenseFilter>(emptyFilter),[amount,setAmount]=useState(()=>parseAmount(savedDraft.amount)?.toFixed(2).replace('.', ',')??savedDraft.amount),[category,setCategory]=useState(''),[date,setDate]=useState(savedDraft.amount?savedDraft.date:today()),[note,setNote]=useState(savedDraft.note),[edit,setEdit]=useState<Tx|null>(null),[message,setMessage]=useState(''),[periodStart,setPeriodStart]=useState<string|null>(null);
 useLayoutEffect(()=>{
  if(!active)return;
  const initialView=()=>{
   const [,requested]=readTrackerRoute().screen.split('/');
   const next=requested==='entry'||requested==='report'||requested==='history'
    ?requested:readChoice('moneyStartView',['entry','report','history'],'entry');
   setView(next);
   setHistoryFilter(emptyFilter);
   setEdit(null);
  };
  initialView();
  const onNavigation=(event:HashChangeEvent)=>{if(changesTrackerScreen(event))initialView()};
  window.addEventListener('hashchange',onNavigation);
  return ()=>window.removeEventListener('hashchange',onNavigation);
 },[active,reopen]);
 const config=budgetMonth(data.months,date.slice(0,7)),selected=config.categories.some(c=>!c.archived&&c.name===category)?category:'',todaySpent=sum(data.transactions.filter(t=>t.date===today()));useEffect(()=>{setPreference('moneyDraft',{amount:normalizeExpenseAmount(amount),date,note})},[amount,date,note]);
 const ranked=rankTaskTypes(config.categories.filter(c=>!c.archived).map(c=>c.name),data.transactions,[]),popular=ranked.slice(0,4),visible=expandedTypes?ranked:[...new Set([...popular,...(selected&&!popular.includes(selected)?[selected]:[])])],todayExpenses=data.transactions.filter(t=>t.date===today()).slice().reverse();
 const renderExpense=(t:Tx, history=false)=><div key={t.id} className="record-group">
  <div className="record-line expense-line">
   <div className="record-summary"><b className="category-tag" style={{'--task-color':categoryColor(t.category)} as React.CSSProperties}>{t.category}</b>{t.note&&<small>{t.note}</small>}</div>
   <b>{money(t.amount)} {currencyLabel()}</b>
   <button type="button" className="secondary mini" aria-expanded={edit?.id===t.id} disabled={jobs.some(j=>j.id===t.id)} onClick={()=>setEdit(edit?.id===t.id?null:t)}>Изменить</button>
   {history&&<button type="button" className="quiet" aria-label="Удалить расход" disabled={busy} onClick={()=>{if(confirm('Удалить расход '+money(t.amount)+' '+currencyLabel()+'?'))save({...data,transactions:data.transactions.filter(x=>x.id!==t.id),changeLog:[...(data.changeLog||[]),{id:newTransactionId(),at:new Date().toISOString(),entity:'expense',action:'delete',details:'Удалён расход '+money(t.amount)+' '+currencyLabel(),before:t}].slice(-300)})}}>×</button>}
  </div>
  {edit?.id===t.id&&<ExpenseEdit key={t.id} row={edit} months={data.months} save={addExpense} close={()=>setEdit(null)}/>}
 </div>;
 function changeView(next:string) {
  window.scrollTo(0,0);
  if(next===view)return;
  setEdit(null);
  setHistoryFilter(emptyFilter);
  setView(next);
 }
 const week=view==='entry'?expenseWindow(data,today()):null;
 function submit(e:React.FormEvent){e.preventDefault();const n=parseAmount(normalizeExpenseAmount(amount));if(!n){setMessage('Введи сумму больше нуля');return}if(data.cash?.openingBalance&&date<data.cash.openingDate){setMessage('Дата расхода раньше начала учёта.');return}if(!selected){setMessage('Выбери категорию.');return}const row={id:newTransactionId(),date,amount:n,category:selected,note};if(addExpense(row,null)){setAmount('');setCategory('');setNote('');setDate(today());setMessage('');setExpandedTypes(false);setPreference('moneyDraft',{amount:'',date:today(),note:''});if(window.innerWidth>650)amountInput.current?.focus()}}
 const outbox=jobs.length>0&&<section className="outbox" aria-label="Отправка бюджета">{jobs.map(job=><div key={job.id} className={job.status==='failed'?'outbox-row failed':'outbox-row'}><div><b>{money(job.entry.amount)} {currencyLabel()} · {job.entry.category}</b><span>{job.status==='failed'?job.error:job.status==='sending'?'Отправляется':'Ожидает отправки'}</span></div>{job.status==='failed'&&<button type="button" className="secondary mini" onClick={()=>retry(job.id)}>Повторить</button>}</div>)}</section>;
 return <><WorkspaceHeader title="Расходы" tabs={[
  {id:'entry',label:'Запись',icon:SquarePen},
  {id:'report',label:'Статистика',icon:ChartNoAxesColumnIncreasing},
  {id:'history',label:'Все расходы',icon:List},
 ]} active={view} onSelect={changeView} sync={{loading,stamp,refresh}}/>
 {view!=='entry'&&outbox}

 {week&&<EntryScreen type="money"
 composer={<EntryComposer id="expense-form" title="Записать расход" icon={Wallet}><form onSubmit={submit} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.currentTarget.requestSubmit()}}}><fieldset><label>Сумма, BYN<input ref={amountInput} autoComplete="off" className="amount-field" inputMode="decimal" placeholder="0,00" value={amount} onChange={e=>setAmount(e.target.value)} onBlur={e=>setAmount(normalizeExpenseAmount(e.currentTarget.value))} required/></label><QuickDate date={date} onChange={value=>{setDate(value);setMessage('')}}/><div className="type-picker"><span className="field-title">Категория</span><div className="chips">{!visible.length&&<p className="hint">Добавь категорию в настройках для этой даты.</p>}{visible.map(name=><button type="button" key={name} aria-pressed={selected===name} style={{'--task-color':categoryColor(name)} as React.CSSProperties} className={selected===name?'selected':''} onClick={()=>{setCategory(name);setMessage('')}}>{name}</button>)}</div><div className="type-actions">{ranked.length>4&&<button type="button" className="type-toggle" aria-expanded={expandedTypes} onClick={()=>setExpandedTypes(v=>!v)}><span>{expandedTypes?'Свернуть':'Все категории ('+ranked.length+')'}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{transform:expandedTypes?'rotate(180deg)':undefined}}><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></button>}<a href={settingsHref('budget')} className="type-add">Категории и лимиты →</a></div></div><details><summary>Добавить примечание</summary><label>Примечание<input maxLength={200} value={note} onChange={e=>setNote(e.target.value)}/></label></details><button className="primary wide">＋ Добавить расход</button><p className="hint" role="status">{message}</p></fieldset></form></EntryComposer>}
 queue={outbox}
 journal={<LayoutItems group="moneyEntry" items={{journal:<section className="entry-journal"><div className="panel-heading"><div><h2>Сегодняшние расходы</h2><p className="hint">{todayExpenses.length} записей · {money(todaySpent)} {currencyLabel()}</p></div><button className="quiet" onClick={()=>changeView('history')}>Вся история →</button></div><div className="record-list">{todayExpenses.slice(0,3).map(t=>renderExpense(t))}</div>{!todayExpenses.length&&<p className="empty">Сегодня расходов пока нет.</p>}</section>}}/>}
 summary={hasVisibleItems('moneyEntry','journal')&&<aside className="entry-summary personalized-entry-summary" aria-label="Сводка расходов">
  <LayoutItems group="moneyEntry" items={{
   today:<div className="quick-metric"><Wallet size={16} aria-hidden="true"/><h2>Потрачено сегодня</h2><strong>{money(todaySpent)} <small>{currencyLabel()}</small></strong></div>,
   lastWeek:<div className="quick-metric"><CalendarRange size={16} aria-hidden="true"/><h2>Последние 7 дней</h2><strong>{money(week.total)} <small>{currencyLabel()}</small></strong></div>,
   period:<CashPeriodCard data={data} date={today()}/>,
   days:<ExpenseWeek week={week} onReport={()=>{setPeriodStart(null);changeView('report')}}/>,
  }}/>
 </aside>}/>}
 {active&&view==='history'&&<ExpenseHistory key={JSON.stringify(historyFilter)} transactions={data.transactions} initialFilter={historyFilter}
  renderExpense={renderExpense} closeEditor={()=>setEdit(null)}/>}
 {view==='report'&&(()=>{
  const periods=spendingPeriods(data,today());
  const period=periods.find(item=>item.start===periodStart)||periods[0];
  if(!period)return <section className="panel"><p className="empty">Здесь появится статистика расходов.</p></section>;
  const rows=data.transactions.filter(row=>row.date>=period.start&&row.date<=period.end);
  const limits=budgetMonth(data.months,period.start.slice(0,7)).categories;
  return <ExpenseReport key={period.start} period={period} periods={periods} rows={rows}
   limits={limits} balance={periodBalance(data,period,sum(rows))} onPeriod={setPeriodStart}
   onCategory={category=>{changeView('history');setHistoryFilter({...emptyFilter,category,from:period.start,to:period.end})}}/>;
 })()}


</>;
}
