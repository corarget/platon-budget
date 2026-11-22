import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {BarChart3,Clock3,Ellipsis,LayoutDashboard,Plus,Settings,ShoppingCart,Target,Wallet,X} from 'lucide-react';
import TrackerDialog from './TrackerDialog';
import {readPreference} from './domain';
import {routePath,settingsHref} from './tracker-route';

const sections=[
 {id:'overview',title:'Главная',href:'/',Icon:LayoutDashboard},
 {id:'money',title:'Расходы',href:'/expenses',Icon:Wallet},
 {id:'hours',title:'Часы',href:'/hours',Icon:Clock3},
 {id:'analytics',title:'Аналитика',href:'/analytics',Icon:BarChart3},
 {id:'planning',title:'План',href:'/plan',Icon:Target},
 {id:'shopping',title:'Покупки',href:'/shopping',Icon:ShoppingCart},
] as const;
const mobilePrimary=['overview','money','hours'] as const;

function NavLink({id,page,onNavigate,onClose}:{id:string;page:string;onNavigate:(id:string)=>void;onClose?:()=>void}){
 const item=sections.find(value=>value.id===id);if(!item)return null;
 const {title,href,Icon}=item;
 return <a href={href} aria-current={page===id?'page':undefined} className={page===id?'is-active':''} onClick={event=>{
  if(id==='shopping'){onClose?.();return}
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();history.pushState({},'',href);window.dispatchEvent(new PopStateEvent('popstate'));onNavigate(id);onClose?.();
 }}><Icon size={24} strokeWidth={1.8} aria-hidden="true"/><span>{title}</span></a>;
}

function RunningTimer(){
 const [now,setNow]=useState(Date.now());
 const pending=readPreference<any>('hoursPending',null);
 useEffect(()=>{if(!pending?.date||!pending?.start)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer)},[pending?.date,pending?.start]);
 if(!pending?.start)return null;
 const started=new Date(pending.date+'T'+pending.start+':00+03:00').getTime();
 const seconds=Math.max(0,Math.floor((now-started)/1000)),h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
 const clock=[h,m,s].map(v=>String(v).padStart(2,'0')).join(':');
 return <div className="global-timer" role="status"><span>● {clock} · {pending.category||'Без задачи'}</span><a href="/hours">Стоп</a></div>;
}

export default function TrackerShell({page,onNavigate,children,settingsOpen}:{page:string;onNavigate:(section:string)=>void;children:ReactNode;settingsOpen:boolean}){
 const [moreOpen,setMoreOpen]=useState(false),[addOpen,setAddOpen]=useState(false);
 useEffect(()=>{setMoreOpen(false);setAddOpen(false)},[page]);
 const moreActive=useMemo(()=>['analytics','planning','shopping'].includes(page),[page]);
 const settings=<a className="tracker-icon-button" aria-label="Настройки" title="Настройки" href={settingsHref('appearance')}><Settings size={22}/></a>;
 return <div className="ledger-shell phase-two-shell">
  <aside className="ledger-sidebar">
   <a className="ledger-brand" href="/" aria-label="Platon, главная"><strong>platon<span>.</span></strong></a>
   <nav className="ledger-nav" aria-label="Разделы">{sections.map(item=><div className="ledger-nav-item" key={item.id}><NavLink id={item.id} page={page} onNavigate={onNavigate}/></div>)}</nav>
   <div className="desktop-settings">{settings}</div>
  </aside>
  <main className="ledger-content"><div className="tracker-topbar">{settings}</div>{children}</main>
  <RunningTimer/>
  <button type="button" className="global-add" aria-label="Добавить" onClick={()=>setAddOpen(true)}><Plus size={26}/></button>
  <nav className="mobile-nav" aria-label="Основные разделы">
   {mobilePrimary.map(id=><NavLink key={id} id={id} page={page} onNavigate={onNavigate}/>)}
   <button type="button" className={moreActive?'is-active':''} aria-label="Ещё" onClick={()=>setMoreOpen(true)}><Ellipsis size={24}/><span>Ещё</span></button>
  </nav>
  {moreOpen&&<TrackerDialog id="more-menu" className="tracker-more-dialog" labelledBy="more-title" onClose={()=>setMoreOpen(false)}>
   <header className="tracker-dialog-heading"><h2 id="more-title">Ещё</h2><button className="tracker-icon-button" aria-label="Закрыть" onClick={()=>setMoreOpen(false)}><X/></button></header>
   <div className="tracker-more-links">{(['analytics','planning','shopping'] as const).map(id=><NavLink key={id} id={id} page={page} onNavigate={onNavigate} onClose={()=>setMoreOpen(false)}/>)}
    <a href={settingsHref('appearance')}><Settings size={24}/><span>Настройки</span></a>
    <button type="button" onClick={()=>location.reload()}><span aria-hidden="true">↻</span><span>Обновить данные</span></button>
   </div>
  </TrackerDialog>}
  {addOpen&&<TrackerDialog id="quick-add" className="quick-add-dialog" labelledBy="quick-add-title" onClose={()=>setAddOpen(false)}>
   <header className="tracker-dialog-heading"><h2 id="quick-add-title">Добавить</h2><button className="tracker-icon-button" aria-label="Закрыть" onClick={()=>setAddOpen(false)}><X/></button></header>
   <div className="quick-add-list"><a href="/expenses"><Wallet size={24}/><span><b>Новый расход</b><small>Сумма и категория</small></span></a><a href="/hours"><Clock3 size={24}/><span><b>Записать часы</b><small>Таймер или вручную</small></span></a></div>
  </TrackerDialog>}
 </div>;
}
