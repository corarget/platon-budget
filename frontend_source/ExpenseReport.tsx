import {settingsHref} from './tracker-route';
import {LayoutItems} from './LayoutItems';
import {hasVisibleItems,readChoice} from './personalization';
import {useState,type CSSProperties} from 'react';
import {dayLabel} from './DayCalendar';
import DailyTrend from './DailyTrend';
import {categoryColor} from './chart-utils';
import {calendarWeekStart,cents,money,currencyLabel,shiftDate,sum,type Category,type Tx} from './domain';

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

export default function ExpenseReport({period,periods,rows,limits,balance,onPeriod,onCategory}:{
 period:SpendingPeriod;
 periods:SpendingPeriod[];
 rows:Tx[];
 limits:Category[];
 balance:ReturnType<typeof periodBalance>;
 onPeriod:(start:string)=>void;
 onCategory:(name:string)=>void;
}) {
 const [day,setDay]=useState<string|null>(null);
 const [pickedWeek,setPickedWeek]=useState<string|null>(null);
 const [range,setRange]=useState<'period'|'week'>(()=>readChoice('expenseReportRange',['period','week'],window.matchMedia?.('(max-width: 650px)')?.matches?'week':'period'));
 const [category,setCategory]=useState<string|null>(null);
 const [showAll,setShowAll]=useState(false);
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
  id:dates[0],dates,
 }));
 const activeWeek=weeks.find(week=>week.id===pickedWeek)||
  weeks.find(week=>week.dates.includes(latest))||weeks.at(-1)!;
 const visibleDates=range==='week'?activeWeek?.dates||[]:weeks.flatMap(week=>week.dates);
 const days=visibleDates.map(date=>({date,amount:sum(byDay.get(date)||[])}));
 const selectedRows=day?byDay.get(day)||[]:[];
 const highestDay=Math.max(.01,...[...byDay.values()].map(sum));
 const configured=limits.filter(item=>!item.archived&&item.limit>0).map(item=>{
  const amount=allCategories.find(category=>category.name===item.name)?.amount||0;
  return {...item,amount,remaining:(cents(item.limit)-cents(amount))/100};
 }).sort((a,b)=>a.remaining-b.remaining);
 const dayCount=weeks.reduce((total,week)=>total+week.dates.length,0);
 const categories=showAll?allCategories:allCategories.slice(0,5);
 const peak=[...byDay].map(([date,items])=>({date,total:sum(items)})).sort((a,b)=>b.total-a.total).slice(0,3);
 const categoryPreview=filter?[...rows].reverse().filter(row=>row.category===filter).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5):[];

 function selectCategory(name:string|null){
  setCategory(name);
  setDay(null);
 }

 return <>
  <div className="report-toolbar expense-period-control">
   <label>Период<select value={period.start} onChange={e=>onPeriod(e.target.value)}>
    {periods.map(item=><option key={item.start} value={item.start}>{periodLabel(item)}</option>)}
   </select></label>
  </div>
 <div className="report-page expense-report personalized-grid">
  <LayoutItems group="moneyReport" items={{
   figures:hasVisibleItems('moneyFigures')&&<section className="panel report-board expense-report-heading">
   <dl className="report-metrics">
    <LayoutItems group="moneyFigures" items={{
     spent:<div><dt>Потрачено за период</dt><dd>{money(spent)} <small>{currencyLabel()}</small></dd></div>,
     opening:balance&&<div><dt>В начале периода</dt><dd>{money(balance.available)} <small>{currencyLabel()}</small></dd></div>,
     balance:balance&&<div><dt>{balance.balance<0?'Перерасход':balance.closed?'Отложено':'Осталось'}</dt>
     <dd className={balance.balance<0?'cash-deficit':undefined}>{money(Math.abs(balance.closed&&balance.balance>=0?balance.saved:balance.balance))} <small>{currencyLabel()}</small></dd></div>,
     daily:!balance&&!!dayCount&&<div><dt>В среднем в день</dt><dd>{money(spent/dayCount)} <small>{currencyLabel()}</small></dd></div>,
    }}/>
   </dl>
  </section>,
   chart:<section className="panel expense-chart-panel">
   {rows.length>0?<section className="expense-report-main activity-card">
    <header className="activity-head">
     <div><h2>Расходы по дням</h2>{filter&&<button className="quiet expense-filter" type="button" onClick={()=>selectCategory(null)}
      aria-label={'Сбросить фильтр: '+filter}>{filter} <span aria-hidden="true">×</span></button>}</div>
     <div className="activity-range" role="group" aria-label="Период графика">
      <button type="button" aria-pressed={range==='period'} onClick={()=>setRange('period')}>Весь период</button>
      <button type="button" aria-pressed={range==='week'} onClick={()=>{setRange('week');if(day&&!activeWeek?.dates.includes(day))setDay(null)}}>Неделя</button>
     </div>
    </header>
    {range==='week'&&activeWeek&&<label className="report-week">Неделя<select value={activeWeek.id} onChange={e=>{setPickedWeek(e.target.value);setDay(null)}}>
     {weeks.map(week=><option value={week.id} key={week.id}>{weekLabel(week.dates)}</option>)}
    </select></label>}
    <LayoutItems group="moneyChart" items={{
     trend:<DailyTrend key={filter||'all'} days={days} ceiling={highestDay}
     description="Выбери день, чтобы увидеть покупки" formatAmount={amount=>money(amount)+' '+currencyLabel()}
     label={filter?'Расходы по дням · '+filter:'Расходы по дням'} selected={day} onSelect={setDay}/>,
     peak:!!peak.length&&<div className="finance-peak" aria-label="Самые дорогие дни"><span>Самые дорогие дни</span>
     {peak.map(item=><button type="button" className="quiet" key={item.date} onClick={()=>{
      setRange('period');setDay(item.date);
     }}>{dayLabel(item.date)} · {money(item.total)} {currencyLabel()}</button>)}
    </div>,
    }}/>
   </section>:<p className="report-empty">За этот период расходов пока нет.</p>}
  </section>,
   breakdown:(categories.length>0||configured.length>0)&&<section className="panel report-breakdown expense-report-categories">
   <div className="report-section-head">
    <div aria-live="polite"><h2>{day?'Расходы за '+dayLabel(day):'Расходы по категориям'}</h2>
     <LayoutItems group="moneyBreakdown" items={{dayTotal:day&&<p className="hint">Всего <b>{money(sum(selectedRows))} {currencyLabel()}</b></p>}}/></div>
    {day&&<button className="secondary mini" type="button" onClick={()=>setDay(null)}>К категориям</button>}
   </div>
   {day?<section className="expense-selected-day" aria-label={dayLabel(day)}>
    {selectedRows.length?<table className="report-table">
     <thead><tr><th scope="col">Категория</th><th scope="col">Примечание</th><th scope="col">Сумма</th></tr></thead>
     <tbody>{[...selectedRows].reverse().map(row=><tr key={row.id}><th scope="row">{row.category}</th><td>{row.note||'—'}</td><td>{money(row.amount)} {currencyLabel()}</td></tr>)}</tbody>
    </table>:<p className="report-empty">{filter?'В этой категории за день трат не было.':'В этот день трат не было.'}</p>}
   </section>:<LayoutItems group="moneyBreakdown" items={{categories:<>
    {!!categories.length&&<div className="report-category-list" role="group" aria-label="Фильтр по категориям">
     {categories.map(({name,amount})=>{
      const share=Math.round(amount/Math.max(.01,spent)*100);
      return <button type="button" className="expense-category-bar" key={name} aria-pressed={filter===name}
       onClick={()=>selectCategory(filter===name?null:name)}
       style={{'--category-color':categoryColor(name)} as CSSProperties}>
       <span><i/>{name}</span><span className="report-share"><progress max={100} value={share} aria-label={'Доля '+name}/><span>{share}%</span></span>
       <b>{money(amount)} {currencyLabel()}</b>
      </button>;
     })}
    </div>}
    {filter&&<div className="finance-category-preview">
     <h3>Операции · {filter}</h3>
     <ul className="overview-expenses">{categoryPreview.map(row=><li key={row.id}>
      <span>{dayLabel(row.date)}{row.note&&<small>{row.note}</small>}</span><strong>{money(row.amount)} {currencyLabel()}</strong>
     </li>)}</ul>
     <button type="button" className="secondary mini" onClick={()=>onCategory(filter)}>Открыть в журнале</button>
    </div>}
    {allCategories.length>5&&<button type="button" className="quiet" aria-expanded={showAll} onClick={()=>setShowAll(!showAll)}>
     {showAll?'Свернуть':`Ещё ${allCategories.length-5}`}
    </button>}
   </>}}/>}
   <LayoutItems group="moneyBreakdown" items={{limits:!!configured.length&&<details className="expense-limits">
    <summary>Лимиты периода</summary>
    <a className="quiet" href={settingsHref('budget')}>Настроить лимиты</a>
    {period.kind==='salary'&&<p className="hint">Лимиты берутся из месяца начала периода.</p>}
    {configured.map(({name,limit,amount,remaining})=>
     <div className="expense-limit-item" key={name}>
      <div className="panel-heading"><span>{name}</span><b>{money(amount)} / {money(limit)} {currencyLabel()}</b></div>
      <progress aria-label={name} max={limit} value={Math.min(limit,amount)} className={remaining<0?'limit-over':undefined}/>
      <small className={remaining<0?'cash-deficit':undefined}>{remaining<0?'Сверх лимита':'Осталось'} {money(Math.abs(remaining))} {currencyLabel()}</small>
     </div>)}
   </details>}}/>
  </section>,
  }}/>
 </div></>;
}
