import {useState,type ReactNode} from 'react';
import {ChevronRight,Clock3,Database,LayoutGrid,Palette,SlidersHorizontal,Wallet} from 'lucide-react';
import AppearanceSettings from './AppearanceSettings';
import ApplePaySettings from './ApplePaySettings';
import BudgetLimits from './BudgetLimits';
import FinanceSettings from './FinanceSettings';
import SalarySettings from './SalarySettings';
import ShareLinkSettings from './ShareLinkSettings';
import type {Data} from './domain';
import type {StatSource} from './stat-cards';
import {settingsHref} from './tracker-route';

const sections=[
 {id:'appearance',label:'Внешний вид',description:'Тема, акцент, текст и плотность',Icon:Palette},
 {id:'screens',label:'Экраны',description:'Порядок и видимость блоков',Icon:LayoutGrid},
 {id:'budget',label:'Бюджет',description:'Зарплата, валюта, резерв и категории',Icon:Wallet},
 {id:'hours',label:'Часы',description:'Типы задач, ставка и подключение',Icon:Clock3},
 {id:'data',label:'Данные',description:'Импорт, экспорт, устройства и доступ',Icon:Database},
 {id:'behavior',label:'Поведение',description:'Стартовый экран, дата и уведомления',Icon:SlidersHorizontal},
] as const;
type Tab=typeof sections[number]['id'];

export default function PhaseFourPreferences({data,save,busy,loading,refreshBudget,initialTab,onClose,notice,statSource}:{
 data:Data|null;save:(next:Data)=>Promise<boolean>;busy:boolean;loading:boolean;refreshBudget:()=>void;initialTab:string;onClose:()=>void;notice:ReactNode;statSource:StatSource;
}){
 const initial=(sections.some(item=>item.id===initialTab)?initialTab:'') as Tab|'';
 const [tab,setTab]=useState<Tab|''>(initial);
 const selected=sections.find(item=>item.id===tab);
 const navigate=(id:Tab)=>{history.replaceState({},'',settingsHref(id));setTab(id);window.scrollTo(0,0)};
 return <section className="settings-page phase-four-settings">
  <header className="settings-page-heading"><div><a href="/" onClick={event=>{event.preventDefault();onClose()}}>← Назад</a><h1>{selected?.label||'Настройки'}</h1><p>{selected?.description||'Всё, что меняет работу и вид трекера.'}</p></div></header>
  {notice}
  {!selected&&<nav className="settings-mobile-directory" aria-label="Разделы настроек">{sections.map(({id,label,description,Icon})=><button key={id} onClick={()=>navigate(id)}><Icon/><span><b>{label}</b><small>{description}</small></span><ChevronRight/></button>)}</nav>}
  <div className="settings-layout">
   <nav className="settings-nav" aria-label="Разделы настроек">{sections.map(({id,label,description,Icon})=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>navigate(id)}><Icon/><span><strong>{label}</strong><small>{description}</small></span></button>)}</nav>
   <main className="settings-content">
    {tab==='appearance'&&<AppearanceSettings statSource={statSource}/>}
    {tab==='screens'&&<AppearanceSettings statSource={statSource}/>}
    {tab==='behavior'&&<AppearanceSettings statSource={statSource}/>}
    {tab==='budget'&&(data?<div className="settings-grid"><SalarySettings data={data} save={save} busy={busy}/><FinanceSettings data={data} save={save} busy={busy}/><BudgetLimits data={data} save={save} busy={busy}/></div>:<section className="panel"><p>{loading?'Загружаю бюджет…':'Данные недоступны.'}</p></section>)}
    {tab==='hours'&&<section className="panel"><h2>Часы</h2><p className="hint">Типы задач и ставка используют существующие данные таблицы. Управление порядком и цветами находится в редакторе экранов.</p><a className="secondary" href="/hours">Открыть настройки часов</a></section>}
    {tab==='data'&&<div className="settings-grid"><section className="panel"><h2>Доступ и устройства</h2><ShareLinkSettings/><a className="secondary" href="/devices">Подключить устройство</a></section><ApplePaySettings refreshBudget={refreshBudget}/><section className="panel"><h2>Резервная копия</h2><button className="secondary" disabled={!data} onClick={()=>{if(!data)return;const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='platon-budget.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}}>Скачать данные</button></section></div>}
    {!tab&&<p className="settings-desktop-placeholder">Выбери раздел слева.</p>}
   </main>
  </div>
 </section>;
}
