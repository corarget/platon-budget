import {useState} from 'react';
import {ArrowUpRight, Wallet} from 'lucide-react';
import ExpenseBars from './ExpenseBars';
import {dayLabel} from './DayCalendar';
import {money,monthLabel,sum,type Data} from './domain';
import {expenseWindow} from './expense-window';
import {payCycle} from './paycycle';

export function CashPeriodCard({data,date}:{data:Data,date:string}) {
 const cycle=payCycle(data,date);
 if(cycle.balance===null) {
  const month=date.slice(0,7);
  const spent=sum(data.transactions.filter(row=>row.date.startsWith(month)&&row.date<=date));
  return <section className="panel cash-period">
   <div className="panel-heading"><h2>Потрачено за месяц</h2><Wallet size={20} aria-hidden="true"/></div>
   <strong>{money(spent)} <small>BYN</small></strong>
   <p className="hint">{monthLabel(month)} · по {dayLabel(date)}</p>
   <p className="hint">Запиши выплату, чтобы видеть баланс зарплатного периода.</p>
  <a className="secondary wide stats-link" href="#settings">Учёт зарплаты <ArrowUpRight size={17} aria-hidden="true"/></a>
  </section>;
 }
 return <section className="panel cash-period">
  <div className="panel-heading"><h2>Потрачено за период</h2><Wallet size={20} aria-hidden="true"/></div>
  <strong>{money(cycle.spent)} <small>BYN</small></strong>
  {cycle.start&&<p className="hint">Период с {dayLabel(cycle.start)} по {dayLabel(date)}</p>}
  <dl className="cash-facts">
   <div><dt>{cycle.balance<0?'Перерасход':'Осталось на траты'}</dt><dd className={cycle.balance<0?'cash-deficit':undefined}>{money(Math.abs(cycle.balance))} BYN</dd></div>
   <div><dt>Отложено всего</dt><dd>{money(cycle.saved)} BYN</dd></div>
  </dl>
  <a className="secondary wide stats-link" href="#settings">Учёт зарплаты <ArrowUpRight size={17} aria-hidden="true"/></a>
 </section>;
}

export default function ExpenseWeek({data,date,onReport}:{data:Data,date:string,onReport:()=>void}) {
 const [selected,setSelected]=useState<string|null>(null);
 const week=expenseWindow(data,date);
 return <section className="panel compact-summary expense-week">
  <h2>Последние 7 дней</h2>
  <strong>{money(week.total)} <small>BYN</small></strong>
  <p className="week-dates">{dayLabel(week.start)} — {dayLabel(week.end)}</p>
  <ExpenseBars weekly days={week.days} label="Расходы за последние семь дней" selected={selected} onSelect={setSelected}/>
  <button type="button" className="secondary wide stats-link" onClick={onReport}>Статистика расходов <ArrowUpRight size={18} aria-hidden="true"/></button>
 </section>;
}
