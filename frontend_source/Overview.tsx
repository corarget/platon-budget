import {useMemo} from 'react';
import {Clock3,Play,Square} from 'lucide-react';
import LegacyOverview,{type HoursOverview} from './LegacyOverview';
import {currencyLabel,money,monthLabel,readPreference,sum,today,type Data,type Tx} from './domain';
import {expenseOverview,financeOverview} from './finance';
import {formatHours} from './HoursActivity';
import {categoryColor} from './chart-utils';

const dateLabel=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'Europe/Minsk'});
const dayShort=new Intl.DateTimeFormat('ru-RU',{weekday:'short',timeZone:'Europe/Minsk'});

export type {HoursOverview};

export default function Overview(props:{budget:Data|null;hours:HoursOverview|null;shoppingCount:number|null;addExpense:(entry:Tx,original:Tx|null)=>boolean;pending:Set<string>;onHistory:()=>void}){
 const {budget,hours}=props,date=today();
 const report=budget?expenseOverview(budget,date):null,finance=budget?financeOverview(budget,date):null;
 const active=readPreference<any>('hoursPending',null);
 const categories=useMemo(()=>budget?[...new Set(report?.week.days.flatMap(day=>budget.transactions.filter(row=>row.date===day.date).map(row=>row.category))||[])]
  .map(name=>({name,amount:sum(budget.transactions.filter(row=>row.category===name&&row.date>=report!.week.start&&row.date<=report!.week.end))}))
  .sort((a,b)=>b.amount-a.amount).slice(0,5):[],[budget,report?.week.start,report?.week.end]);
 const previous=report?.week.previousTracked?report.week.previousTotal:null;
 const delta=previous&&report?Math.round((report.week.total/previous-1)*100):null;
 const max=Math.max(1,...(report?.week.days.map(day=>day.amount)||[]));
 const month=date.slice(0,7),salary=budget?.months[month]?.salary??null;
 return <div className="phase-three-home">
  <header className="screen-heading"><div><p>{dateLabel.format(new Date(date+'T12:00:00'))}</p><h1>Главная</h1></div><a className="primary" href="/expenses">＋ Расход</a></header>
  <section className={finance?.paceForecast!=null&&finance.paceForecast<0?'home-status is-warning':'home-status'}>
   {finance?.paceForecast!=null&&finance.paceForecast<0?<><b>При текущем темпе к {dateLabel.format(new Date(finance.payDate+'T12:00:00'))} не хватит {money(Math.abs(finance.paceForecast))} {currencyLabel()}</b></>:
    <b>Можно тратить {finance?.safeToday==null?'—':money(finance.safeToday)+' '+currencyLabel()} в день · до зарплаты {finance?.days??'—'} дн.</b>}
  </section>
  <section className="home-block"><div className="block-heading"><h2>Траты по дням</h2><p><b>{report?money(report.week.total):'—'} {currencyLabel()}</b>{delta!==null&&<span data-tone={delta>0?'danger':'success'}>{delta>0?'+':''}{delta}%</span>}</p></div>
   <div className="home-bars">{report?.week.days.map(day=><div key={day.date} className={day.date===date?'is-today':''}><b>{day.amount?money(day.amount):''}</b><i style={{height:Math.max(4,day.amount/max*88)}}/><span>{dayShort.format(new Date(day.date+'T12:00:00'))}</span></div>)}</div>
  </section>
  <section className="home-hours"><div><Clock3/><span>Сегодня<b>{hours?formatHours(hours.todayMinutes):'—'}</b></span><span>Неделя<b>{hours?formatHours(hours.weekMinutes):'—'}</b></span><span>Месяц<b>{hours?formatHours(hours.monthMinutes):'—'}</b></span></div><a className="primary" href="/hours">{active?<><Square/>Стоп</>:<><Play/>Старт</>}</a></section>
  <section className="home-block"><div className="block-heading"><h2>Траты по категориям</h2><a href="/analytics">Все категории →</a></div>
   <div className="home-categories">{categories.map(item=><div key={item.name}><span>{item.name}</span><i><b style={{width:(item.amount/Math.max(1,categories[0]?.amount||1)*100)+'%',background:categoryColor(item.name)}}/></i><strong>{money(item.amount)} {currencyLabel()}</strong></div>)}</div>
  </section>
  <section className="home-earning"><span>Заработок</span><b>{monthLabel(month)}: {hours?formatHours(hours.monthMinutes):'—'} → ≈ {salary==null?'—':money(salary)+' '+currencyLabel()}</b><small>к выплате {finance?.payDate?dateLabel.format(new Date(finance.payDate+'T12:00:00')):'—'}</small></section>
  <details className="phase-three-more"><summary>Подробнее</summary><LegacyOverview {...props as any}/></details>
 </div>;
}
