import SwipePages from './SwipePages';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import MonthSwitcher from './MonthSwitcher';
import {Wallet} from 'lucide-react';
import {type Data,type Tx,budgetMonth,today,money,sum,parseAmount,readPreference,setPreference} from './domain';
import {newTransactionId} from './ids';
import {categoryColor,rankTaskTypes} from './chart-utils';
import QuickDate from './QuickDate';
import {dayLabel} from './DayCalendar';
import {calendarSpendingPeriods,salaryPeriodLimit} from './paycycle';
import ExpenseEdit from './ExpenseEdit';
import {normalizeExpenseAmount} from './expense-amount';
import ExpenseReport,{expenseCategories} from './ExpenseReport';
import ExpenseWeek,{CashPeriodCard} from './ExpenseWeek';
import {expenseSummary,expenseWindow} from './expense-window';
import type {ExpenseJob} from './expense-outbox';
function Money({data,active,reopen,save,busy,addExpense,jobs,retry,stamp,loading,refresh}:{data:Data,active:boolean,reopen:number,save:(d:Data)=>Promise<boolean>,busy:boolean,addExpense:(row:Tx,original:Tx|null)=>boolean,jobs:ExpenseJob[],retry:(id:string)=>void,stamp:string,loading:boolean,refresh:()=>void}){
 const [savedDraft]=useState(()=>readPreference('moneyDraft',{amount:readPreference('newExpenseAmount',''),date:today(),note:''}));const amountInput=useRef<HTMLInputElement>(null);
 const [expandedTypes,setExpandedTypes]=useState(false),[view,setView]=useState('entry'),[month,setMonth]=useState(()=>readPreference('moneyMonth',today().slice(0,7))),[amount,setAmount]=useState(()=>parseAmount(savedDraft.amount)?.toFixed(2).replace('.', ',')??savedDraft.amount),[category,setCategory]=useState(''),[date,setDate]=useState(savedDraft.amount?savedDraft.date:today()),[note,setNote]=useState(savedDraft.note),[edit,setEdit]=useState<Tx|null>(null),[message,setMessage]=useState(''),[periodStart,setPeriodStart]=useState<string|null>(null);
 useLayoutEffect(()=>{if(active){setView('entry');setEdit(null)}},[reopen]);
 useEffect(()=>{setPreference('moneyMonth',month)},[month]);
 const requestedMonth=view==='entry'?date.slice(0,7):month,key=data.months[requestedMonth]?requestedMonth:Object.keys(data.months).sort().at(-1)!,config=budgetMonth(data.months,view==='entry'?requestedMonth:key),selected=config.categories.some(c=>!c.archived&&c.name===category)?category:'',tx=data.transactions.filter(t=>t.date.startsWith(key)),spent=sum(tx),todaySpent=sum(data.transactions.filter(t=>t.date===today()));useEffect(()=>{setPreference('moneyDraft',{amount:normalizeExpenseAmount(amount),date,note})},[amount,date,note]);
 const ranked=rankTaskTypes(config.categories.filter(c=>!c.archived).map(c=>c.name),data.transactions,[]),popular=ranked.slice(0,4),visible=expandedTypes?ranked:[...new Set([...popular,...(selected&&!popular.includes(selected)?[selected]:[])])],todayExpenses=data.transactions.filter(t=>t.date===today()).slice().reverse();
 const historyDays=new Map<string,Tx[]>();
 if(view==='history'){
  for(const entry of [...tx].reverse().sort((a,b)=>b.date.localeCompare(a.date))){
   const entries=historyDays.get(entry.date)??[];
   entries.push(entry);
   historyDays.set(entry.date,entries);
  }
 }
 const renderExpense=(t:Tx, history=false)=><div key={t.id} className="record-group">
  <div className="record-line expense-line">
   <div className="record-summary"><b className="category-tag" style={{'--task-color':categoryColor(t.category)} as React.CSSProperties}>{t.category}</b>{t.note&&<small>{t.note}</small>}</div>
   <b className="expense-record-amount">{money(t.amount)} <small>BYN</small></b>
   <button type="button" className="secondary mini" aria-expanded={edit?.id===t.id} disabled={jobs.some(j=>j.id===t.id)} onClick={()=>setEdit(edit?.id===t.id?null:t)}>Изменить</button>
   {history&&<button type="button" className="quiet" aria-label="Удалить расход" disabled={busy} onClick={()=>{if(confirm('Удалить расход '+money(t.amount)+' BYN?'))save({...data,transactions:data.transactions.filter(x=>x.id!==t.id)})}}>×</button>}
  </div>
  {edit?.id===t.id&&<ExpenseEdit key={t.id} row={edit} months={data.months} save={addExpense} close={()=>setEdit(null)}/>}
 </div>;
 const cycle=salaryPeriodLimit(data,today());
 const cycleCategories=expenseCategories(cycle.rows);
 const dateLabel=(value:string)=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value));
 const asOf=today();
 const week=view==='entry'?expenseWindow(data,asOf):null;
 const spending=expenseSummary(data,asOf);
 function submit(e:React.FormEvent){e.preventDefault();const n=parseAmount(normalizeExpenseAmount(amount));if(!n){setMessage('Введи сумму больше нуля');return}if(data.cash?.openingBalance&&date<data.cash.openingDate){setMessage('Дата расхода раньше начала учёта.');return}if(!selected){setMessage('Выбери категорию.');return}const row={id:newTransactionId(),date,amount:n,category:selected,note};if(addExpense(row,null)){setAmount('');setCategory('');setNote('');setDate(today());setMessage('');setExpandedTypes(false);setPreference('moneyDraft',{amount:'',date:today(),note:''});if(window.innerWidth>650)amountInput.current?.focus()}}
 return <SwipePages onStep={step=>{
  const pages=["entry","history","report"] as const;
  const next=pages[pages.findIndex(item=>item===view)+step];
  if(next&&!edit){setView(next);window.scrollTo(0,0)}
 }}><div className="page-heading"><h1>Расходы</h1><button className="quiet sync-status" onClick={refresh}>↻ {loading?(stamp?'Данные '+stamp:'Обновляю'):stamp?'Обновлено '+stamp:'Обновить'}</button></div><div className="local-nav">{[['entry','Сегодня'],['history','Все расходы'],['report','Статистика']].map(([id,label])=><button key={id} className={view===id?'selected':''} aria-pressed={view===id} onClick={()=>{setView(id);setEdit(null)}}>{label}</button>)}</div>
 {jobs.length>0&&<section className="outbox" aria-label="Отправка бюджета">{jobs.map(job=><div key={job.id} className={job.status==='failed'?'outbox-row failed':'outbox-row'}><div><b>{money(job.entry.amount)} BYN · {job.entry.category}</b><span>{job.status==='failed'?job.error:job.status==='sending'?'Отправляется':'Ожидает отправки'}</span></div>{job.status==='failed'&&<button type="button" className="secondary mini" onClick={()=>retry(job.id)}>Повторить</button>}</div>)}</section>}

 {week&&<div className="entry-layout money-workspace">
 <div className="home-entry-stack">
 <section className="panel" id="expense-form"><header className="workspace-form-head"><h2>Записать расход</h2><Wallet size={21} aria-hidden="true"/></header><form onSubmit={submit} onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.currentTarget.requestSubmit()}}}><fieldset><label>Сумма, BYN<input ref={amountInput} autoComplete="off" className="amount-field" inputMode="numeric" placeholder="0,00" value={amount} onChange={e=>setAmount(e.target.value)} onBlur={e=>setAmount(normalizeExpenseAmount(e.currentTarget.value))} required/></label><div className="type-picker"><span className="field-title">Категория</span><div className="chips">{!visible.length&&<p className="hint">На эту дату нет категорий.</p>}{visible.map(name=><button type="button" key={name} aria-pressed={selected===name} style={{'--task-color':categoryColor(name)} as React.CSSProperties} className={selected===name?'selected':''} onClick={()=>{setCategory(name);setMessage('')}}>{name}</button>)}</div><div className="type-actions">{ranked.length>4&&<button type="button" className="type-toggle" aria-expanded={expandedTypes} onClick={()=>setExpandedTypes(v=>!v)}><span>{expandedTypes?'Свернуть':'Все категории'}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{transform:expandedTypes?'rotate(180deg)':undefined}}><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></button>}{!visible.length&&<a href="#settings" className="type-add">Настроить категории →</a>}</div></div><QuickDate date={date} onChange={value=>{setDate(value);setMessage('')}}/><details><summary>Добавить примечание</summary><label>Примечание<input maxLength={200} value={note} onChange={e=>setNote(e.target.value)}/></label></details><button className="primary wide">Добавить расход</button><p className="hint" role="status" hidden={!message}>{message}</p></fieldset></form></section>
 <section className="panel today-records"><div className="panel-heading"><div><h2>Сегодняшние расходы</h2><p className="hint">{todayExpenses.length} записей · {money(todaySpent)} BYN</p></div><button className="quiet" onClick={()=>{setMonth(today().slice(0,7));setEdit(null);setView('history')}}>Вся история →</button></div><div className="record-list">{todayExpenses.slice(0,3).map(t=>renderExpense(t))}</div>{!todayExpenses.length&&<p className="empty">Сегодня расходов пока нет.</p>}</section>
 </div>
 <div className="home-insights"><section className="panel quick-metrics home-statistics" aria-label="Сводка расходов">
  <header className="home-summary-heading"><h2>Сводка расходов</h2><span>{new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(asOf))}</span></header>
  <div className="home-summary-main">
   <div className="quick-metric summary-primary"><h2>За месяц</h2><strong>{money(spending.month)} <small>BYN</small></strong></div>
  </div>
  <div className="home-summary-periods">
   <div className="quick-metric"><h2>Сегодня</h2><strong>{money(spending.today)} <small>BYN</small></strong></div>
   <div className="quick-metric"><h2>За неделю</h2><strong>{money(spending.week)} <small>BYN</small></strong></div>
  </div>
 </section>
 <aside className="money-overview"><section className="panel finance-cycle" aria-label="Зарплатный период"><header className="finance-cycle-head"><h2>Зарплатный период</h2></header><CashPeriodCard data={data} date={asOf}/><section className="salary-limit-summary" aria-label="Лимит зарплатного периода">
  <div className="quick-metric"><h2>Потрачено за период</h2>
   <strong>{money(cycle.spent)} <small>BYN</small></strong>
   <p className="hint">{cycle.lastPayment?'С '+dateLabel(cycle.lastPayment):'До первой записанной выплаты'}</p>
   {cycleCategories.length>0&&<details><summary>По категориям</summary>
    {cycleCategories.map(({name,amount})=><div className="fact" key={name}><span>{name}</span><b>{money(amount)} BYN</b></div>)}
   </details>}
  </div>
  <div className="quick-metric remaining-limit"><h2>{cycle.remaining!==null&&cycle.remaining<0?'Перерасход по лимиту':'Остаток по лимиту'}</h2>
   {cycle.remaining===null?<a className="secondary" href="#settings-budget">Задать общий лимит</a>:<>
    <strong>{money(Math.abs(cycle.remaining))} <small>BYN</small></strong>
    {cycle.guide!==null&&cycle.expected&&cycle.guideUntil?<p>Ориентир на ближайшие 7 дней: <b>{money(cycle.guide)} BYN</b><br/><small>Ориентир до {dateLabel(cycle.guideUntil)} · выплата ожидается до {dateLabel(cycle.expected)}</small></p>:
    <p className="hint">Ориентир появится, когда будет известна будущая дата выплаты.</p>}
   </>}
  </div>
 </section></section>
 <ExpenseWeek week={week} onReport={()=>{setPeriodStart(null);setEdit(null);setView('report')}}/>
 </aside></div>

</div>}
 {view==='history'&&<>
  <div className="toolbar expense-history-toolbar">
   <MonthSwitcher value={key||''} months={Object.keys(data.months)} label="Месяц расходов" onChange={value=>{setMonth(value);setEdit(null)}}/>
   <div><small>За месяц</small><b>{money(spent)} BYN</b></div>
  </div>
  <div className="expense-history" aria-label="Расходы по дням">
   {[...historyDays].map(([date,entries])=><section className="panel expense-history-day" key={date}>
    <header className="panel-heading"><h2>{dayLabel(date)}</h2><b>{money(sum(entries))} BYN</b></header>
    <div className="record-list">{entries.map(entry=>renderExpense(entry,true))}</div>
   </section>)}
   {!tx.length&&<section className="panel"><p className="empty">В этом месяце расходов нет.</p></section>}
  </div>
 </>}
 {view==='report'&&(()=>{
  const periods=calendarSpendingPeriods(data,today());
  const period=periods.find(item=>item.start===periodStart)||periods[0];
  if(!period)return <section className="panel"><p className="empty">Здесь появится статистика расходов.</p></section>;
  const rows=data.transactions.filter(row=>row.date>=period.start&&row.date<=period.end);
  return <ExpenseReport paydays={data.cash?.incomes.map(row=>row.date)} key={period.start} period={period} periods={periods} rows={rows}
   onPeriod={setPeriodStart}/>;
 })()}


</SwipePages>;
}

export default Money;
