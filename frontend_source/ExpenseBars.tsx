import {useState,type CSSProperties} from 'react';
import {dayLabel} from './DayCalendar';
import {money,currencyLabel} from './domain';

export type ExpenseDay={date:string,amount:number};

export default function ExpenseBars({days,label,weekly=false,calendarWeek=false,ceiling,selected,onSelect}:{
 days:ExpenseDay[];
 label:string;
 weekly?:boolean;
 calendarWeek?:boolean;
 ceiling?:number;
 selected:string|null;
 onSelect:(date:string|null)=>void;
}) {
 const [hover,setHover]=useState<string|null>(null);
 const [focus,setFocus]=useState<string|null>(null);
 const visible=days.find(day=>day.date===(hover||focus||selected));
 const max=Math.max(.01,ceiling||0,...days.map(day=>day.amount));
 return <div className={'expense-bars'+(weekly?' expense-bars-week':calendarWeek?' expense-bars-calendar':'')}>
  <div className="expense-bar-readout">
   {visible
    ? <><span>{dayLabel(visible.date)}</span><strong>{money(visible.amount)} <small>{currencyLabel()}</small></strong></>
    : <span className="muted">Выбери день, чтобы увидеть сумму</span>}
  </div>
  <div className="expense-bars-scroll">
   <div className="expense-bars-grid" role="group" aria-label={label} style={{'--days':days.length} as CSSProperties}>
    {days.map((day,index)=>{
     const active=visible?.date===day.date;
     return <button key={day.date} type="button" className={'expense-bar'+(active?' is-current':'')}
      title={dayLabel(day.date)+' · '+money(day.amount)+' '+currencyLabel()}
      aria-label={dayLabel(day.date)+' · '+money(day.amount)+' '+currencyLabel()} aria-pressed={selected===day.date}
      onPointerEnter={event=>{if(event.pointerType!=='touch')setHover(day.date)}} onPointerLeave={()=>setHover(null)}
      onFocus={()=>setFocus(day.date)} onBlur={()=>setFocus(null)}
      onClick={()=>onSelect(selected===day.date?null:day.date)}>
      <span className="expense-bar-track"><span className="expense-bar-fill" style={{
       '--fill':day.amount>0?Math.max(3,day.amount/max*100)+'%':'2px',
       '--bar-delay':Math.min(index,14)*12+'ms',
      } as CSSProperties}/></span>
      <span className="expense-bar-label" aria-hidden="true">
       {weekly?new Date(day.date+'T12:00').toLocaleDateString('ru-RU',{weekday:'short'}):Number(day.date.slice(-2))}
      </span>
     </button>;
    })}
   </div>
  </div>
 </div>;
}
