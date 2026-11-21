import {useState} from 'react';
import LayoutSettings from './LayoutSettings';
import {layoutGroups,readChoice,type LayoutScreen} from './personalization';
import {getDisplayPreferences,setPreference,readPreference,type DisplayPreferences} from './domain';

type Behavior={compact?:boolean;notifications?:boolean};
type StartPage='overview'|'analytics'|'planning'|'hours'|'money'|'shopping';
const startPages=layoutGroups.navigation.filter(([id])=>id!=='settings');
const defaultViews=[
 {key:'moneyStartView',label:'Вкладка в расходах',options:[['entry','Запись'],['report','Статистика'],['history','Все расходы']]},
 {key:'hoursStartView',label:'Вкладка в рабочем времени',options:[['today','Запись'],['report','Статистика'],['journal','Все записи']]},
 {key:'analyticsPeriod',label:'Период аналитики',options:[['month','Этот месяц'],['week','7 дней'],['previous','Прошлый месяц']]},
 {key:'hoursReportDisplay',label:'Вид статистики часов',options:[['calendar','Календарь'],['trend','График']]},
 {key:'expenseReportRange',label:'График расходов',options:[['auto','По размеру экрана'],['period','Весь период'],['week','Неделя']]},
] as const;
function loadStartPage():StartPage{
 const saved=readPreference<string>('startPage','overview');
 return startPages.some(([id])=>id===saved)?saved as StartPage:'overview';
}
export default function DashboardSettings({initialScreen}:{initialScreen?:LayoutScreen}){
 const [layout,setLayout]=useState(()=>readPreference<Behavior>('dashboardLayout',{})??{});
 const [display,setDisplay]=useState(getDisplayPreferences);
 const [startPage,setStartPage]=useState(loadStartPage);
 const [message,setMessage]=useState('');
 const [views,setViews]=useState(()=>Object.fromEntries(defaultViews.map(({key,options})=>[
  key,readChoice<string>(key,options.map(option=>option[0]),options[0][0]),
 ])));
 function saveBehavior(next:Behavior){
  setLayout(next);
  setPreference('dashboardLayout',{...readPreference('dashboardLayout',{}),...next});
 }
 function saveDisplay(next:DisplayPreferences){setDisplay(next);setPreference('displayPreferences',next)}
 async function toggleNotifications(enabled:boolean){
  if(enabled){
   if(!('Notification' in window)){setMessage('Браузер не поддерживает уведомления.');return}
   if(Notification.permission!=='granted'&&await Notification.requestPermission()!=='granted'){setMessage('Разрешение на уведомления не выдано.');return}
  }
  saveBehavior({...layout,notifications:enabled});setMessage(enabled?'Уведомления о лимитах включены.':'Уведомления выключены.');
 }
 function changeStartPage(value:StartPage){setStartPage(value);setPreference('startPage',value)}
 return <div className="extended-workspace">
  <LayoutSettings initialScreen={initialScreen}/>
  <section className="extended-card"><h2>Поведение приложения</h2>
   <p className="hint">Выбери, с какого раздела удобнее начинать работу. Изменение применяется при следующем открытии сайта.</p>
   <div className="extended-form"><label>Страница при открытии
    <select value={startPage} onChange={event=>changeStartPage(event.target.value as StartPage)}>
     {startPages.map(([id,label])=><option key={id} value={id}>{label}</option>)}
    </select>
   </label>
    {defaultViews.map(({key,label,options})=><label key={key}>{label}
     <select value={views[key]} onChange={event=>{
      const value=event.target.value;
      setViews({...views,[key]:value});
      setPreference(key,value);
     }}>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select>
    </label>)}
   </div>
  </section>
  <section className="extended-card"><h2>Обзор и уведомления</h2>
   <label className="extended-row"><span>Компактные карточки на обзоре</span><input type="checkbox" checked={!!layout.compact} onChange={event=>saveBehavior({...layout,compact:event.target.checked})}/></label>
   <label className="extended-row"><span>Уведомлять при достижении 90% лимита и при перерасходе</span><input type="checkbox" checked={!!layout.notifications} onChange={event=>toggleNotifications(event.target.checked)}/></label>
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
