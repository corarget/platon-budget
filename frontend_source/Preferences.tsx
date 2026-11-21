import {useEffect,useState} from 'react';
import {Database,Palette,SlidersHorizontal,Smartphone,Wallet} from 'lucide-react';
import {today,type Data,readPreference,setPreference} from './domain';
import {requestJSON} from './hour-outbox';
import QuickDate from './QuickDate';
import SalarySettings from './SalarySettings';
import BudgetLimits from './BudgetLimits';
import ApplePaySettings from './ApplePaySettings';
import AppearanceSettings from './AppearanceSettings';
import FinanceSettings from './FinanceSettings';
import DashboardSettings from './DashboardSettings';
import {LayoutItems} from './LayoutItems';
import {layoutScreens,visibleItems,type LayoutScreen} from './personalization';

type SettingsTab='budget'|'payments'|'data'|'appearance'|'personalization';
const sections=[
 {id:'budget',label:'Бюджет',description:'Зарплата, лимиты и резерв',Icon:Wallet},
 {id:'payments',label:'Apple Pay',description:'Импорт покупок с телефона',Icon:Smartphone},
 {id:'data',label:'Данные',description:'Подключения и резервные копии',Icon:Database},
 {id:'appearance',label:'Оформление',description:'Тема, цвета и интерфейс',Icon:Palette},
 {id:'personalization',label:'Персонализация',description:'Меню, экраны, показатели и формат',Icon:SlidersHorizontal},
] as const;

function requestedScreen():LayoutScreen|undefined {
 const [,tab,id]=location.hash.split('/');
 if(tab==='personalization')return layoutScreens.find(screen=>screen.id===id)?.id??'overview';
}

export default function Preferences({data,save,busy,refreshBudget}:{
 data:Data|null;
 save:(next:Data)=>Promise<boolean>;
 busy:boolean;
 refreshBudget:()=>void;
}) {
 const [screen,setScreen]=useState(requestedScreen);
 const [tab,setTab]=useState<SettingsTab>(()=>{
  const saved=readPreference<string>('settingsTab','budget');
  const available=visibleItems('settings');
  return screen?'personalization':(available.includes(saved)?saved:available[0]) as SettingsTab;
 });
 const [openingDate,setOpeningDate]=useState(data?.cash?.openingDate||today());
 const [connection,setConnection]=useState('');
 const [connecting,setConnecting]=useState(false);

 useEffect(()=>{
  const match=()=>{
   const next=requestedScreen();
   setScreen(next);
   if(next)setTab('personalization');
  };
  window.addEventListener('hashchange',match);
  return ()=>window.removeEventListener('hashchange',match);
 },[]);
 const tabs=visibleItems('settings');
 const activeTab=tabs.includes(tab)?tab:tabs[0];

 function selectTab(next:SettingsTab){
  if(requestedScreen())history.replaceState(null,'','#settings');
  setScreen(undefined);
  setTab(next);
  setPreference('settingsTab',next);
  window.scrollTo(0,0);
 }

 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='platon-'+today()+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 return <>
  <header className="settings-page-heading">
   <div><h1>Настройки</h1><p>Управляй бюджетом, внешним видом и поведением приложения.</p></div>
  </header>
  <div className="settings-layout">
   <nav className="settings-nav" aria-label="Разделы настроек">
    {tabs.map(id=>sections.find(item=>item.id===id)!).map(({id,label,description,Icon})=><button type="button" key={id}
     aria-current={activeTab===id?'page':undefined} onClick={()=>selectTab(id)}>
     <Icon size={19} aria-hidden="true"/><span><strong>{label}</strong><small>{description}</small></span>
    </button>)}
   </nav>
   <div className="settings-content">
    {activeTab==='budget'&&(data?<div className="settings-grid">
     <LayoutItems group="budgetSettings" items={{
      salary:<SalarySettings data={data} save={save} busy={busy}/>,
      finance:<FinanceSettings data={data} save={save} busy={busy}/>,
      limits:<BudgetLimits data={data} save={save} busy={busy}/>,
     }}/>
    </div>:<section className="panel"><p className="empty">Данные бюджета пока недоступны.</p></section>)}
    {activeTab==='payments'&&<div className="settings-single"><ApplePaySettings refreshBudget={refreshBudget}/></div>}
    {activeTab==='appearance'&&<div className="settings-single"><AppearanceSettings/></div>}
    {activeTab==='personalization'&&<div className="settings-single"><DashboardSettings key={screen??'default'} initialScreen={screen}/></div>}
    {activeTab==='data'&&<div className="settings-single">
     <section className="panel settings-data">
      <h2>Данные</h2>
      {data&&<details className="settings-disclosure">
       <summary>Деньги до первой зарплаты</summary>
       <p className="hint">Укажи, если начинал учёт с денег, которые уже были на повседневные траты.</p>
       <form onSubmit={async event=>{
        event.preventDefault();
        const fields=new FormData(event.currentTarget);
        if(await save({...data,cash:{
         openingDate,openingBalance:Number(fields.get('balance')),incomes:data.cash?.incomes||[],
        }}))setConnection('Сумма до первой зарплаты сохранена.');
       }}>
        <div className="form-grid">
         <QuickDate label="Дата начала учёта" date={openingDate} onChange={setOpeningDate} max={today()}/>
         <label>Сумма, BYN<input name="balance" type="number" min="0" step=".01" defaultValue={data.cash?.openingBalance||0} required/></label>
        </div>
        <button className="secondary" disabled={busy}>Сохранить сумму</button>
       </form>
      </details>}
      <details className="settings-disclosure">
       <summary>Подключение учёта часов</summary>
       <form onSubmit={async event=>{
        event.preventDefault();
        const url=String(new FormData(event.currentTarget).get('url')).trim();
        setConnecting(true);setConnection('');
        try{
         await requestJSON('./hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url})},30000);
         setConnection('Источник подключён. Обнови раздел «Время».');
        }catch(error){setConnection((error as Error).message)}
        finally{setConnecting(false)}
       }}>
        <label>Адрес Google Apps Script<input name="url" type="url" required placeholder="https://script.google.com/macros/s/…/exec"/></label>
        <button className="secondary" disabled={connecting}>Подключить таблицу</button>
       </form>
      </details>
      <div className="settings-actions">
       <a href="/devices" className="secondary">Подключить телефон</a>
       <button type="button" className="secondary" disabled={!data} onClick={download}>Скачать копию бюджета</button>
      </div>
      {connection&&<p className="hint" role="status">{connection}</p>}
     </section>
    </div>}
   </div>
  </div>
 </>;
}
