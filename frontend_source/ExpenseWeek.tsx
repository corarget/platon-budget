import {useState} from 'react';
import ExpenseBars from './ExpenseBars';
import {dayLabel} from './DayCalendar';
import {money,type Data} from './domain';
import {expenseWindow} from './expense-window';
import {payCycle} from './paycycle';

export default function ExpenseWeek({data,date,onReport}:{data:Data,date:string,onReport:()=>void}) {
 const [selected,setSelected]=useState<string|null>(null);
 const week=expenseWindow(data,date);
 const cycle=payCycle(data,date);
 const change=week.total-week.previousTotal;
 return <section className="panel compact-summary expense-week">
  <h2>Траты за последние 7 дней</h2>
  <strong>{money(week.total)} <small>BYN</small></strong>
  <p className="week-dates">{dayLabel(week.start)} — {dayLabel(week.end)}</p>
  {week.previousTracked&&<p className="expense-week-change">
   {Math.abs(change)<.005?'Столько же, сколько за прошлые 7 дней':'На '+money(Math.abs(change))+' BYN '+(change<0?'меньше':'больше')+', чем за прошлые 7 дней'}
  </p>}
  <ExpenseBars weekly days={week.days} label="Расходы за последние семь дней" selected={selected} onSelect={setSelected}/>
  {week.completedDays>0&&<p className="expense-week-quiet">Дней без записанных трат <b>{week.quietDays} из {week.completedDays}</b></p>}
  {cycle.start&&<div className="fact expense-cycle">
   <span>За зарплатный период<small>С {dayLabel(cycle.start)}</small></span><b>{money(cycle.spent)} BYN</b>
  </div>}
  {cycle.balance!==null&&<div className="expense-balance">
   <div><span>Остаток на траты</span><b>{money(cycle.balance)} BYN</b></div>
   <div><span>Отложено</span><b>{money(cycle.saved)} BYN</b></div>
  </div>}
  <button type="button" className="secondary wide stats-link" onClick={onReport}>Статистика <span aria-hidden="true">→</span></button>
 </section>;
}
