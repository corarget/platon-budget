import {settingsHref} from './tracker-route';
import {useBoardWidgets} from './InlineCustomizer';
import {useState,type ReactNode} from 'react';
import {CalendarDays,Clock3,Plus,ShoppingCart,Wallet} from 'lucide-react';
import {cents,money,currencyLabel,parseAmount,readPreference,today,type Data,type Tx} from './domain';
import {expenseOverview,financeOverview} from './finance';
import {dayLabel} from './DayCalendar';
import {formatHours} from './HoursActivity';
import ExpenseEdit from './ExpenseEdit';
import {LayoutItems,type LayoutTarget} from './LayoutItems';
import {useInlineLayout} from './inline-layout';
import {visibleItems} from './personalization';
import {workedMonthForPayDate} from './paycycle';

export type HoursOverview = {todayMinutes:number;weekMinutes:number;monthMinutes:number;activeDays:number;previousMonthMinutes:number};

const fullDate = new Intl.DateTimeFormat('ru-RU',{
 weekday:'long',day:'numeric',month:'long',timeZone:'Europe/Minsk',
});
const byn=(amount:number|null)=>amount===null?'—':money(amount)+' '+currencyLabel();

function Figure({label,children,layoutTarget}:{label:string;children:ReactNode;layoutTarget?:LayoutTarget}) {
 return <div {...layoutTarget}><dt>{label}</dt><dd>{children}</dd></div>;
}

function Change({current,previous}:{current:number;previous:number|null}) {
 if(previous===null||previous===0)return null;
 const delta=Math.round((current/previous-1)*100);
 return <small className="finance-comparison" data-tone={delta>0?'warning':delta<0?'success':'neutral'}>{delta===0?'Без изменений':(delta>0?'+':'')+delta+'%'}</small>;
}

export default function LegacyOverview({budget,hours,shoppingCount,addExpense,pending,onHistory}:{
 budget:Data|null;
 hours:HoursOverview|null;
 shoppingCount:number|null;
 addExpense:(entry:Tx,original:Tx)=>boolean;
 pending:Set<string>;
 onHistory:()=>void;
}) {
 const {editing:layoutEditing}=useInlineLayout();
 const widgets=useBoardWidgets('overview');
 const [purchase,setPurchase]=useState('');
 const [breakdownExpanded,setBreakdownExpanded]=useState(false);
 const [editing,setEditing]=useState<string|null>(null);
 const date=today();
 const report=budget?expenseOverview(budget,date):null;
 const finance=budget?financeOverview(budget,date):null;
 const newest=(budget?.transactions??[]).filter(row=>row.date<=date).reverse()
  .sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4);
 const purchaseAmount=parseAmount(purchase);
 const previousWorkedMonth=workedMonthForPayDate(date);
 const effectiveRate=hours?.previousMonthMinutes&&finance?.income
  ?finance.income*60/hours.previousMonthMinutes:null;
 const salaryPlan=budget?.months[date.slice(0,7)]?.salary||null;
 const simulated=finance?.available!=null&&purchaseAmount!==null
  ?(cents(finance.available)-cents(purchaseAmount))/100:null;
 const goal=budget?.goals?.[0];
 const goalWeeks=goal?Math.max(1,Math.ceil((Date.parse(goal.deadline+'T12:00:00Z')-Date.parse(date+'T12:00:00Z'))/604800000)):0;
 const goalWeekly=goal?Math.max(0,goal.target-goal.saved)/goalWeeks:0;
 const goalDelayDays=goal&&purchaseAmount!==null&&goalWeekly>0?Math.ceil(purchaseAmount/goalWeekly*7):null;
 const compact=readPreference<{compact?:boolean}>('dashboardLayout',{})?.compact;
 const empty=visibleItems('overview').length===0;
 const cards={
  safe:<section className="overview-card money-overview-card finance-hero" aria-labelledby="finance-safe">
    <div className="overview-card-label"><Wallet size={19} aria-hidden="true"/><h2 id="finance-safe">Безопасно доступно сегодня</h2></div>
    <LayoutItems group="overviewSafe" items={{
     amount:<strong className="overview-number">{finance?.safeToday!=null?money(finance.safeToday):'—'}{finance?.safeToday!=null&&<small>{currencyLabel()}</small>}</strong>,
     payday:finance?.balance===null?<p>Укажи начальный баланс или запиши поступление в настройках.</p>:
      finance?.overdue?<p>Ожидаемая дата выплаты прошла. Запиши поступление или обнови дату.</p>:
      finance&&<p>Следующая выплата · {dayLabel(finance.payDate)} · {finance.days} дн. в расчёте</p>,
     available:<dl className="finance-single"><Figure label="Остаток до выплаты">{byn(finance?.available??null)}</Figure></dl>,
     forecast:<dl className="finance-single"><Figure label="Прогноз при текущем темпе">{byn(finance?.paceForecast??null)}</Figure></dl>,
     details:<details className="finance-details" open={layoutEditing||breakdownExpanded} onToggle={event=>{
      if(!layoutEditing)setBreakdownExpanded(event.currentTarget.open);
     }}>
      <summary>Из чего складывается лимит</summary>
      <dl><LayoutItems group="overviewBreakdown" items={{
       balance:<Figure label="Баланс по учёту">{byn(finance?.balance??null)}</Figure>,
       bills:<Figure label="Предстоит оплатить">{byn(finance?.bills??null)}</Figure>,
       reserve:<Figure label="Резерв">{byn(finance?.reserve??null)}</Figure>,
      }}/></dl>
      <a href={settingsHref('budget')}>Настроить план до зарплаты</a>
     </details>,
    }}/>
   </section>,
  week:<section className="panel finance-week" aria-labelledby="finance-week">
    <h2 id="finance-week">Расходы за 7 дней</h2>
    <LayoutItems group="overviewWeek" items={{
     amount:<strong className="overview-number">{report?money(report.week.total):'—'}{report&&<small>{currencyLabel()}</small>}</strong>,
     previous:report?.week.previousTracked&&<p className="finance-caption">Предыдущие 7 дней · {byn(report.week.previousTotal)} <Change current={report.week.total} previous={report.week.previousTotal}/></p>,
     month:<dl className="finance-single"><Figure label="За месяц">{byn(report?.current??null)}{report&&<Change current={report.current} previous={report.priorMonth}/>}</Figure></dl>,
     daily:<dl className="finance-single"><Figure label="В среднем в день">{byn(report?.daily??null)}</Figure></dl>,
     check:<dl className="finance-single"><Figure label="Средний чек">{byn(report?.averageCheck??null)}</Figure></dl>,
     forecast:<dl className="finance-single"><Figure label="Прогноз на месяц">{byn(report?.monthForecast??null)}</Figure></dl>,
     unusual:report?.unusual&&<p className="finance-insight"><b>{report.unusual.category}</b> · за последние 7 полных дней на {Math.round(report.unusual.delta/report.unusual.expected*100)}% выше среднего за предыдущие 4 недели.</p>,
    }}/>
   </section>,
  recent:<section className="panel overview-ledger">
    <div className="panel-heading"><h2>Последние расходы</h2><button type="button" className="quiet" onClick={onHistory}>Весь журнал</button></div>
    {newest.length>0?<ul className="overview-expenses">
     {newest.map(row=><li className="finance-expense" key={row.id}>
      <span><b>{row.category}</b><small>{dayLabel(row.date)}{row.note?' · '+row.note:''}</small></span>
      <strong>{byn(row.amount)}</strong>
      <button className="secondary mini" disabled={pending.has(row.id)} type="button" aria-expanded={editing===row.id}
       onClick={()=>setEditing(editing===row.id?null:row.id)}>Изменить</button>
      {editing===row.id&&budget&&<div className="finance-editor"><ExpenseEdit row={row} months={budget.months} save={addExpense} close={()=>setEditing(null)}/></div>}
     </li>)}
    </ul>:<p className="empty">{budget?'Расходов пока нет.':'Данные о расходах загружаются…'}</p>}
   </section>,
  work:<section className="panel finance-hours">
    <div className="panel-heading"><h2><Clock3 size={17} aria-hidden="true"/> Работа и доход</h2><a className="quiet" href="#hours">Часы</a></div>
    <dl><LayoutItems group="overviewWork" items={{
     today:<Figure label="Сегодня">{hours?formatHours(hours.todayMinutes):'—'}</Figure>,
     week:<Figure label="С начала недели">{hours?formatHours(hours.weekMinutes):'—'}</Figure>,
     month:<Figure label="За месяц">{hours?formatHours(hours.monthMinutes):'—'}</Figure>,
     daily:<Figure label="В рабочий день">{hours?.activeDays?formatHours(Math.round(hours.monthMinutes/hours.activeDays)):'—'}</Figure>,
     income:<Figure label="Выплачено в этом месяце">{byn(finance?.income??null)}</Figure>,
     rate:effectiveRate!==null&&<Figure label={`За час работы · ${previousWorkedMonth}`}>{byn(effectiveRate)}</Figure>,
     plan:salaryPlan!==null&&<Figure label="План за текущий рабочий месяц">{byn(salaryPlan)}</Figure>,
    }}/></dl>
   </section>,
  simulator:<section className="panel finance-simulation">
    <h2>Примерить покупку</h2>
    <label>Сумма, BYN<input inputMode="decimal" value={purchase} onChange={e=>setPurchase(e.target.value)} placeholder="0,00"/></label>
    {purchase&&purchaseAmount===null&&<p className="hint">Введи сумму больше нуля с точностью до копеек.</p>}
    <div aria-live="polite"><LayoutItems group="overviewSimulation" items={{
     balance:simulated!==null&&<dl className="finance-single"><Figure label="Остаток после покупки">{byn(simulated)}</Figure></dl>,
     safe:simulated!==null&&<dl className="finance-single"><Figure label="Доступно сегодня после покупки">{byn(finance?.safeToday==null?null:Math.max(0,(cents(finance.safeToday)-cents(purchaseAmount!))/100))}</Figure></dl>,
     goal:goal&&goalDelayDays!==null&&<p className="hint">Покупка на эту сумму отодвинет цель «{goal.name}» примерно на {goalDelayDays} дн. <a href="#planning">Открыть цели →</a></p>,
    }}/></div>
    <a className="quiet" href="#planning">Цели и накопления →</a>
    {finance?.balance===null&&<p className="hint">Для расчёта нужен баланс.</p>}
   </section>,
  shopping:<a className="overview-shopping" href="/shopping">
    <span className="overview-shopping-icon"><ShoppingCart size={22} aria-hidden="true"/></span>
    <span><strong>Список покупок</strong>
     {shoppingCount!==null&&<small>{shoppingCount===0?'Список закрыт':`Осталось купить · ${shoppingCount}`}</small>}
    </span>
   </a>,
 };
 return <div className={'overview finance-overview'+(compact?' is-compact':'')}>
  <header className="overview-heading finance-heading">
   <div><LayoutItems group="overviewHeader" items={{date:<time dateTime={date}><CalendarDays size={16}/>{fullDate.format(new Date())}</time>}}/><h1>Обзор</h1></div>
   <div className="screen-actions"><LayoutItems group="overviewHeader" items={{add:<a className="primary finance-add" href="#money/entry"><Plus size={18} aria-hidden="true"/>Расход</a>}}/></div>
  </header>
  {empty?<p className="empty">Все карточки обзора скрыты.</p>:<div className="overview-metrics finance-top finance-secondary">
   <LayoutItems group="overview" items={cards} {...widgets}/>
  </div>}
 </div>;
}
