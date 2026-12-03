import {monthLabel} from './domain';

export default function MonthSwitcher({value,months,onChange}:{value:string,months:string[],onChange:(month:string)=>void}){
 const options=[...new Set(months)].sort().reverse();
 const index=options.indexOf(value);
 return <div className="month-switcher" role="group" aria-label="Выбор месяца">
  <button type="button" aria-label="Предыдущий месяц" disabled={index<0||index>=options.length-1} onClick={()=>onChange(options[index+1])}>‹</button>
  <select aria-label="Месяц статистики" value={value} onChange={e=>onChange(e.target.value)}>
   {options.map(month=><option key={month} value={month}>{monthLabel(month)}</option>)}
  </select>
  <button type="button" aria-label="Следующий месяц" disabled={index<=0} onClick={()=>onChange(options[index-1])}>›</button>
 </div>;
}