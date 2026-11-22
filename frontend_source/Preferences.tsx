import InlineCustomizer,{CustomizeScreenButton,WidgetToolbar} from './InlineCustomizer';
import {useRef,useState,type ReactNode} from 'react';
import {ChevronLeft,ChevronRight,Database,Palette,SlidersHorizontal,Smartphone,Wallet,X} from 'lucide-react';
import {today,type Data} from './domain';
import {requestJSON} from './hour-outbox';
import QuickDate from './QuickDate';
import SalarySettings from './SalarySettings';
import BudgetLimits from './BudgetLimits';
import ApplePaySettings from './ApplePaySettings';
import AppearanceSettings from './AppearanceSettings';
import FinanceSettings from './FinanceSettings';
import DashboardSettings from './DashboardSettings';
import {LayoutItems} from './LayoutItems';
import {InlineLayoutProvider} from './inline-layout';
import TrackerDialog from './TrackerDialog';
import type {StatSource} from './stat-cards';

type SettingsTab='budget'|'payments'|'data'|'appearance'|'personalization';
const sections=[
 {id:'budget',label:'Бюджет',description:'Зарплата, лимиты и резерв',Icon:Wallet},
 {id:'payments',label:'Apple Pay',description:'Импорт покупок с телефона',Icon:Smartphone},
 {id:'data',label:'Данные',description:'Подключения и резервные копии',Icon:Database},
 {id:'appearance',label:'Внешний вид',description:'Тема, цвет, карточки и текст',Icon:Palette},
 {id:'personalization',label:'Поведение',description:'Стартовая страница, вкладки и уведомления',Icon:SlidersHorizontal},
] as const;

export default function Preferences({data,save,busy,loading,refreshBudget,initialTab,onClose,notice,statSource}:{
 data:Data|null;
 save:(next:Data)=>Promise<boolean>;
 busy:boolean;
 loading:boolean;
 refreshBudget:()=>void;
 initialTab:string;
 onClose:()=>void;
 notice:ReactNode;
 statSource:StatSource;
}) {
 const [tab,setTab]=useState(initialTab);
 const [editing,setEditing]=useState(false);
 const content=useRef<HTMLDivElement>(null);
 const heading=useRef<HTMLHeadingElement>(null);
 const [chosenDate,setOpeningDate]=useState<string>();
 const openingDate=chosenDate??data?.cash?.openingDate??today();
 const [connection,setConnection]=useState('');
 const [connecting,setConnecting]=useState(false);
 const selected=sections.find(section=>section.id===tab);
 const activeTab:SettingsTab|undefined=selected?.id;

 function selectTab(next:string){
  setTab(next);
  setEditing(false);
  content.current?.scrollTo(0,0);
  heading.current?.focus({preventScroll:true});
 }

 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='platon-'+today()+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 return <InlineLayoutProvider editing={editing}>
 <InlineCustomizer page="settings" editing={editing} onEditingChange={setEditing} onAppearance={()=>selectTab('appearance')} statSource={statSource}>
 <TrackerDialog id="tracker-settings" className="tracker-settings-dialog" labelledBy="tracker-settings-title" onClose={onClose}>
  <header className="tracker-dialog-heading">
   {selected&&<button type="button" className="tracker-icon-button" onClick={()=>selectTab('')} aria-label="Назад к настройкам">
    <ChevronLeft size={22} aria-hidden="true"/>
   </button>}
   <h2 id="tracker-settings-title" ref={heading} tabIndex={-1}>{selected?.label??'Настройки'}</h2>
   <button type="button" className="tracker-icon-button" aria-label="Закрыть настройки" onClick={onClose}><X size={20} aria-hidden="true"/></button>
  </header>
  <div className="tracker-settings-content" ref={content} data-layout-editing={editing||undefined}>
  <div className={'settings-stack'+(activeTab==='budget'?' settings-stack-wide':'')}>
  {notice}
  <WidgetToolbar/>
  {!selected&&<nav className="settings-directory" aria-label="Разделы настроек">
   <LayoutItems group="settings" items={Object.fromEntries(sections.map(({id,label,description,Icon})=>[id,<button type="button" onClick={()=>selectTab(id)}
    className="settings-directory-row">
    <span className="settings-directory-icon"><Icon size={19} aria-hidden="true"/></span>
    <span className="settings-directory-label"><strong>{label}</strong><small>{description}</small></span>
    <ChevronRight className="settings-directory-chevron" size={19} aria-hidden="true"/>
   </button>]))}/>
  </nav>}
  <div className="settings-stack-content">
    {activeTab==='budget'&&(data?<div className="settings-grid">
     <LayoutItems group="budgetSettings" items={{
      salary:<SalarySettings data={data} save={save} busy={busy}/>,
      finance:<FinanceSettings data={data} save={save} busy={busy}/>,
      limits:<BudgetLimits data={data} save={save} busy={busy}/>,
     }}/>
    </div>:<section className="panel"><p className="empty" role="status">{loading?'Загружаю бюджет…':'Данные бюджета пока недоступны.'}</p></section>)}
    {activeTab==='payments'&&<div className="settings-single"><ApplePaySettings refreshBudget={refreshBudget}/></div>}
    {activeTab==='appearance'&&<AppearanceSettings/>}
    {activeTab==='personalization'&&<div className="settings-single"><DashboardSettings/></div>}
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
         setConnection('Источник подключён. Обнови раздел «Часы».');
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
  {(!selected||activeTab==='budget')&&<div className="tracker-settings-customize"><CustomizeScreenButton label="Изменить расположение"/></div>}
  </div>
  </div>
 </TrackerDialog>
 </InlineCustomizer>
 </InlineLayoutProvider>;
}
