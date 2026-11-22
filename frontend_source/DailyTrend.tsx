import {useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {dayLabel} from './DayCalendar';
import {today} from './domain';
import type {LayoutTarget} from './LayoutItems';

type TrendPoint = {date:string;amount:number};

const axisNumber=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
const axisDate=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'});
const width=1000;
const height=100;

function chartScale(maximum:number) {
 const target=Math.max(1,maximum)/4;
 const unit=10**Math.floor(Math.log10(target));
 const step=unit*([1,2,2.5,5,10].find(value=>value*unit>=target)??10);
 const count=Math.max(2,Math.ceil(maximum/step));
 return {top:count*step,ticks:Array.from({length:count+1},(_,index)=>index*step)};
}

export default function DailyTrend({days,label,ceiling,selected,onSelect,formatAmount,formatTick,description,layoutTarget}:{
 days:TrendPoint[];
 label:string;
 ceiling:number;
 selected:string|null;
 onSelect:(date:string|null)=>void;
 formatAmount:(amount:number)=>string;
 formatTick?:(amount:number)=>string;
 description:string;
 layoutTarget?:LayoutTarget;
}) {
 const [preview,setPreview]=useState<string|null>(null);
 const viewport=useRef<HTMLDivElement>(null);
 if(!days.length)return null;

 const {top,ticks}=chartScale(Math.max(ceiling,...days.map(day=>day.amount)));
 const points=days.map((day,index)=>({
  ...day,
  x:(index+.5)*width/days.length,
  y:(1-day.amount/top)*height,
 }));
 const line=points.map(({x,y},index)=>(index?'L':'M')+x+','+y).join(' ');
 const area=line+' L'+points.at(-1)!.x+','+height+' L'+points[0].x+','+height+' Z';
 const current=points.find(point=>point.date===(preview||selected));
 const tabStop=points.find(point=>point.date===selected)?.date||points.at(-1)!.date;
 const xLabelStep=Math.max(1,Math.ceil(points.length/5));
 const todayDate=today();

 function navigate(event:KeyboardEvent<HTMLButtonElement>,index:number) {
  const last=points.length-1;
  const target=event.key==='ArrowRight'?Math.min(last,index+1):
   event.key==='ArrowLeft'?Math.max(0,index-1):event.key==='Home'?0:event.key==='End'?last:null;
  if(target===null)return;
  event.preventDefault();
  onSelect(points[target].date);
  viewport.current?.querySelector<HTMLButtonElement>('[data-chart-index="'+target+'"]')?.focus();
 }

 return <div className="daily-trend" {...layoutTarget}>
  <div className="chart-readout">
   {current?<><span>{dayLabel(current.date)}</span><b>{formatAmount(current.amount)}</b></>:<span>{description}</span>}
  </div>
  <div className="trend-frame">
   <div className="trend-axis" aria-hidden="true">
    {ticks.map(value=><span key={value} style={{bottom:value/top*100+'%'}}>{formatTick?formatTick(value):axisNumber.format(value)}</span>)}
   </div>
   <div className="trend-scroll" ref={viewport}>
    <div className="trend-plot" role="group" aria-label={label} style={{'--days':points.length} as CSSProperties}>
     <div className="trend-marks" aria-hidden="true">
      {ticks.map(value=><i key={value} style={{bottom:value/top*100+'%'}}/>)}
      <svg viewBox={'0 0 '+width+' '+height} preserveAspectRatio="none" focusable="false">
       <path className="trend-area" d={area}/>
       <path className="trend-line" d={line} vectorEffect="non-scaling-stroke"/>
      </svg>
     </div>
     {points.map(({date,amount},index)=>{
      const focused=current?.date===date;
      const last=points.length-1;
      const showLabel=index===0||index===last||(index%xLabelStep===0&&last-index>=xLabelStep);
      return <button type="button" className={'trend-day'+(focused?' is-current':'')} data-chart-index={index} data-today={date===todayDate?'true':undefined}
       key={date} tabIndex={date===tabStop?0:-1} aria-pressed={date===selected}
       aria-label={dayLabel(date)+' · '+formatAmount(amount)} title={dayLabel(date)+' · '+formatAmount(amount)}
       onPointerEnter={event=>{if(event.pointerType!=='touch')setPreview(date)}} onPointerLeave={()=>setPreview(null)}
       onFocus={()=>setPreview(date)} onBlur={()=>setPreview(null)}
       onClick={()=>onSelect(date===selected?null:date)} onKeyDown={event=>navigate(event,index)}>
       <span className="trend-day-spot" aria-hidden="true"><i style={{bottom:amount/top*100+'%'}}/></span>
       <span className="trend-day-label" aria-hidden="true">{showLabel?axisDate.format(new Date(date+'T12:00')):''}</span>
      </button>;
     })}
    </div>
   </div>
  </div>
 </div>;
}
