import {shiftDate,today} from './domain';

export default function QuickDate({date,onChange}:{date:string,onChange:(date:string)=>void}) {
 const base=today();
 const options=['Сегодня','Вчера','Позавчера'].map((label,index)=>({label,date:shiftDate(base,-index)}));
 return <label className="quick-date">Дата
  <select value={date} onChange={event=>onChange(event.target.value)}>
   {!options.some(option=>option.date===date)&&<option value={date}>{new Date(date+'T12:00').toLocaleDateString('ru-RU')}</option>}
   {options.map(option=><option key={option.date} value={option.date}>{option.label}</option>)}
  </select>
 </label>;
}
