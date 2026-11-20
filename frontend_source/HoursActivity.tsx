import {useEffect,useState} from 'react';
import {calendarDate,dayLabel} from './DayCalendar';
import DailyTrend from './DailyTrend';
import {today} from './domain';

export type HoursDay = {day:number;minutes:number;categories?:{name:string;minutes:number}[]};
const wholeHours = (minutes:number) => Math.floor(minutes/60);
const minutesLabel = (minutes:number) => String(minutes%60).padStart(2,'0');
export const formatHours = (minutes:number) => wholeHours(minutes)+' ч '+minutesLabel(minutes)+' мин';
export const formatHourClock = (minutes:number) => wholeHours(minutes)+':'+minutesLabel(minutes);
const formatTick = (minutes:number) => minutes===0?'0':minutes<60?Math.round(minutes)+' м':
 new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(minutes/60)+' ч';

export default function HoursActivity({month,days,selected,onSelect}:{
 month:string;
 days:HoursDay[];
 selected:number|null;
 onSelect:(day:number|null)=>void;
}) {
 const now=today();
 const monthEnd=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
 const currentEnd=month===now.slice(0,7)?Number(now.slice(-2)):monthEnd;
 const [range,setRange]=useState<'month'|'week'>(()=>window.matchMedia?.('(max-width: 650px)')?.matches?'week':'month');
 const [weekEnd,setWeekEnd]=useState(currentEnd);
 const anchor=Math.min(currentEnd,Math.max(7,selected??currentEnd));
 const adjustedEnd=selected!==null&&(selected<weekEnd-6||selected>weekEnd)?anchor:Math.min(weekEnd,currentEnd);
 const end=range==='week'?adjustedEnd:currentEnd;
 const start=range==='week'?Math.max(1,end-6):1;
 const minutesByDay=new Map(days.map(item=>[item.day,item.minutes]));
 const points=Array.from({length:end-start+1},(_,index)=>({
  date:calendarDate(month,start+index),amount:minutesByDay.get(start+index)||0,
 }));

 useEffect(()=>{
  if(range==='week'&&adjustedEnd!==weekEnd)setWeekEnd(adjustedEnd);
 },[range,adjustedEnd,weekEnd]);

 return <section className="activity-card" aria-labelledby="activity-title">
  <header className="activity-head">
   <div><h2 id="activity-title">Часы по дням</h2><p className="muted">{dayLabel(calendarDate(month,start))} – {dayLabel(calendarDate(month,end))}</p></div>
   <div className="activity-range" role="group" aria-label="Период графика">
    <button type="button" aria-pressed={range==='month'} onClick={()=>setRange('month')}>Месяц</button>
    <button type="button" aria-pressed={range==='week'} onClick={()=>{setWeekEnd(currentEnd);setRange('week')}}>7 дней</button>
   </div>
  </header>
  <DailyTrend days={points} label="Часы по дням" ceiling={Math.max(0,...days.map(day=>day.minutes))}
   selected={selected===null?null:calendarDate(month,selected)} onSelect={value=>onSelect(value===null?null:Number(value.slice(-2)))}
   description="Выбери день, чтобы увидеть задачи" formatAmount={formatHours} formatTick={formatTick}/>
 </section>;
}
