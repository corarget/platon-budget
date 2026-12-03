import {Fragment, type ReactNode} from 'react';

const weekdays=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];

export function calendarDate(month:string,day:number) {
 return month+'-'+String(day).padStart(2,'0');
}

export function dayLabel(date:string) {
 return new Date(date+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
}

export default function DayCalendar({id,month,selected,onSelect,dayValue,detail,maxDay,paydays=[]}:{
 id:string;
 month:string;
 selected:number|null;
 onSelect:(day:number|null)=>void;
 dayValue:(day:number)=>{compact:string,full:string}|null;
 detail:ReactNode;
 maxDay?:number;
 paydays?:string[];
}) {
 const year=Number(month.slice(0,4)), index=Number(month.slice(5))-1;
 const offset=(new Date(Date.UTC(year,index,1)).getUTCDay()+6)%7;
 const count=new Date(Date.UTC(year,index+1,0)).getUTCDate();
 const weeks=Math.ceil((offset+count)/7);
 return <><div className="month-calendar">
  {weekdays.map(label=><span key={label} className="calendar-weekday" aria-hidden="true">{label}</span>)}
  {Array.from({length:weeks},(_,week)=><Fragment key={week}>
   {Array.from({length:7},(_,col)=>{
    const day=week*7+col-offset+1;
    if(day<1||day>count)return <span className="calendar-blank" key={col} aria-hidden="true"/>;
    const payday=paydays.includes(calendarDate(month,day));
    const value=dayValue(day), isSelected=selected===day;
    return <button key={col} type="button"
     className={'calendar-day'+(value?' has-value':'')+(isSelected?' selected':'')+(payday?' payday':'')}
     disabled={maxDay!==undefined&&day>maxDay}
     aria-expanded={detail!=null?isSelected:undefined} aria-pressed={detail==null?isSelected:undefined} aria-controls={detail==null||isSelected?id:undefined}
     aria-label={dayLabel(calendarDate(month,day))+(payday?', зарплата':'')+', '+(value?.full||'нет записей')}
     onClick={()=>onSelect(isSelected?null:day)}>
     <span>{day}</span><b>{value?.compact||'—'}</b>
    </button>;
   })}
   {detail!=null&&selected!==null&&Math.floor((selected+offset-1)/7)===week&&
    <section id={id} className="calendar-detail" aria-label={dayLabel(calendarDate(month,selected))} aria-live="polite">{detail}</section>}
  </Fragment>)}
 </div>{paydays.some(date=>date.slice(0,7)===month)&&<small className="payday-key">День выплаты зарплаты</small>}</>;
}
