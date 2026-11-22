import {useEffect,useState,type ReactNode} from 'react';
import {ChartNoAxesCombined,Clock3,LayoutDashboard,MoreHorizontal,Settings,ShoppingCart,Target,Wallet,X} from 'lucide-react';
import {splitNavigation,subscribeLayouts,visibleItems} from './personalization';
import {InlineLayoutProvider,useInlineLayout} from './inline-layout';
import InlineCustomizer,{WidgetToolbar} from './InlineCustomizer';
import TrackerDialog from './TrackerDialog';
import {useWidgetHold} from './WidgetGesture';
import {settingsHref} from './tracker-route';
import type {StatSource} from './stat-cards';

const sections = [
 {id:'overview', title:'Обзор', href:'#overview', Icon:LayoutDashboard},
 {id:'analytics', title:'Аналитика', href:'#analytics', Icon:ChartNoAxesCombined},
 {id:'planning', title:'План', href:'#planning', Icon:Target},
 {id:'hours', title:'Часы', href:'#hours', Icon:Clock3},
 {id:'money', title:'Деньги', href:'#money', Icon:Wallet},
 {id:'shopping', title:'Покупки', href:'/shopping', Icon:ShoppingCart},
] as const;

function NavigationLink({id,page,siblings,onNavigate,onClose,compact=false}:{id:string;page:string;siblings:string[];onNavigate:(section:string)=>void;onClose?:()=>void;compact?:boolean}){
 const {editing,openPicker}=useInlineLayout();
 const item=sections.find(section=>section.id===id);
 if(!item)return null;
 const {title,href,Icon}=item;
 return <a href={href} className={(page===id?'is-active ':'')+(compact?'mobile-more-link':'')}
  aria-label={title} aria-current={page===id?'page':undefined}
  onClick={event=>{
   if(editing){
    event.preventDefault();
    openPicker('navigation',id,siblings);
    return;
   }
   if(id==='shopping'){onClose?.();return}
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   onNavigate(id);
   onClose?.();
  }}>
  <Icon size={compact?19:20} strokeWidth={1.8} aria-hidden="true"/><span>{title}</span>
 </a>;
}

export default function TrackerShell({page,onNavigate,children,statSource,settingsOpen}:{page:string;onNavigate:(section:string)=>void;children:ReactNode;statSource:StatSource;settingsOpen:boolean}) {
 const [editing,setEditing]=useState(false);
 const [moreOpen,setMoreOpen]=useState(false);
 const hold=useWidgetHold(!editing,()=>setEditing(true));
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 const {primary,secondary}=splitNavigation(visibleItems('navigation'));
 const moreActive=secondary.some(id=>id===page);

 useEffect(()=>{setEditing(false);setMoreOpen(false)},[page]);

 const navLink=(id:string,compact=false,onClose?:()=>void)=><NavigationLink
  id={id} page={page} siblings={compact?secondary:primary} compact={compact} onNavigate={onNavigate} onClose={onClose}
 />;
 const moreButton=secondary.length>0&&<button type="button" className={moreActive?'tracker-more is-active':'tracker-more'}
  aria-label="Ещё" aria-haspopup="dialog" aria-expanded={moreOpen} onClick={()=>setMoreOpen(true)}>
  <MoreHorizontal size={20} aria-hidden="true"/><span>Ещё</span>
 </button>;
 const settingsButton=<button type="button" className="tracker-icon-button" aria-label="Настройки" title="Настройки"
  aria-haspopup="dialog" aria-expanded={settingsOpen} onClick={()=>{location.hash=settingsHref()}}>
  <Settings size={21} strokeWidth={1.8} aria-hidden="true"/>
 </button>;

 return <InlineLayoutProvider editing={editing}>
  <InlineCustomizer page={page} editing={editing} onEditingChange={setEditing} statSource={statSource}>
  <div className="ledger-shell" data-layout-editing={editing||undefined} {...hold}
   onKeyDown={event=>{
    if(editing&&event.key==='Escape'&&!document.querySelector('dialog[open]'))setEditing(false);
   }}>
   <aside className="ledger-sidebar">
    <a className="ledger-brand" href="#overview" onClick={event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey)onNavigate('overview')}} aria-label="Platon, обзор">
     <strong>platon<span>.</span></strong>
    </a>
    <div className="tracker-mobile-settings">{settingsButton}</div>
    <nav className="ledger-nav" aria-label="Разделы трекера">
     {primary.map(id=><div className="ledger-nav-item" key={id}>{navLink(id)}</div>)}
     {moreButton&&<div className="ledger-nav-item">{moreButton}</div>}
    </nav>
   </aside>
   <main className="ledger-content">
    <div className="tracker-topbar">{settingsButton}</div>
    <WidgetToolbar/>
    {children}
   </main>
   <nav className="mobile-nav" aria-label="Основные разделы">
    {primary.map(id=><NavigationLink key={id} id={id} page={page} siblings={primary} onNavigate={onNavigate}/>)}
    {moreButton}
   </nav>
   {moreOpen&&<TrackerDialog id="tracker-more" className="tracker-more-dialog" labelledBy="tracker-more-title" onClose={()=>setMoreOpen(false)}>
    <header className="tracker-dialog-heading">
     <h2 id="tracker-more-title">Ещё разделы</h2>
     <button type="button" className="tracker-icon-button" aria-label="Закрыть" onClick={()=>setMoreOpen(false)}><X size={20} aria-hidden="true"/></button>
    </header>
    <div className="tracker-more-links">
     {secondary.map(id=><div key={id}>{navLink(id,true,()=>setMoreOpen(false))}</div>)}
    </div>
   </TrackerDialog>}
  </div>
 </InlineCustomizer>
 </InlineLayoutProvider>;
}
