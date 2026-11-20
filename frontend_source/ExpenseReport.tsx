import {useRef,useState,type CSSProperties} from 'react';
import {dayLabel} from './DayCalendar';
import ExpenseBars from './ExpenseBars';
import {categoryColor} from './chart-utils';
import {calendarWeekStart,cents,money,shiftDate,sum,type Category,type Tx} from './domain';

import type {periodBalance,SpendingPeriod} from './paycycle';

export function expenseCategories(rows:Tx[]) {
 const totals=new Map<string,number>();
 for(const row of rows)totals.set(row.category,(totals.get(row.category)||0)+cents(row.amount));
 return [...totals].map(([name,amount])=>({name,amount:amount/100})).sort((a,b)=>b.amount-a.amount);
}

export function datesByWeek(start:string,end:string) {
 const weeks:string[][]=[];
 for(let first=start;first<=end;){
  const weekEnd=shiftDate(calendarWeekStart(first),6);
  const last=weekEnd<end?weekEnd:end;
  const dates:string[]=[];
  for(let date=first;date<=last;date=shiftDate(date,1))dates.push(date);
  weeks.push(dates);
  first=shiftDate(last,1);
 }
 return weeks;
}

function dateRange(start:string,end:string) {
 if(start===end)return dayLabel(start);
 if(start.slice(0,7)===end.slice(0,7))return Number(start.slice(-2))+'–'+dayLabel(end);
 return dayLabel(start)+' — '+dayLabel(end);
}
function periodLabel({start,end}:SpendingPeriod) {
 const fromYear=start.slice(0,4),toYear=end.slice(0,4);
 return fromYear===toYear?dateRange(start,end)+' '+fromYear:
  dayLabel(start)+' '+fromYear+' — '+dayLabel(end)+' '+toYear;
}
function weekLabel(dates:string[]) {
 return dateRange(dates[0],dates[dates.length-1]);
}

export default function ExpenseReport({period,periods,rows,limits,balance,onPeriod}:{
 period:SpendingPeriod;
 periods:SpendingPeriod[];
 rows:Tx[];
 limits:Category[];
 balance:ReturnType<typeof periodBalance>;
 onPeriod:(start:string)=>void;
}) {
 const [day,setDay]=useState<string|null>(null);
 const [pickedWeek,setPickedWeek]=useState<string|null>(null);
 const [category,setCategory]=useState<string|null>(null);
 const [showAll,setShowAll]=useState(false);
 const rhythm=useRef<HTMLElement>(null);
 const allCategories=expenseCategories(rows);
 const filter=allCategories.some(item=>item.name===category)?category:null;
 const spent=sum(rows);
 const byDay=new Map<string,Tx[]>();
 for(const row of rows){
  if(filter&&row.category!==filter)continue;
  const existing=byDay.get(row.date);
  if(existing)existing.push(row);
  else byDay.set(row.date,[row]);
 }

 const latest=rows.reduce((date,row)=>row.date>date?row.date:date,'');
 const weeks=datesByWeek(period.start,period.end).map(dates=>({
  id:dates[0],dates,total:sum(dates.flatMap(date=>byDay.get(date)||[])),
 }));
 const activeWeek=weeks.find(week=>week.id===pickedWeek)||
  weeks.find(week=>week.dates.includes(latest))||weeks.at(-1)!;
 const days=activeWeek.dates.map(date=>({date,amount:sum(byDay.get(date)||[])}));
 const selectedRows=day?byDay.get(day)||[]:[];
 const highestWeek=Math.max(.01,...weeks.map(week=>week.total));
 const highestDay=Math.max(.01,...[...byDay.values()].map(sum));
 const configured=limits.filter(item=>!item.archived&&item.limit>0).map(item=>{
  const amount=allCategories.find(category=>category.name===item.name)?.amount||0;
  return {...item,amount,remaining:(cents(item.limit)-cents(amount))/100};
 }).sort((a,b)=>a.remaining-b.remaining);
 const dayCount=weeks.reduce((total,week)=>total+week.dates.length,0);
 const categories=showAll?allCategories:allCategories.slice(0,5);

 function selectCategory(name:string|null){
  setCategory(name);
  setDay(null);
  if(name)rhythm.current?.scrollIntoView({block:'nearest'});
 }

 return <div className="expense-report">
  <section className="panel expense-report-heading">
   <div className="expense-report-total"><h2>Потрачено за период</h2><strong>{money(spent)} <small>BYN</small></strong><span className="expense-period-dates">{periodLabel(period)}</span></div>
   <div className="expense-report-facts">
    <dl>
     {balance&&<div><dt>В начале периода</dt><dd>{money(balance.available)} <small>BYN</small></dd></div>}
     {balance&&<div><dt>{balance.balance<0?'Перерасход':balance.closed?'Отложено':'Осталось'}</dt>
      <dd className={balance.balance<0?'cash-deficit':undefined}>{money(Math.abs(balance.closed&&balance.balance>=0?balance.saved:balance.balance))} <small>BYN</small></dd></div>}
     {!balance&&!!dayCount&&<div><dt>В среднем в день</dt><dd>{money(spent/dayCount)} <small>BYN</small></dd></div>}
    </dl>
    <label>Период<select value={period.start} onChange={e=>onPeriod(e.target.value)}>
     {periods.map(item=><option key={item.start} value={item.start}>{periodLabel(item)}</option>)}
    </select></label>
   </div>
  </section>

  {rows.length>0?<section className="panel expense-report-main" ref={rhythm}>
   <div className="expense-chart-heading">
    <h2>По неделям</h2>
    {filter&&<button className="quiet expense-filter" type="button" onClick={()=>selectCategory(null)}
     aria-label={'Сбросить фильтр: '+filter}>{filter} <span aria-hidden="true">×</span></button>}
   </div>
   <div className="expense-week-picker" role="group" aria-label="Недели периода">
    {weeks.map(week=><button type="button" className="expense-week-option" key={week.id}
     aria-pressed={activeWeek.id===week.id}
     aria-label={weekLabel(week.dates)+' · '+money(week.total)+' BYN'}
     title={money(week.total)+' BYN'}
     onClick={()=>{setPickedWeek(week.id);setDay(null)}}>
     <span className="expense-week-option-track" aria-hidden="true"><i style={{height:week.total/highestWeek*100+'%'}}/></span>
     <span>{Number(week.id.slice(-2))}{week.dates.length>1?'–'+Number(week.dates.at(-1)!.slice(-2)):''}</span>
    </button>)}
   </div>

   <div className="expense-week-focus">
    <div className="panel-heading"><h3>{weekLabel(activeWeek.dates)}</h3><b>{money(activeWeek.total)} BYN</b></div>
    <ExpenseBars key={activeWeek.id+'-'+(filter||'')} calendarWeek days={days} ceiling={highestDay}
     label={filter?'Расходы по дням · '+filter:'Расходы по дням'} selected={day} onSelect={setDay}/>
    {day&&<section className="expense-selected-day" aria-label={dayLabel(day)}>
     <div className="panel-heading"><h3>{dayLabel(day)}</h3><b>{money(sum(selectedRows))} BYN</b></div>
     {selectedRows.length?<ul className="expense-day-list">
      {[...selectedRows].reverse().map(row=><li key={row.id}>
       <span><i style={{background:categoryColor(row.category)}}/>{row.category}
        {row.note&&<small>{row.note}</small>}
       </span><b>{money(row.amount)} BYN</b>
      </li>)}
     </ul>:<p className="hint">{filter?'В этой категории за день трат не было.':'В этот день трат не было.'}</p>}
    </section>}
   </div>
  </section>:<section className="panel"><p className="empty">За этот период расходов пока нет.</p></section>}

  {(categories.length>0||configured.length>0)&&<section className="panel expense-report-categories">
   <h2>Куда ушли деньги</h2>
   {!!categories.length&&<>
    <div className="expense-category-mix" aria-hidden="true">
     {categories.map(({name,amount})=><i key={name} className={filter===name?'selected':''}
      style={{flexGrow:amount,backgroundColor:categoryColor(name)}}/>)}
     {!showAll&&allCategories.length>categories.length&&<i className="expense-category-rest"
      style={{flexGrow:sum(allCategories.slice(categories.length))}}/>}
    </div>
    <div className="expense-category-chart" role="group" aria-label="Фильтр по категориям">
     {categories.map(({name,amount})=>
      <button type="button" className="expense-category-bar" key={name} aria-pressed={filter===name}
       onClick={()=>selectCategory(filter===name?null:name)}
       style={{'--category-color':categoryColor(name)} as CSSProperties}>
       <span><i/>{name}</span>
       <span className="expense-category-amount"><b>{money(amount)} BYN</b><small>{Math.round(amount/Math.max(.01,spent)*100)}%</small></span>
      </button>)}
    </div>
   </>}
   {allCategories.length>5&&<button type="button" className="quiet" aria-expanded={showAll} onClick={()=>setShowAll(!showAll)}>
    {showAll?'Свернуть':`Ещё ${allCategories.length-5}`}
   </button>}
   {!!configured.length&&<section className="expense-limits">
    <div className="panel-heading"><h3>Лимиты периода</h3><a className="quiet" href="#settings">Настроить</a></div>
    {period.kind==='salary'&&<p className="hint">Лимиты берутся из месяца начала периода.</p>}
    {configured.map(({name,limit,amount,remaining})=>
     <div className="expense-limit-item" key={name}>
      <div className="panel-heading"><span>{name}</span><b>{money(amount)} / {money(limit)} BYN</b></div>
      <progress aria-label={name} max={limit} value={Math.min(limit,amount)} className={remaining<0?'limit-over':undefined}/>
      <small className={remaining<0?'cash-deficit':undefined}>{remaining<0?'Сверх лимита':'Осталось'} {money(Math.abs(remaining))} BYN</small>
     </div>)}
   </section>}
  </section>}
 </div>;
}
