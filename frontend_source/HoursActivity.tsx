import {useEffect,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {calendarDate,dayLabel} from './DayCalendar';
import {today} from './domain';

export type HoursDay = {day:number,minutes:number,categories?:{name:string,minutes:number}[]};
const wholeHours = (minutes:number) => Math.floor(minutes/60);
export const formatHours = (minutes:number) => wholeHours(minutes)+' ч '+String(minutes%60).padStart(2,'0')+' мин';
export const formatHourClock = (minutes:number) => wholeHours(minutes)+':'+String(minutes%60).padStart(2,'0');

export function activityScale(peak:number) {
 const step=[15,30,60,120,180,240,360,480,720,1440].find(value=>value*4>=peak)||Math.ceil(peak/240)*60;
 const top=step*Math.max(2,Math.ceil(peak/step));
 return {top,ticks:Array.from({length:top/step+1},(_,index)=>top-index*step)};
}

function axisLabel(minutes:number) {
 const hours=minutes/60;
 return minutes===0?'0':hours>=1?(Number.isInteger(hours)?hours:String(hours).replace('.',','))+' ч':minutes+' м';
}

export default function HoursActivity({month,days,selected,onSelect}:{
 month:string;
 days:HoursDay[];
 selected:number|null;
 onSelect:(day:number|null)=>void;
}) {
 const now=today();
 const last=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).getUTCDate();
 const visibleEnd=month===now.slice(0,7)?Number(now.slice(-2)):last;
 const [range,setRange]=useState<'month'|'week'>(()=>window.matchMedia?.('(max-width: 650px)')?.matches?'week':'month');
 const [weekEnd,setWeekEnd]=useState(visibleEnd);
 const chart=useRef<HTMLDivElement>(null);
 const dates=new Map(days.map(item=>[item.day,item.minutes]));
 const anchor=Math.min(visibleEnd,Math.max(7,selected??visibleEnd));
 const adjustedWeekEnd=selected!==null&&(selected<weekEnd-6||selected>weekEnd)?anchor:Math.min(weekEnd,visibleEnd);
 const [preview,setPreview]=useState<number|null>(null);
 const end=range==='week'?adjustedWeekEnd:visibleEnd;
 const start=range==='week'?Math.max(1,end-6):1;
 const points=Array.from({length:end-start+1},(_,index)=>{
  const day=start+index,date=calendarDate(month,day);
  const weekday=new Date(date+'T12:00:00Z').getUTCDay();
  return {day,date,weekday,minutes:dates.get(day)||0};
 });
 const current=points.find(point=>point.day===(preview??selected));
 const {top,ticks}=activityScale(Math.max(0,...points.map(item=>item.minutes)));
 const working=points.filter(item=>item.minutes>0);
 const average=working.length?Math.round(working.reduce((sum,item)=>sum+item.minutes,0)/working.length):0;

 useEffect(()=>{
  if(range==='week'&&adjustedWeekEnd!==weekEnd)setWeekEnd(adjustedWeekEnd);
 },[range,adjustedWeekEnd,weekEnd]);

 useEffect(()=>{
  const viewport=chart.current,active=viewport?.querySelector<HTMLElement>('.activity-day[tabindex="0"]');
  if(!viewport||!active||viewport.scrollWidth<=viewport.clientWidth)return;
  if(active.offsetLeft<viewport.scrollLeft||active.offsetLeft+active.offsetWidth>viewport.scrollLeft+viewport.clientWidth){
   viewport.scrollLeft=active.offsetLeft-(viewport.clientWidth-active.offsetWidth)/2;
  }
 },[selected,range,month]);

 function navigate(event:KeyboardEvent<HTMLButtonElement>,day:number) {
  const target=event.key==='Home'?start:event.key==='End'?end:event.key==='ArrowRight'?Math.min(day+1,end):event.key==='ArrowLeft'?Math.max(day-1,start):null;
  if(target===null)return;
  event.preventDefault();
  onSelect(target);
  chart.current?.querySelector<HTMLButtonElement>('[data-day="'+target+'"]')?.focus();
 }

 return <section className="activity-card" aria-labelledby="activity-title">
  <header className="activity-head">
   <div><h2 id="activity-title">Часы по дням</h2><p className="muted">{dayLabel(calendarDate(month,start))} – {dayLabel(calendarDate(month,end))}</p></div>
   <div className="activity-range" role="group" aria-label="Период графика">
    <button type="button" aria-pressed={range==='month'} onClick={()=>setRange('month')}>Месяц</button>
    <button type="button" aria-pressed={range==='week'} onClick={()=>{setWeekEnd(visibleEnd);setRange('week')}}>7 дней</button>
   </div>
  </header>
  <div className="chart-readout">
   {current?<><span>{dayLabel(current.date)}</span><b>{formatHours(current.minutes)}</b></>:<span>Выбери день на графике</span>}
  </div>
  <div className="activity-frame">
   <div className="activity-scale" aria-hidden="true">{ticks.map(value=>
    <span key={value} style={{bottom:value/top*100+'%'}}>{axisLabel(value)}</span>
   )}</div>
   <div className="activity-scroll" ref={chart}>
    <div className={'activity-plot'+(range==='week'?' is-week':'')} style={{'--point-count':points.length} as CSSProperties}>
     <div className="activity-gridlines" aria-hidden="true">
      {ticks.map(value=><i key={value} style={{bottom:value/top*100+'%'}}/>)}
      {average>0&&<i className="activity-average" style={{bottom:average/top*100+'%'}}/>}
     </div>
     {points.map(({day,date,weekday,minutes},index)=>{
      const active=selected===day;
      const label=range==='week'||index===0||index===points.length-1||weekday===1;
      return <button className={'activity-day'+(weekday===0||weekday===6?' is-weekend':'')} type="button" key={day}
       data-day={day} aria-pressed={active} tabIndex={active||(selected===null&&day===end)?0:-1} aria-controls="hours-day-detail"
       aria-label={dayLabel(date)+', '+formatHours(minutes)}
       title={dayLabel(date)+' · '+formatHours(minutes)}
       onPointerEnter={event=>{if(event.pointerType!=='touch')setPreview(day)}} onPointerLeave={()=>setPreview(null)}
       onFocus={()=>setPreview(day)} onBlur={()=>setPreview(null)}
       onClick={()=>onSelect(active?null:day)} onKeyDown={event=>navigate(event,day)}>
       <span className="activity-column" aria-hidden="true"><span className="activity-bar" style={{'--bar-size':minutes/top*100+'%'} as CSSProperties} data-empty={minutes===0}/></span>
       <span className="activity-label" aria-hidden="true">{label||active?day:''}</span>
      </button>;
     })}
    </div>
   </div>
  </div>
  {average>0&&<p className="activity-key"><span aria-hidden="true"/>Среднее за дни с записями <b>{formatHours(average)}</b></p>}
 </section>;
}
