import {settingsHref} from './tracker-route';
import {LayoutItems,type LayoutTarget} from './LayoutItems';
import {useState,type ReactNode} from 'react';
import {ArrowUpRight, Wallet} from 'lucide-react';
import ExpenseBars from './ExpenseBars';
import {dayLabel} from './DayCalendar';
import {currencyLabel,money,monthLabel,sum,type Data} from './domain';
import type {expenseWindow} from './expense-window';
import {payCycle} from './paycycle';

export function CashPeriodCard({data,date,layoutTarget,widgetControls}:{data:Data,date:string;layoutTarget?:LayoutTarget;widgetControls?:ReactNode}) {
 const cycle=payCycle(data,date);
 if(cycle.balance===null) {
  const month=date.slice(0,7);
  const spent=sum(data.transactions.filter(row=>row.date.startsWith(month)&&row.date<=date));
  return <section className={'panel cash-period'+(widgetControls?' has-widget-controls':'')} {...layoutTarget}>{widgetControls}
   <div className="panel-heading"><h2>Потрачено за месяц</h2><Wallet size={20} aria-hidden="true"/></div>
   <LayoutItems group="moneyPeriod" items={{spent:<strong>{money(spent)} <small>{currencyLabel()}</small></strong>}}/>
   <p className="hint">{monthLabel(month)} · по {dayLabel(date)}</p>
   <p className="hint">Запиши выплату, чтобы видеть баланс зарплатного периода.</p>
  <a className="secondary wide stats-link" href={settingsHref('budget')}>Учёт зарплаты <ArrowUpRight size={17} aria-hidden="true"/></a>
  </section>;
 }
 return <section className={'panel cash-period'+(widgetControls?' has-widget-controls':'')} {...layoutTarget}>{widgetControls}
  <div className="panel-heading"><h2>Потрачено за период</h2><Wallet size={20} aria-hidden="true"/></div>
  {cycle.start&&<p className="hint">Период с {dayLabel(cycle.start)} по {dayLabel(date)}</p>}
  <LayoutItems group="moneyPeriod" items={{
   spent:<strong>{money(cycle.spent)} <small>{currencyLabel()}</small></strong>,
   balance:<dl className="cash-facts"><div><dt>{cycle.balance<0?'Перерасход':'Осталось на траты'}</dt><dd className={cycle.balance<0?'cash-deficit':undefined}>{money(Math.abs(cycle.balance))} {currencyLabel()}</dd></div></dl>,
   saved:<dl className="cash-facts"><div><dt>Отложено всего</dt><dd>{money(cycle.saved)} {currencyLabel()}</dd></div></dl>,
  }}/>
  <a className="secondary wide stats-link" href={settingsHref('budget')}>Учёт зарплаты <ArrowUpRight size={17} aria-hidden="true"/></a>
 </section>;
}

export default function ExpenseWeek({week,onReport,layoutTarget,widgetControls}:{week:ReturnType<typeof expenseWindow>,onReport:()=>void;layoutTarget?:LayoutTarget;widgetControls?:ReactNode}) {
 const [selected,setSelected]=useState<string|null>(null);
 return <section className={'panel compact-summary expense-week'+(widgetControls?' has-widget-controls':'')} {...layoutTarget}>{widgetControls}
  <h2>Расходы по дням</h2>
  <p className="week-dates">{dayLabel(week.start)} — {dayLabel(week.end)}</p>
  <ExpenseBars weekly days={week.days} label="Расходы за последние семь дней" selected={selected} onSelect={setSelected}/>
  <button type="button" className="secondary wide stats-link" onClick={onReport}>Статистика расходов <ArrowUpRight size={18} aria-hidden="true"/></button>
 </section>;
}
