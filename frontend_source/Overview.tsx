import {ArrowRight, CalendarDays, Clock3, Plus, ShoppingCart, Wallet} from 'lucide-react';
import {cashAt, money, sum, today, type Data} from './domain';
import {formatHours} from './HoursActivity';

export type HoursOverview = {todayMinutes:number;monthMinutes:number};

const fullDate = new Intl.DateTimeFormat('ru-RU',{
 weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Minsk',
});

export default function Overview({budget,hours,shoppingCount}:{
 budget:Data|null;
 hours:HoursOverview|null;
 shoppingCount:number|null;
}) {
 const date=today();
 const expenses=(budget?.transactions ?? []).filter(item=>item.date===date);
 const balance=budget?cashAt(budget,date):null;
 const newest=expenses.slice(-4).reverse();

 return <div className="overview">
  <header className="overview-heading">
   <time dateTime={date}><CalendarDays size={16} aria-hidden="true"/>{fullDate.format(new Date())}</time>
   <h1>Обзор</h1>
  </header>

  <div className="overview-metrics">
   <section className="overview-card hours-overview-card" aria-labelledby="overview-hours">
    <div className="overview-card-label"><Clock3 size={19} aria-hidden="true"/><h2 id="overview-hours">Время сегодня</h2></div>
    <strong className="overview-number">{hours?formatHours(hours.todayMinutes):'—'}</strong>
    {hours&&<p>За месяц · {formatHours(hours.monthMinutes)}</p>}
    <a className="overview-action" href="#hours"><Plus size={17} aria-hidden="true"/> Записать часы</a>
   </section>

   <section className="overview-card money-overview-card" aria-labelledby="overview-money">
    <div className="overview-card-label"><Wallet size={19} aria-hidden="true"/><h2 id="overview-money">Расходы сегодня</h2></div>
    <strong className="overview-number">{budget?money(sum(expenses)):'—'}{budget&&<small>BYN</small>}</strong>
    {balance!==null&&<p>Баланс · {money(balance)} BYN</p>}
    <a className="overview-action" href="#money"><Plus size={17} aria-hidden="true"/> Добавить расход</a>
   </section>
  </div>

  <div className="overview-bottom">
   <section className="panel overview-ledger">
    <div className="panel-heading">
     <h2>Последние расходы</h2>
     <a className="quiet" href="#money">Раздел «Деньги» <ArrowRight size={16} aria-hidden="true"/></a>
    </div>
    {newest.length>0?<ul className="overview-expenses">
     {newest.map(row=><li key={row.id}>
      <span><b>{row.category}</b>{row.note&&<small>{row.note}</small>}</span>
      <strong>{money(row.amount)} BYN</strong>
     </li>)}
    </ul>:<p className="empty">{budget?'Сегодня расходных записей нет.':'Данные о расходах загружаются…'}</p>}
   </section>
   <a className="overview-shopping" href="/shopping">
    <span className="overview-shopping-icon"><ShoppingCart size={22} aria-hidden="true"/></span>
    <span>
     <strong>Список покупок</strong>
     {shoppingCount!==null&&<small>{shoppingCount===0?'Нет оставшихся позиций':`Осталось купить · ${shoppingCount}`}</small>}
    </span>
    <ArrowRight size={19} aria-hidden="true"/>
   </a>
  </div>
 </div>;
}
