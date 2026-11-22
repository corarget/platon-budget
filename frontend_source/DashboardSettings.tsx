import {useEffect,useState} from 'react';
import {layoutGroups,readChoice} from './personalization';
import {getDisplayPreferences,setPreference,readPreference,type DisplayPreferences} from './domain';

type Behavior={compact?:boolean;notifications?:boolean};
type StartPage='overview'|'analytics'|'planning'|'hours'|'money'|'shopping';
const startPages=layoutGroups.navigation;
const defaultViews=[
 {key:'moneyStartView',label:'Вкладка в расходах',options:[['entry','Запись'],['history','Расходы и статистика']]},
 {key:'hoursStartView',label:'Вкладка в рабочем времени',options:[['today','Запись'],['report','Статистика'],['journal','Все записи']]},
 {key:'analyticsPeriod',label:'Период аналитики',options:[['month','Этот месяц'],['week','7 дней'],['previous','Прошлый месяц']]},
 {key:'hoursReportDisplay',label:'Вид статистики часов',options:[['calendar','Календарь'],['trend','График']]},
 {key:'expenseReportRange',label:'График расходов',options:[['auto','По размеру экрана'],['period','Весь период'],['week','Неделя']]},
] as const;
function loadStartPage():StartPage{
 const saved=readPreference<string>('startPage','overview');
 return startPages.some(([id])=>id===saved)?saved as StartPage:'overview';
}
export default function DashboardSettings(){
 const [layout,setLayout]=useState(()=>readPreference<Behavior>('dashboardLayout',{})??{});
 const [display,setDisplay]=useState(getDisplayPreferences);
 const [rateDraft,setRateDraft]=useState(()=>String(display.rate).replace('.',','));
 useEffect(()=>{setRateDraft(String(display.rate).replace('.',','))},[display.rate]);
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
   try{
    if(!('Notification' in window)){setMessage('Браузер не поддерживает уведомления.');return}
    const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
    if(permission!=='granted'){setMessage('Разрешение на уведомления не выдано. Проверь настройки сайта в браузере.');return}
   }catch{setMessage('Не удалось запросить разрешение. Проверь настройки сайта в браузере.');return}
  }
  saveBehavior({...layout,notifications:enabled});setMessage(enabled?'Уведомления о лимитах включены.':'Уведомления выключены.');
 }
 function commitRate(){
  const rate=Number(rateDraft.trim().replace(',','.'));
  if(!rateDraft.trim()||!Number.isFinite(rate)||rate<0.000001||rate>1000000){
   setRateDraft(String(display.rate).replace('.',','));
   setMessage('Курс должен быть больше 0 и не превышать 1 000 000.');
   return;
  }
  saveDisplay({...display,rate});
  setRateDraft(String(rate).replace('.',','));
  setMessage('Курс сохранён.');
 }
 function changeStartPage(value:StartPage){setStartPage(value);setPreference('startPage',value)}
 return <div className="extended-workspace">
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
   <p className="hint">Уведомления браузера появляются, только пока сайт открыт.</p>
  </section>
  <section className="extended-card"><h2>Валюта и формат чисел</h2><p className="hint">Все суммы хранятся в BYN. Для другой валюты укажи курс: сколько единиц выбранной валюты соответствует 1 BYN.</p>
   <div className="extended-form">
    <label>Валюта отображения<select value={display.currency} onChange={event=>saveDisplay({...display,currency:event.target.value as DisplayPreferences['currency']})}><option value="BYN">BYN · белорусский рубль</option><option value="EUR">EUR · евро</option><option value="USD">USD · доллар США</option><option value="RUB">RUB · российский рубль</option></select></label>
    {display.currency!=='BYN'&&<label>Курс · единиц валюты за 1 BYN<input type="text" inputMode="decimal" value={rateDraft} aria-label="Курс валюты" onChange={event=>setRateDraft(event.target.value)} onBlur={commitRate}/></label>}
    <label>Разделитель дробной части<select value={display.separator} onChange={event=>saveDisplay({...display,separator:event.target.value as DisplayPreferences['separator']})}><option value="comma">Запятая · 1 234,56</option><option value="dot">Точка · 1,234.56</option></select></label>
    <label>Знаков после запятой<select value={display.decimals} onChange={event=>saveDisplay({...display,decimals:Number(event.target.value) as 0|2})}><option value={2}>2 знака</option><option value={0}>Без копеек</option></select></label>
   </div>
  </section>
  {message&&<p className="hint" role="status">{message}</p>}
 </div>;
}
