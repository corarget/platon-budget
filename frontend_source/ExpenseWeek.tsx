import {useState} from 'react';
import {ArrowUpRight, Wallet} from 'lucide-react';
import ExpenseBars from './ExpenseBars';
import {dayLabel} from './DayCalendar';
import {money,type Data} from './domain';
import type {expenseWindow} from './expense-window';
import {payCycle} from './paycycle';

export function CashPeriodCard({data,date}:{data:Data,date:string}) {
 const cycle=payCycle(data,date);
 if(cycle.balance===null) {
  return <section className="panel cash-period">
   <div className="panel-heading"><h2>Фактический баланс</h2><Wallet size={20} aria-hidden="true"/></div>
   <p className="hint">Запиши выплату, чтобы видеть баланс зарплатного периода.</p>
  <a className="secondary wide stats-link" href="#settings">Учёт зарплаты <ArrowUpRight size={17} aria-hidden="true"/></a>
  </section>;
 }
 return <section className="panel cash-period">
  <div className="panel-heading"><h2>Фактический баланс</h2><Wallet size={20} aria-hidden="true"/></div>
  <strong className={cycle.balance<0?'cash-deficit':undefined}>{money(cycle.balance)} <small>BYN</small></strong>
  <dl className="cash-facts">
   <div><dt>Отложено всего</dt><dd>{money(cycle.saved)} BYN</dd></div>
  </dl>
  <a className="secondary wide stats-link" href="#settings">Учёт зарплаты <ArrowUpRight size={17} aria-hidden="true"/></a>
 </section>;
}

export default function ExpenseWeek({week,onReport}:{week:ReturnType<typeof expenseWindow>,onReport:()=>void}) {
 const [selected,setSelected]=useState<string|null>(null);
 return <section className="panel compact-summary expense-week">
  <h2>Расходы по дням</h2>
  <p className="week-dates">{dayLabel(week.start)} — {dayLabel(week.end)}</p>
  <ExpenseBars weekly days={week.days} label="Расходы за последние семь дней" selected={selected} onSelect={setSelected}/>
  <button type="button" className="secondary wide stats-link" onClick={onReport}>Статистика расходов <ArrowUpRight size={18} aria-hidden="true"/></button>
 </section>;
}
