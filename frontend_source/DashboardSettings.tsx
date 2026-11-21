import {useState,type DragEvent} from 'react';
import {ArrowDown,ArrowUp,GripVertical} from 'lucide-react';
import {getDisplayPreferences,setPreference,readPreference,type DisplayPreferences} from './domain';

const widgets=[
 {id:'safe',label:'Безопасно доступно сегодня',group:'Верхний блок'},
 {id:'week',label:'Расходы за 7 дней',group:'Верхний блок'},
 {id:'recent',label:'Последние расходы',group:'Нижний блок'},
 {id:'work',label:'Работа и доход',group:'Нижний блок'},
 {id:'simulator',label:'Симулятор покупки',group:'Нижний блок'},
 {id:'shopping',label:'Список покупок',group:'Нижний блок'},
];
const defaults={order:widgets.map(item=>item.id),hidden:[] as string[],compact:false,notifications:false};
type Layout=typeof defaults;
type StartPage='overview'|'analytics'|'planning'|'hours'|'money';
const startPages:{id:StartPage,label:string}[]=[
 {id:'overview',label:'Обзор'},{id:'analytics',label:'Аналитика'},{id:'planning',label:'Планирование'},
 {id:'hours',label:'Время'},{id:'money',label:'Деньги'},
];
function loadLayout():Layout{
 const saved=readPreference<Partial<Layout>>('dashboardLayout',{});
 const order=Array.isArray(saved.order)?saved.order.filter(id=>widgets.some(item=>item.id===id)):[];
 for(const item of widgets)if(!order.includes(item.id))order.push(item.id);
 return {order,hidden:Array.isArray(saved.hidden)?saved.hidden.filter(id=>widgets.some(item=>item.id===id)):[],compact:!!saved.compact,notifications:!!saved.notifications};
}
function loadStartPage():StartPage{
 const saved=readPreference<string>('startPage','overview');
 return startPages.some(item=>item.id===saved)?saved as StartPage:'overview';
}
export default function DashboardSettings(){
 const [layout,setLayout]=useState(loadLayout),[display,setDisplay]=useState(getDisplayPreferences),
  [startPage,setStartPage]=useState(loadStartPage),[message,setMessage]=useState(''),[dragging,setDragging]=useState('');
 function saveLayout(next:Layout){setLayout(next);setPreference('dashboardLayout',next)}
 function move(id:string,direction:number){
  const index=layout.order.indexOf(id),target=index+direction;
  if(target<0||target>=layout.order.length||widgets.find(item=>item.id===layout.order[index])?.group!==widgets.find(item=>item.id===layout.order[target])?.group)return;
  const order=[...layout.order];[order[index],order[target]]=[order[target],order[index]];saveLayout({...layout,order});
 }
 function drop(event:DragEvent<HTMLDivElement>,target:string){
  event.preventDefault();const source=event.dataTransfer.getData('text/plain');
  if(!source||source===target||widgets.find(item=>item.id===source)?.group!==widgets.find(item=>item.id===target)?.group)return;
  const order=[...layout.order],from=order.indexOf(source),to=order.indexOf(target);
  order.splice(from,1);order.splice(to,0,source);saveLayout({...layout,order});setDragging('');
 }
 function saveDisplay(next:DisplayPreferences){setDisplay(next);setPreference('displayPreferences',next)}
 async function toggleNotifications(enabled:boolean){
  if(enabled){
   if(!('Notification' in window)){setMessage('Браузер не поддерживает уведомления.');return}
   if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){setMessage('Разрешение на уведомления не выдано.');return}
  }
  saveLayout({...layout,notifications:enabled});setMessage(enabled?'Уведомления о лимитах включены.':'Уведомления выключены.');
 }
 function changeStartPage(value:StartPage){setStartPage(value);setPreference('startPage',value)}
 return <div className="extended-workspace">
  <section className="extended-card"><h2>Поведение приложения</h2>
   <p className="hint">Выбери, с какого раздела удобнее начинать работу. Изменение применяется при следующем открытии сайта.</p>
   <div className="extended-form"><label>Страница при открытии
    <select value={startPage} onChange={event=>changeStartPage(event.target.value as StartPage)}>
     {startPages.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
   </label></div>
  </section>
  <section className="extended-card"><h2>Карточки главной страницы</h2><p className="hint">Перетаскивай карточки или меняй порядок стрелками. Скрытые карточки не удаляются — их можно вернуть.</p>
   {['Верхний блок','Нижний блок'].map(group=><div className="dashboard-setting-group" key={group}><h3>{group}</h3><div className="dashboard-widget-list">{layout.order.filter(id=>widgets.find(item=>item.id===id)?.group===group).map(id=>{const item=widgets.find(row=>row.id===id)!;return <div key={id} className={'dashboard-widget'+(dragging===id?' dragging':'')} draggable onDragStart={event=>{event.dataTransfer.setData('text/plain',id);setDragging(id)}} onDragOver={event=>event.preventDefault()} onDrop={event=>drop(event,id)} onDragEnd={()=>setDragging('')}><label><input type="checkbox" checked={!layout.hidden.includes(id)} onChange={event=>saveLayout({...layout,hidden:event.target.checked?layout.hidden.filter(value=>value!==id):[...layout.hidden,id]})}/>{item.label}</label><small><GripVertical size={13}/> Перетащить</small><span><button type="button" aria-label="Переместить выше" onClick={()=>move(id,-1)}><ArrowUp size={14}/></button> <button type="button" aria-label="Переместить ниже" onClick={()=>move(id,1)}><ArrowDown size={14}/></button></span></div>})}</div></div>)}
   <label className="extended-row"><span>Компактный режим</span><input type="checkbox" checked={layout.compact} onChange={event=>saveLayout({...layout,compact:event.target.checked})}/></label>
   <label className="extended-row"><span>Уведомлять при достижении 90% лимита и при перерасходе</span><input type="checkbox" checked={layout.notifications} onChange={event=>toggleNotifications(event.target.checked)}/></label>
   <button type="button" className="quiet" onClick={()=>saveLayout(defaults)}>Сбросить расположение</button>
  </section>
  <section className="extended-card"><h2>Валюта и формат чисел</h2><p className="hint">Все суммы хранятся в BYN. Для другой валюты укажи курс: сколько единиц выбранной валюты соответствует 1 BYN.</p>
   <div className="extended-form">
    <label>Валюта отображения<select value={display.currency} onChange={event=>saveDisplay({...display,currency:event.target.value as DisplayPreferences['currency']})}><option value="BYN">BYN · белорусский рубль</option><option value="EUR">EUR · евро</option><option value="USD">USD · доллар США</option><option value="RUB">RUB · российский рубль</option></select></label>
    {display.currency!=='BYN'&&<label>Курс · единиц валюты за 1 BYN<input type="number" min=".000001" max="1000000" step=".000001" value={display.rate} onChange={event=>saveDisplay({...display,rate:Number(event.target.value)||1})}/></label>}
    <label>Разделитель дробной части<select value={display.separator} onChange={event=>saveDisplay({...display,separator:event.target.value as DisplayPreferences['separator']})}><option value="comma">Запятая · 1 234,56</option><option value="dot">Точка · 1,234.56</option></select></label>
    <label>Знаков после запятой<select value={display.decimals} onChange={event=>saveDisplay({...display,decimals:Number(event.target.value) as 0|2})}><option value={2}>2 знака</option><option value={0}>Без копеек</option></select></label>
   </div>
   <p className="hint">Пример: {new Intl.NumberFormat(display.separator==='dot'?'en-US':'ru-RU',{minimumFractionDigits:display.decimals,maximumFractionDigits:display.decimals}).format(1234.56*(display.currency==='BYN'?1:display.rate))} {display.currency}</p>
  </section>
  {message&&<p className="hint" role="status">{message}</p>}
 </div>;
}
