import {useLayoutEffect, useRef, useState, type KeyboardEvent} from 'react';
import {CalendarDays, ChevronLeft, ChevronRight, X} from 'lucide-react';
import {monthLabel, shiftDate, today} from './domain';

type DatePickerProps = {
 date: string;
 onChange: (date: string) => void;
 label?: string;
 min?: string;
 max?: string;
};

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const dateText = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', timeZone:'UTC'});
const fullDateText = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
const asDate = (value: string) => new Date(value + 'T12:00:00Z');
const mondayIndex = (date: string) => (asDate(date).getUTCDay() + 6) % 7;

function monthAt(date: string, offset: number, keepDay = false) {
 const target = asDate(date);
 const day = target.getUTCDate();
 target.setUTCDate(1);
 target.setUTCMonth(target.getUTCMonth() + offset);
 if (keepDay) {
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
 }
 return target.toISOString().slice(0, 10);
}

export default function QuickDate({date, onChange, label = 'Дата', min, max}: DatePickerProps) {
 const base = today();
 const [open, setOpen] = useState(false);
 const [cursor, setCursor] = useState(date || base);
 const trigger = useRef<HTMLButtonElement>(null);
 const dialog = useRef<HTMLDialogElement>(null);
 const focusDay = useRef(false);
 const month = cursor.slice(0, 7);
 const first = month + '-01';
 const start = shiftDate(first, -mondayIndex(first));
 const allowed = (value: string) => (!min || value >= min) && (!max || value <= max);
 const clamp = (value: string) => min && value < min ? min : max && value > max ? max : value;
 const quick = ['Сегодня', 'Вчера', 'Позавчера'].map((name, index) => ({name, value:shiftDate(base, -index)}))
  .filter(({value}) => allowed(value));
 const choose = (value: string) => {
  if (!allowed(value)) return;
  onChange(value);
  setOpen(false);
 };

 useLayoutEffect(() => {
  const box = dialog.current;
  if (!box || !open) {
   if (box?.open) box.close();
   return;
  }
  box.showModal();
  const opener = trigger.current;
  const position = () => {
   if (!trigger.current) return;
   const anchor = trigger.current.getBoundingClientRect();
   const left = Math.min(anchor.left, window.innerWidth - box.offsetWidth - 12);
   const below = anchor.bottom + 8;
   const above = anchor.top - box.offsetHeight - 8;
   const top = below + box.offsetHeight > window.innerHeight - 12 && above >= 12 ? above : below;
   box.style.setProperty('--date-x', Math.max(12,left) + 'px');
   box.style.setProperty('--date-y', Math.max(12,Math.min(top,window.innerHeight-box.offsetHeight-12)) + 'px');
  };
  position();
  window.addEventListener('resize', position);
  box.querySelector<HTMLButtonElement>('button[data-cursor]')?.focus({preventScroll:true});
  return () => {
   window.removeEventListener('resize', position);
   if (box.open) box.close();
   queueMicrotask(() => {if (opener?.isConnected && !box.open) opener.focus({preventScroll:true});});
  };
 }, [open]);

 useLayoutEffect(() => {
  if (!open || !focusDay.current) return;
  focusDay.current = false;
  dialog.current?.querySelector<HTMLButtonElement>('button[data-cursor]')?.focus({preventScroll:true});
 }, [cursor, open]);

 function selectMonth(offset: number) {
  setCursor(clamp(monthAt(cursor, offset, true)));
 }

 function move(event: KeyboardEvent<HTMLButtonElement>, value: string) {
  const delta = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
  let next = value;
  if (delta !== undefined) next = shiftDate(value, delta);
  else if (event.key === 'Home') next = shiftDate(value, -mondayIndex(value));
  else if (event.key === 'End') next = shiftDate(value, 6 - mondayIndex(value));
  else if (event.key === 'PageUp' || event.key === 'PageDown') {
   next = monthAt(value, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1), true);
  } else return;
  event.preventDefault();
  const target = clamp(next);
  if (target === cursor) return;
  focusDay.current = true;
  setCursor(target);
 }

 const namedDate = quick.find(({value}) => value === date)?.name;
 const chosenDate = date ? (date.slice(0, 4) === base.slice(0, 4) ? dateText : fullDateText).format(asDate(date)) : 'Выбрать дату';
 return <div className="date-field">
  <span className="field-title">{label}</span><div className="figma-quick-dates">{quick.slice(0,2).map(item=><button type="button" key={item.value} className={date===item.value?"selected":""} aria-pressed={date===item.value} onClick={()=>choose(item.value)}>{item.name}</button>)}</div>
  <button type="button" className="date-trigger" ref={trigger} aria-haspopup="dialog" aria-expanded={open}
   aria-label={label + ', ' + (namedDate ? namedDate + ', ' : '') + chosenDate}
   onClick={() => {setCursor(clamp(date || base));setOpen(true)}}>
   <CalendarDays size={19} aria-hidden="true"/>
   <span>{namedDate || chosenDate}</span>
   {namedDate && <small>{chosenDate}</small>}
  </button>
  <dialog ref={dialog} className="date-popover" aria-label="Выбор даты" onCancel={event => {event.preventDefault();setOpen(false)}}
   onClick={event => {if (event.target === event.currentTarget) setOpen(false)}}>
   <div className="date-card">
    <div className="date-popover-heading"><strong>Выбрать дату</strong><button type="button" aria-label="Закрыть календарь" onClick={() => setOpen(false)}><X size={18}/></button></div>
    <div className="date-month-row">
     <button type="button" aria-label="Предыдущий месяц" disabled={!!min && monthAt(cursor, -1).slice(0,7) < min.slice(0,7)} onClick={() => selectMonth(-1)}><ChevronLeft size={18}/></button>
     <strong aria-live="polite">{monthLabel(month)}</strong>
     <button type="button" aria-label="Следующий месяц" disabled={!!max && monthAt(cursor, 1).slice(0,7) > max.slice(0,7)} onClick={() => selectMonth(1)}><ChevronRight size={18}/></button>
    </div>
    <div className="date-grid">
     {weekdays.map(day => <span className="date-weekday" key={day}>{day}</span>)}
     {Array.from({length:42}, (_,index) => {
      const value = shiftDate(start, index);
      return <button type="button" className="date-day" aria-label={fullDateText.format(asDate(value))}
       aria-pressed={value === date} aria-current={value === base ? 'date' : undefined} disabled={!allowed(value)}
       data-other={value.slice(0,7) !== month || undefined} data-cursor={value === cursor || undefined}
       tabIndex={value === cursor ? 0 : -1} key={value} onKeyDown={event => move(event, value)}
       onClick={() => choose(value)}>{Number(value.slice(-2))}</button>;
     })}
    </div>
    {quick.length > 0 && <div className="date-shortcuts">{quick.map(({name, value}) =>
     <button type="button" key={value} onClick={() => choose(value)}>{name}</button>)}</div>}
   </div>
  </dialog>
 </div>;
}
