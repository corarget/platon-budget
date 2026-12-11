import SwipePages from './SwipePages';
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import MonthSwitcher from './MonthSwitcher';
import {Wallet} from 'lucide-react';
import {type Data,type Tx,budgetMonth,today,money,sum,parseAmount,readPreference,setPreference,calendarWeekStart,shiftDate} from './domain';
import {newTransactionId} from './ids';
import {categoryColor,rankTaskTypes} from './chart-utils';
import QuickDate from './QuickDate';
import {dayLabel} from './DayCalendar';
import {calendarSpendingPeriods,salaryPeriodLimit} from './paycycle';
import ExpenseEdit from './ExpenseEdit';
import {normalizeExpenseAmount} from './expense-amount';
import ExpenseReport,{expenseCategories} from './ExpenseReport';
import ExpenseWeek from './ExpenseWeek';
import {expenseWindow} from './expense-window';
import type {ExpenseJob} from './expense-outbox';
function Money({data,active,reopen,save,busy,addExpense,jobs,retry,stamp,loading,refresh}:{data:Data,active:boolean,reopen:number,save:(d:Data)=>Promise<boolean>,busy:boolean,addExpense:(row:Tx,original:Tx|null)=>boolean,jobs:ExpenseJob[],retry:(id:string)=>void,stamp:string,loading:boolean,refresh:()=>void}){
 const [entryOpen,setEntryOpen]=useState(false);const drawerRef=useRef<HTMLDialogElement>(null);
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
   <div className="record-summary"><b className="category-tag" style={{'--task-color':categoryColor(t.category)} as React.CSSProperties}>{t.category}</b><small>{dayLabel(t.date)}{t.note?' · '+t.note:''}</small></div>
   <b className="expense-record-amount">{money(t.amount)} <small>BYN</small></b>
   <button type="button" className="secondary mini" aria-expanded={edit?.id===t.id} disabled={jobs.some(j=>j.id===t.id)} onClick={()=>setEdit(edit?.id===t.id?null:t)}>Изменить</button>
   {history&&<button type="button" className="quiet" aria-label="Удалить расход" disabled={busy} onClick={()=>{if(confirm('Удалить расход '+money(t.amount)+' BYN?'))save({...data,transactions:data.transactions.filter(x=>x.id!==t.id)})}}>×</button>}
  </div>
  {edit?.id===t.id&&<ExpenseEdit key={t.id} row={edit} months={data.months} save={addExpense} close={()=>setEdit(null)}/>}
 </div>;
 const cycle=salaryPeriodLimit(data,today());
 const cycleCategories=expenseCategories(cycle.rows);
 const dateLabel=(value:string)=>new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value));
 const week=view==='entry'?(()=>{const base=expenseWindow(data,today()),start=calendarWeekStart(today());return {...base,start,end:shiftDate(start,6),days:Array.from({length:7},(_,i)=>{const date=shiftDate(start,i);return {date,amount:date>today()?0:sum(data.transactions.filter(t=>t.date===date))}})}})():null;
 useLayoutEffect(()=>{const dialog=drawerRef.current;if(!dialog)return;if(entryOpen&&active&&view==='entry'){if(!dialog.open)dialog.showModal();amountInput.current?.focus()}else if(dialog.open)dialog.close();return()=>{if(dialog.open)dialog.close()}},[entryOpen,active,view]);
 function submit(e:React.FormEvent){e.preventDefault();const n=parseAmount(normalizeExpenseAmount(amount));if(!n){setMessage('Введи сумму больше нуля');return}if(data.cash?.openingBalance&&date<data.cash.openingDate){setMessage('Дата расхода раньше начала учёта.');return}if(!selected){setMessage('Выбери категорию.');return}const row={id:newTransactionId(),date,amount:n,category:selected,note};if(addExpense(row,null)){setEntryOpen(false);setAmount('');setCategory('');setNote('');setDate(today());setMessage('');setExpandedTypes(false);setPreference('moneyDraft',{amount:'',date:today(),note:''});if(window.innerWidth>650)amountInput.current?.focus()}}
 return <SwipePages onStep={step=>{
  const pages=["entry","history","report"] as const;
  const next=pages[pages.findIndex(item=>item===view)+step];
  if(next&&!edit&&!entryOpen){setView(next);window.scrollTo(0,0)}
 }}><div className="page-heading"><h1>Деньги</h1><button type="button" className="primary figma-add" onClick={()=>{setView('entry');setEntryOpen(true)}}>+ Расход</button><button className="quiet sync-status" onClick={refresh}>↻ {loading?(stamp?'Данные '+stamp:'Обновляю'):stamp?'Обновлено '+stamp:'Обновить'}</button></div><div className="local-nav" hidden={view==='entry'}>{[['entry','Сегодня'],['history','Все расходы'],['report','Статистика']].map(([id,label])=><button key={id} className={view===id?'selected':''} aria-pressed={view===id} onClick={()=>{setView(id);setEdit(null)}}>{label}</button>)}</div>
 {jobs.length>0&&<section className="outbox" aria-label="Отправка бюджета">{jobs.map(job=><div key={job.id} className={job.status==='failed'?'outbox-row failed':'outbox-row'}><div><b>{money(job.entry.amount)} BYN · {job.entry.category}</b><span>{job.status==='failed'?job.error:job.status==='sending'?'Отправляется':'Ожидает отправки'}</span></div>{job.status==='failed'&&<button type="button" className="secondary mini" onClick={()=>retry(job.id)}>Повторить</button>}</div>)}</section>}

 {week&&<div className="entry-layout money-workspace">
 <dialog ref={drawerRef} className="panel figma-entry" id="expense-form" aria-label="Новый расход" hidden={!entryOpen} onCancel={e=>{e.preventDefault();setEntryOpen(false)}}><button type="button" className="quiet figma-close" aria-label="Закрыть форму" onClick={()=>setEntryOpen(false)}>×</button><header className="workspace-form-head"><h2>Новый расход</h2><Wallet size={21} aria-hidden="true"/></header><form onSubmit={submit} onKeyDown={e=>{if(e.key==='Escape'&&!e.defaultPrevented){e.preventDefault();setEntryOpen(false);return}if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){e.preventDefault();e.currentTarget.requestSubmit()}}}><fieldset><label>Сумма, BYN<input ref={amountInput} autoComplete="off" className="amount-field" inputMode="numeric" placeholder="0,00" value={amount} onChange={e=>setAmount(e.target.value)} onBlur={e=>setAmount(normalizeExpenseAmount(e.currentTarget.value))} required/></label><div className="type-picker"><span className="field-title">Категория</span><div className="chips">{!visible.length&&<p className="hint">На эту дату нет категорий.</p>}{visible.map(name=><button type="button" key={name} aria-pressed={selected===name} style={{'--task-color':categoryColor(name)} as React.CSSProperties} className={selected===name?'selected':''} onClick={()=>{setCategory(name);setMessage('')}}>{name}</button>)}</div><div className="type-actions">{ranked.length>4&&<button type="button" className="type-toggle" aria-expanded={expandedTypes} onClick={()=>setExpandedTypes(v=>!v)}><span>{expandedTypes?'Свернуть':'Все категории'}</span><svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" style={{transform:expandedTypes?'rotate(180deg)':undefined}}><path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg></button>}{!visible.length&&<a href="#settings" className="type-add">Настроить категории →</a>}</div></div><QuickDate date={date} onChange={value=>{setDate(value);setMessage('')}}/><details><summary>Добавить примечание</summary><label>Примечание<input maxLength={200} value={note} onChange={e=>setNote(e.target.value)}/></label></details><button className="primary wide">Сохранить</button><p className="hint" role="status" hidden={!message}>{message}</p></fieldset></form></dialog>
 <section className="figma-hero" aria-label="Лимит зарплатного периода"><div><h2>{cycle.remaining===null?'Потрачено за период':cycle.remaining<0?'Перерасход по лимиту':'Осталось до зарплаты'}</h2><strong>{money(cycle.remaining===null?cycle.spent:Math.abs(cycle.remaining))} <small>BYN</small></strong><p>Потрачено {money(cycle.spent)} BYN{cycle.lastPayment?' · с '+dateLabel(cycle.lastPayment):''}</p>{cycle.remaining===null?<a className="figma-session" href="#settings-budget">Задать общий лимит</a>:cycle.guide!==null?<p>Ориентир на 7 дней: {money(cycle.guide)} BYN</p>:<p>Ориентир недоступен без будущей даты выплаты.</p>}</div><ExpenseWeek week={week} onReport={()=>{setPeriodStart(null);setEdit(null);setView('report')}}/></section>

 <section className="panel today-records"><div className="panel-heading"><div><h2>Последние расходы</h2><p className="hint">{todayExpenses.length} записей · {money(todaySpent)} BYN</p></div><button className="quiet" onClick={()=>{setMonth(today().slice(0,7));setEdit(null);setView('history')}}>Все расходы</button></div><div className="record-list">{[...data.transactions].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(t=>renderExpense(t,true))}</div>{!data.transactions.length&&<p className="empty">Расходов пока нет.</p>}</section>
 <aside className="money-overview"><section className="panel"><h2>Расходы по категориям</h2>{cycleCategories.map(({name,amount})=><div className="fact" key={name}><span>{name}</span><b>{money(amount)} BYN</b></div>)}</section></aside></div>}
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
