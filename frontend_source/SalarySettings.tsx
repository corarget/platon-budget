import type {LayoutTarget} from './LayoutItems';
import {useRef,useState,type ReactNode} from 'react';
import {CalendarDays, Pencil, Plus, Trash2} from 'lucide-react';
import QuickDate from './QuickDate';
import {dayLabel} from './DayCalendar';
import {budgetMonth,cashLedger,money,currencyLabel,monthLabel,parseAmount,today,type Data,type Income} from './domain';
import {newTransactionId} from './ids';
import {payCycle,recordSalary,workedMonthForPayDate} from './paycycle';

export default function SalarySettings({data,save,busy,layoutTarget,widgetControls}:{
 data:Data;
 save:(data:Data)=>Promise<boolean>;
 busy:boolean;
 layoutTarget?:LayoutTarget;widgetControls?:ReactNode;
}) {
 const now=today(),receipts=[...(data.cash?.incomes||[])].sort((a,b)=>b.date.localeCompare(a.date));
 const latest=receipts[0],cycle=payCycle(data,now),{setAside}=cashLedger(data,now);
 const [date,setDate]=useState(now);
 const [amount,setAmount]=useState('');
 const [editing,setEditing]=useState<string|null>(null);
 const [open,setOpen]=useState(!latest);
 const [message,setMessage]=useState('');
 const section=useRef<HTMLElement>(null);
 const existing=receipts.find(item=>item.id===editing);
 const conflicting=receipts.find(item=>item.date.slice(0,7)===date.slice(0,7)&&item.id!==editing);
 const workedMonth=workedMonthForPayDate(date);
 const planned=data.months[workedMonth]?.salary;

 function choose(value:string) {
  setDate(value);setMessage('');
  if(!editing&&value.slice(0,7)!==date.slice(0,7))setAmount('');
 }
 function edit(item:Income) {
  setEditing(item.id);setDate(item.date);setAmount(String(item.amount));setMessage('');setOpen(true);
  section.current?.scrollIntoView({block:'nearest'});
 }
 function start() {
  setEditing(null);setDate(now);setAmount('');setMessage('');setOpen(true);
 }
 async function remove(item:Income) {
  if(!data.cash||!confirm('Удалить выплату за '+dayLabel(item.date)+'? Остаток и отложенное пересчитаются.'))return;
  const incomes=receipts.filter(receipt=>receipt.id!==item.id);
  const cash=incomes.length||data.cash.openingBalance?{...data.cash,incomes}:null;
  if(await save({...data,cash})){
   if(editing===item.id){setEditing(null);setDate(now);setAmount('');}
   setMessage('Выплата удалена.');
  }
 }

 return <section {...layoutTarget} className={'panel salary-settings'+(widgetControls?' has-widget-controls':'')} ref={section} id="salary-settings">{widgetControls}
  <header className="panel-heading"><h2>Зарплата</h2><CalendarDays size={19} aria-hidden="true"/></header>
  {latest?<div className="salary-latest">
   <div><span>Последняя выплата · {dayLabel(latest.date)}</span><strong>{money(latest.amount)} <small>{currencyLabel()}</small></strong></div>
   <button className="secondary mini" type="button" onClick={()=>edit(latest)} disabled={busy}><Pencil size={14}/> Изменить</button>
  </div>:<p className="hint">Запиши сумму и дату поступления. Так начнётся отдельный период расходов.</p>}
  {cycle.start&&<p className="hint">Следующее окно выплаты · {dayLabel(cycle.windowStart)} – {dayLabel(cycle.target)}</p>}
  {!open&&<button type="button" className="primary wide" onClick={start}><Plus size={16}/> Записать выплату</button>}
  {open&&<form className="salary-form" onSubmit={async event=>{
   event.preventDefault();
   const value=parseAmount(amount);
   if(!date||date>now||!value){setMessage('Проверь дату поступления и сумму.');return}
   if(conflicting){setMessage('За этот месяц выплата уже есть. Открой её для редактирования.');return}
   try {
    const id=existing?.id||newTransactionId();
    const next=recordSalary(data,{id,date,month:date.slice(0,7),amount:value,countInBalance:existing?.countInBalance!==false});
    if(await save(next)){
     setMessage('Выплата сохранена. Период и остаток пересчитаны.');
     setOpen(false);setEditing(null);
    }
   } catch(error){setMessage((error as Error).message);}
  }}>
   <fieldset disabled={busy}>
    {editing&&<h3>Изменить выплату</h3>}
    <div className="form-grid">
     <QuickDate label="Дата поступления" date={date} min={data.cash?.openingBalance?data.cash.openingDate:undefined} max={now} onChange={choose}/>
     <label>Получено, BYN<input inputMode="decimal" required value={amount} onChange={event=>{setAmount(event.target.value);setMessage('')}}/></label>
    </div>
    {conflicting?<p className="salary-duplicate">Выплата за этот месяц уже есть. <button className="quiet" type="button" onClick={()=>edit(conflicting)}>Открыть выплату</button></p>:
     !!planned&&<p className="hint">План за {monthLabel(workedMonth)} · <button type="button" className="quiet" onClick={()=>setAmount(String(planned))}>{money(planned)} {currencyLabel()}</button></p>}
    {((date===data.cash?.openingDate&&(data.cash?.openingBalance||0)>0)||existing?.countInBalance===false)&&<p className="hint">Эта сумма уже учтена в балансе.</p>}
    <p className="hint salary-rule">С даты выплаты начинается новый период. Положительный остаток предыдущего периода учитывается как отложенные деньги.</p>
    <div className="settings-actions">
     <button className="primary" disabled={!!conflicting}>{editing?'Сохранить изменения':'Сохранить выплату'}</button>
     <button className="quiet" type="button" onClick={()=>{setOpen(false);setEditing(null);setMessage('')}}>Отменить</button>
    </div>
   </fieldset>
  </form>}
  {receipts.length>0&&<details className="salary-history">
   <summary>История выплат · {receipts.length}</summary>
   {receipts.map(item=><div className="salary-history-item" key={item.id}>
    <span>{dayLabel(item.date)} {item.date.slice(0,4)} <b>{money(item.amount)} {currencyLabel()}</b>
     {(setAside.get(item.id)||0)>0&&<small>Отложено {money(setAside.get(item.id)||0)} {currencyLabel()}</small>}</span>
    <div>
     <button className="quiet" type="button" disabled={busy} aria-label={'Изменить выплату '+item.date} title="Изменить выплату" onClick={()=>edit(item)}><Pencil size={17}/></button>
     <button className="quiet" type="button" disabled={busy} aria-label={'Удалить выплату '+item.date} title="Удалить выплату" onClick={()=>remove(item)}><Trash2 size={17}/></button>
    </div>
   </div>)}
  </details>}
  <SalaryPlan data={data} save={save} busy={busy}/>
  {message&&<p className="hint" role="status">{message}</p>}
 </section>;
}

function SalaryPlan({data,save,busy}:{data:Data,save:(data:Data)=>Promise<boolean>,busy:boolean}) {
 const now=today().slice(0,7);
 const [month,setMonth]=useState(now),[message,setMessage]=useState('');
 const config=budgetMonth(data.months,month);
 const months=[...new Set([now,...Object.keys(data.months)])].sort().reverse();
 return <details className="settings-disclosure">
  <summary>План и ожидаемое окно</summary>
  <p className="hint">Укажи месяц работы. Окно применяется к выплате в следующем месяце.</p>
  <form key={month} onSubmit={async event=>{
   event.preventDefault();
   const fields=new FormData(event.currentTarget);
   const salary=Number(fields.get('salary')),payStart=Number(fields.get('start')),payEnd=Number(fields.get('end'));
   if(payStart>payEnd){setMessage('Начало окна должно быть раньше конца.');return}
   if(await save({...data,months:{...data.months,[month]:{...config,salary,payStart,payEnd}}}))setMessage('План сохранён.');
  }}>
   <fieldset disabled={busy}>
    <label>За какой месяц<select value={month} onChange={event=>{setMonth(event.target.value);setMessage('')}}>{months.map(key=><option value={key} key={key}>{monthLabel(key)}</option>)}</select></label>
    <label>Плановая зарплата, BYN<input type="number" name="salary" min="0" max="1000000000" step=".01" defaultValue={config.salary} required/></label>
    <div className="form-grid">
     <label>С числа<input name="start" type="number" min="1" max="28" defaultValue={config.payStart??5} required/></label>
     <label>По число<input name="end" type="number" min="1" max="28" defaultValue={config.payEnd??15} required/></label>
    </div>
    <button className="secondary">Сохранить план</button>
   </fieldset>
  </form>
  {message&&<p className="hint" role="status">{message}</p>}
 </details>;
}
