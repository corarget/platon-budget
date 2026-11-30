import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import SplashScreen from './SplashScreen';
import ShoppingPage from './ShoppingPage';
import BrandMark from './BrandMark';import {CalendarRange,Clock3,Wallet,Settings2,ShoppingCart} from 'lucide-react';
import FreshHours from './FreshHours';import {Data,Tx,budgetMonth,today,money,sum,monthLabel,parseAmount,readPreference,setPreference} from './domain';import {newTransactionId} from './ids';import {categoryColor} from './chart-utils';
import QuickDate from './QuickDate';
import {periodBalance,spendingPeriods} from './paycycle';
import Preferences from './Preferences';
import ExpenseEdit from './ExpenseEdit';
import {normalizeExpenseAmount} from './expense-amount';
import ExpenseReport from './ExpenseReport';
import ExpenseWeek,{CashPeriodCard} from './ExpenseWeek';
import {expenseWindow} from './expense-window';
import {requestJSON} from './hour-outbox';import {ExpenseJob,expenseJobs,persistExpenses,syncExpense} from './expense-outbox';import {rankTaskTypes} from './chart-utils';
function routePage(){
 if(location.pathname==='/shopping'||location.pathname==='/shopping/')return 'shopping';
 return location.hash==='#money'?'money':location.hash==='#settings'?'settings':'hours';
}
export default function FreshApp(){
 const [showSplash,setShowSplash]=useState(()=>{if(routePage()==='shopping')return false;try{if(sessionStorage.getItem('platon.splash-seen.v4'))return false;sessionStorage.setItem('platon.splash-seen.v4','1');return true}catch{return true}});const finishSplash=useCallback(()=>setShowSplash(false),[]);
 const [cached]=useState<any>(()=>readPreference('budgetSnapshot',null)),[reopen,setReopen]=useState(0),[page,setPage]=useState(routePage),[shoppingLoaded,setShoppingLoaded]=useState(()=>routePage()==='shopping'),[data,setData]=useState<Data|null>(cached?.data||null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[budgetLoading,setBudgetLoading]=useState(true),[stamp,setStamp]=useState(cached?.stamp||''),[jobs,setJobs]=useState<ExpenseJob[]>(expenseJobs);
 const revision=useRef(cached?.revision||0),gate=useRef(false),readGate=useRef(false),epoch=useRef(0),jobsRef=useRef(jobs),budgetRequested=useRef(false);
 const updateJobs=(fn:(rows:ExpenseJob[])=>ExpenseJob[])=>{const next=fn(jobsRef.current);persistExpenses(next);jobsRef.current=next;setJobs(next)};
 const adoptBudget=(r:{data:Data,revision:number})=>{const stamp=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Minsk'});revision.current=r.revision;setData(r.data);setStamp(stamp);setPreference('budgetSnapshot',{...r,stamp})};
 async function load(){if(gate.current||readGate.current)return;readGate.current=true;setBudgetLoading(true);const v=epoch.current;try{const {result:r,response}=await requestJSON('./budget.ashx',{cache:'no-store'});if(v!==epoch.current)return;if(response.headers.get('X-Platon-Offline'))throw Error('Нет сети. Показаны последние данные бюджета.');adoptBudget(r)}catch(e:any){if(v===epoch.current)setError(e.message)}finally{readGate.current=false;setBudgetLoading(false)}}
 useEffect(()=>{persistExpenses(jobsRef.current);const nav=()=>{const next=routePage();setPage(next);if(next==='shopping'){setShoppingLoaded(true);requestAnimationFrame(()=>window.dispatchEvent(new Event('platon-shopping:activate')))}},saveError=(e:Event)=>setError((e as CustomEvent<string>).detail),focus=()=>{if(!document.hidden&&location.pathname!=='/shopping'&&location.pathname!=='/shopping/')load()},timer=setInterval(focus,30000);window.addEventListener('popstate',nav);window.addEventListener('hashchange',nav);window.addEventListener('platon-save-error',saveError);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);return()=>{clearInterval(timer);window.removeEventListener('popstate',nav);window.removeEventListener('hashchange',nav);window.removeEventListener('platon-save-error',saveError);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)}},[]);
 useEffect(()=>{if(page!=='shopping'&&!budgetRequested.current){budgetRequested.current=true;load()}},[page]);
 useEffect(()=>{if(page==='shopping'||gate.current)return;const job=jobs.find(j=>j.status==='queued');if(!job)return;gate.current=true;epoch.current++;setBusy(true);updateJobs(rows=>rows.map(j=>j.id===job.id?{...j,status:'sending',error:undefined}:j));(async()=>{try{adoptBudget(await syncExpense(job));updateJobs(rows=>rows.filter(j=>j.id!==job.id))}catch(e:any){updateJobs(rows=>rows.map(j=>j.id===job.id?{...j,status:'failed',error:e.message}:j));setError((job.income?'Поступление':'Расход')+' не подтверждён. Запись сохранена в разделе «Деньги» — можно повторить отправку.')}finally{gate.current=false;setBusy(false);setBudgetLoading(false)}})()},[jobs,busy,page]);
 const addExpense=(entry:Tx,original:Tx|null)=>{const next=[...jobsRef.current,{id:entry.id,entry,original,status:'queued' as const}];if(next.some((j,i)=>next.findIndex(x=>x.id===j.id)!==i))return false;if(!persistExpenses(next)){setError('Не удалось сохранить расход в браузере. Форма оставлена для повтора.');return false}jobsRef.current=next;setJobs(next);return true};
 async function save(next:Data){if(gate.current)return false;gate.current=true;epoch.current++;setBusy(true);setError('');try{const {result:r}=await requestJSON('./budget.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:next,revision:revision.current})},30000);if(r.revision!==revision.current+1)throw Error('Сохранение не подтверждено');adoptBudget({data:r.data||next,revision:r.revision});return true}catch(e:any){setError(e.message);return false}finally{gate.current=false;setBusy(false)}}
 function navigate(section:'hours'|'money'|'settings'|'shopping'){
  const url=section==='shopping'?'/shopping':section==='hours'?'/#hours':`/#${section}`;
  if(location.pathname+location.hash!==url)history.pushState({},'',url);
  setPage(section);
  if(section==='shopping'){
   setShoppingLoaded(true);
   requestAnimationFrame(()=>window.dispatchEvent(new Event('platon-shopping:activate')));
  }else if(page===section)setReopen(value=>value+1);
  window.scrollTo(0,0);
 }
 return <div className={page==='settings'?'fresh-app':'fresh-app has-local-nav'}>{showSplash&&<SplashScreen onDone={finishSplash}/>}<header className="app-rail">
  <a className="wordmark" href="/#hours" aria-label="Platon, рабочее время" onClick={e=>{e.preventDefault();navigate('hours')}}><BrandMark className="wordmark__mark"/><span className="wordmark__label">platon<span>.</span></span></a>
  <nav aria-label="Разделы трекера">
   <a href="/#hours" onClick={e=>{e.preventDefault();navigate('hours')}} className={page==='hours'?'active':''} aria-current={page==='hours'?'page':undefined}><Clock3 size={20}/><span>Время</span></a>
   <a href="/#money" onClick={e=>{e.preventDefault();navigate('money')}} className={page==='money'?'active':''} aria-current={page==='money'?'page':undefined}><Wallet size={20}/><span>Деньги</span></a>
   <a href="/shopping" onClick={e=>{e.preventDefault();navigate('shopping')}} className={page==='shopping'?'active':''} aria-current={page==='shopping'?'page':undefined}><ShoppingCart size={20}/><span>Покупки</span></a>
   <a href="/#settings" onClick={e=>{e.preventDefault();navigate('settings')}} className={page==='settings'?'active':''} aria-current={page==='settings'?'page':undefined}><Settings2 size={20}/><span>Настройки</span></a>
  </nav>
 </header><main>{error&&<div className="notice danger" role="alert">{error}<button className="quiet" aria-label="Закрыть ошибку" onClick={()=>setError('')}>×</button></div>}<div hidden={page!=='hours'}><FreshHours budget={data} active={page==='hours'} reopen={reopen}/></div><div hidden={page!=='money'}>{data?<Money data={data} active={page==='money'} reopen={reopen} save={save} busy={busy} addExpense={addExpense} jobs={jobs} retry={id=>updateJobs(rows=>rows.map(j=>j.id===id?{...j,status:'queued',error:undefined}:j))} stamp={stamp} loading={budgetLoading} refresh={load}/>:<section className="panel"><p>{budgetLoading?'Получаю бюджет…':'Не удалось загрузить бюджет.'}</p><button className="secondary" onClick={load}>Повторить</button></section>}</div><div hidden={page!=='shopping'}>{shoppingLoaded&&<ShoppingPage/>}</div>{page==='settings'&&(data?<Preferences data={data} save={save} busy={busy} refreshBudget={load}/>:<><header className="page-heading"><h1>Настройки</h1></header><section className="panel settings-state" role={budgetLoading?'status':'alert'} aria-busy={budgetLoading}><h2>{budgetLoading?'Загружаю настройки…':'Не удалось загрузить настройки'}</h2><p className="hint">{budgetLoading?'Подготавливаю сохранённые данные.':'Проверь соединение и попробуй загрузить данные ещё раз.'}</p>{!budgetLoading&&<button type="button" className="secondary" onClick={load}>Повторить загрузку</button>}</section></>)}</main></div>
}
function Money({data,active,reopen,save,busy,addExpense,jobs,retry,stamp,loading,refresh}:{data:Data,active:boolean,reopen:number,save:(d:Data)=>Promise<boolean>,busy:boolean,addExpense:(row:Tx,original:Tx|null)=>boolean,jobs:ExpenseJob[],retry:(id:string)=>void,stamp:string,loading:boolean,refresh:()=>void}){
 const [savedDraft]=useState(()=>readPreference('moneyDraft',{amount:readPreference('newExpenseAmount',''),date:today(),note:''}));const amountInput=useRef<HTMLInputElement>(null);
 const [expandedTypes,setExpandedTypes]=useState(false),[view,setView]=useState('entry'),[month,setMonth]=useState(()=>readPreference('moneyMonth',today().slice(0,7))),[amount,setAmount]=useState(()=>parseAmount(savedDraft.amount)?.toFixed(2).replace('.', ',')??savedDraft.amount),[category,setCategory]=useState(''),[date,setDate]=useState(savedDraft.amount?savedDraft.date:today()),[note,setNote]=useState(savedDraft.note),[edit,setEdit]=useState<Tx|null>(null),[message,setMessage]=useState(''),[periodStart,setPeriodStart]=useState<string|null>(null);
 useLayoutEffect(()=>{if(active){setView('entry');setEdit(null)}},[active,reopen]);
 useEffect(()=>{setPreference('moneyMonth',month)},[month]);
 const requestedMonth=view==='entry'?date.slice(0,7):month,key=data.months[requestedMonth]?requestedMonth:Object.keys(data.months).sort().at(-1)!,config=budgetMonth(data.months,view==='entry'?requestedMonth:key),selected=config.categories.some(c=>!c.archived&&c.name===category)?category:'',tx=data.transactions.filter(t=>t.date.startsWith(key)),spent=sum(tx),todaySpent=sum(data.transactions.filter(t=>t.date===today()));useEffect(()=>{setPreference('moneyDraft',{amount:normalizeExpenseAmount(amount),date,note})},[amount,date,note]);
 const ranked=rankTaskTypes(config.categories.filter(c=>!c.archived).map(c=>c.name),data.transactions,[]),popular=ranked.slice(0,4),visible=expandedTypes?ranked:[...new Set([...popular,...(selected&&!popular.includes(selected)?[selected]:[])])],todayExpenses=data.transactions.filter(t=>t.date===today()).slice().reverse();
 const renderExpense=(t:Tx, history=false)=><div key={t.id} className="record-group">
  <div className="record-line expense-line">
   {history&&<span className="record-date">{t.date.slice(8)}.{t.date.slice(5,7)}</span>}
   <div className="record-summary"><b className="category-tag" style={{'--task-color':categoryColor(t.category)} as React.CSSProperties}>{t.category}</b>{t.note&&<small>{t.note}</small>}</div>
   <b>{money(t.amount)} BYN</b>
   <button type="button" className="secondary mini" aria-expanded={edit?.id===t.id} disabled={jobs.some(j=>j.id===t.id)} onClick={()=>setEdit(edit?.id===t.id?null:t)}>Изменить</button>
   {history&&<button type="button" className="quiet" aria-label="Удалить расход" disabled={busy} onClick={()=>{if(confirm('Удалить расход '+money(t.amount)+' BYN?'))save({...data,transactions:data.transactions.filter(x=>x.id!==t.id)})}}>×</button>}
  </div>
  {edit?.id===t.id&&<ExpenseEdit key={t.id} row={edit} months={data.months} save={addExpense} close={()=>setEdit(null)}/>}
 </div>;
 const week=view==='entry'?expenseWindow(data,today()):null;
 function submit(e:React.FormEvent){e.preventDefault();const n=parseAmount(normalizeExpenseAmount(amount));if(!n){setMessage('Введи сумму больше нуля');return}if(data.cash?.openingBalance&&date<data.cash.openingDate){setMessage('Дата расхода раньше начала учёта.');return}if(!selected){setMessage('Выбери категорию.');return}const row={id:newTransactionId(),date,amount:n,category:selected,note};if(addExpense(row,null)){setAmount('');setCategory('');setNote('');setDate(today());setMessage('');setExpandedTypes(false);setPreference('moneyDraft',{amount:'',date:today(),note:''});if(window.innerWidth>650)amountInput.current?.focus()}}
 return <><div className="page-heading"><h1>Расходы</h1><button className="quiet sync-status" onClick={refresh}>↻ {loading?(stamp?'Данные '+stamp:'Обновляю'):stamp?'Обновлено '+stamp:'Обновить'}</button></div><div className="local-nav">{[['entry','Сегодня'],['history','Все расходы'],['report','Статистика']].map(([id,label])=><button key={id} className={view===id?'selected':''} aria-pressed={view===id} onClick={()=>{setView(id);setEdit(null)}}>{label}</button>)}</div>
 {jobs.length>0&&<section className="outbox" aria-label="Отправка бюджета">{jobs.map(job=><div key={job.id} className={job.status==='failed'?'outbox-row failed':'outbox-row'}><div><b>{money(job.entry.amount)} BYN · {job.entry.category}</b><span>{job.status==='failed'?job.error:job.status==='sending'?'Отправляется':'Ожидает отправки'}</span></div>{job.status==='failed'&&<button type="button" className="secondary mini" onClick={()=>retry(job.id)}>Повторить</button>}</div>)}</section>}

 {week&&<div className="entry-layout money-workspace">
 <section className="quick-metrics" aria-label="Краткая сводка расходов">
  <div className="panel quick-metric"><Wallet size={16} aria-hidden="true"/><h2>Потрачено сегодня</h2><strong>{money(todaySpent)} <small>BYN</small></strong></div>
  <div className="panel quick-metric"><CalendarRange size={16} aria-hidden="true"/><h2>Последние 7 дней</h2><strong>{money(week.total)} <small>BYN</small></strong></div>
 </section>
 <section className="panel" id="expense-form"><header className="workspace-form-head"><h2>Записать расход</h2><Wallet size={21} aria-hidden="true"/></header><form onSubmit={submit} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.currentTarget.requestSubmit()}}}><fieldset><label>Сумма, BYN<input ref={amountInput} autoComplete="off" className="amount-field" inputMode="numeric" placeholder="0,00" value={amount} onChange={e=>setAmount(e.target.value)} onBlur={e=>setAmount(normalizeExpenseAmount(e.currentTarget.value))} required/></label><QuickDate date={date} onChange={value=>{setDate(value);setMessage('')}}/><div className="type-picker"><span className="field-title">Категория</span><div className="chips">{!visible.length&&<p className="hint">Добавь категорию в настройках для этой даты.</p>}{visible.map(name=><button type="button" key={name} aria-pressed={selected===name} style={{'--task-color':categoryColor(name)} as React.CSSProperties} className={selected===name?'selected':''} onClick={()=>{setCategory(name);setMessage('')}}>{name}</button>)}</div><div className="type-actions">{ranked.length>4&&<button type="button" className="type-toggle" aria-expanded={expandedTypes} onClick={()=>setExpandedTypes(v=>!v)}><span>{expandedTypes?'Свернуть':'Все категории ('+ranked.length+')'}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{transform:expandedTypes?'rotate(180deg)':undefined}}><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></button>}<a href="#settings" className="type-add">Категории и лимиты →</a></div></div><details><summary>Добавить примечание</summary><label>Примечание<input maxLength={200} value={note} onChange={e=>setNote(e.target.value)}/></label></details><button className="primary wide">＋ Добавить расход</button><p className="hint" role="status">{message||'Отправка в фоне. Если возникнет ошибка — сообщим и оставим запись для повтора.'}</p></fieldset></form></section>
 <section className="panel today-records"><div className="panel-heading"><div><h2>Сегодняшние расходы</h2><p className="hint">{todayExpenses.length} записей · {money(todaySpent)} BYN</p></div><button className="quiet" onClick={()=>{setMonth(today().slice(0,7));setEdit(null);setView('history')}}>Вся история →</button></div><div className="record-list">{todayExpenses.slice(0,3).map(t=>renderExpense(t))}</div>{!todayExpenses.length&&<p className="empty">Сегодня расходов пока нет.</p>}</section>
 <aside className="money-overview"><ExpenseWeek week={week} onReport={()=>{setPeriodStart(null);setEdit(null);setView('report')}}/><CashPeriodCard data={data} date={today()}/></aside></div>}
 {view==='history'&&<>
  <div className="toolbar"><label>Месяц<select value={key} onChange={e=>{setMonth(e.target.value);setEdit(null)}}>
   {Object.keys(data.months).sort().reverse().map(m=><option key={m} value={m}>{monthLabel(m)}</option>)}
  </select></label><b>{money(spent)} BYN</b></div>
  <section className="panel"><h2>Все расходы</h2>
   <div className="record-list">{[...tx].reverse().sort((a,b)=>b.date.localeCompare(a.date)).map(t=>renderExpense(t,true))}</div>
   {!tx.length&&<p className="empty">В этом месяце расходов нет.</p>}
  </section>
 </>}
 {view==='report'&&(()=>{
  const periods=spendingPeriods(data,today());
  const period=periods.find(item=>item.start===periodStart)||periods[0];
  if(!period)return <section className="panel"><p className="empty">Здесь появится статистика расходов.</p></section>;
  const rows=data.transactions.filter(row=>row.date>=period.start&&row.date<=period.end);
  const limits=budgetMonth(data.months,period.start.slice(0,7)).categories;
  return <ExpenseReport key={period.start} period={period} periods={periods} rows={rows}
   limits={limits} balance={periodBalance(data,period,sum(rows))} onPeriod={setPeriodStart}/>;
 })()}


</>;
}
