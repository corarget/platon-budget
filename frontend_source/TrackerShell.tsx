import {useEffect,useState,type CSSProperties,type ReactNode} from 'react';
import {ChartNoAxesCombined,Clock3,LayoutDashboard,MoreHorizontal,Settings2,ShoppingCart,Target,Wallet} from 'lucide-react';
import {layoutGroups,splitMobileNavigation,subscribeLayouts,visibleItems} from './personalization';
import {InlineLayoutProvider,useInlineLayout} from './inline-layout';
import InlineCustomizer,{WidgetToolbar} from './InlineCustomizer';
import {useWidgetHold} from './WidgetGesture';
import type {StatSource} from './stat-cards';

const sections = [
 {id:'overview', title:'Обзор', href:'#overview', Icon:LayoutDashboard},
 {id:'analytics', title:'Аналитика', href:'#analytics', Icon:ChartNoAxesCombined},
 {id:'planning', title:'План', href:'#planning', Icon:Target},
 {id:'hours', title:'Время', href:'#hours', Icon:Clock3},
 {id:'money', title:'Деньги', href:'#money', Icon:Wallet},
 {id:'shopping', title:'Покупки', href:'/shopping', Icon:ShoppingCart},
 {id:'settings', title:'Настройки', href:'#settings', Icon:Settings2},
] as const;

function NavigationLink({id,page,onNavigate,onClose,compact=false}:{id:string;page:string;onNavigate:(section:string)=>void;onClose?:()=>void;compact?:boolean}){
 const {editing,openPicker}=useInlineLayout();
 const item=sections.find(section=>section.id===id);
 if(!item)return null;
 const {title,href,Icon}=item;
 return <a href={href} className={(page===id?'is-active ':'')+(compact?'mobile-more-link':'')}
  aria-current={page===id?'page':undefined}
  onClick={event=>{
   if(editing){
    event.preventDefault();
    openPicker('navigation',id,layoutGroups.navigation.map(([key])=>key));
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

export default function TrackerShell({page,onNavigate,children,statSource}:{page:string;onNavigate:(section:string)=>void;children:ReactNode;statSource:StatSource}) {
 const [editing,setEditing]=useState(false);
 const [moreOpen,setMoreOpen]=useState(false);
 const hold=useWidgetHold(!editing,()=>setEditing(true));
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 const menu=visibleItems('navigation');
 const {primary,secondary}=splitMobileNavigation(menu);
 const moreActive=secondary.some(id=>id===page);

 useEffect(()=>{setEditing(false);setMoreOpen(false)},[page]);

 const navLink=(id:string,compact=false,onClose?:()=>void)=><NavigationLink
  id={id} page={page} compact={compact} onNavigate={onNavigate} onClose={onClose}
 />;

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
    <nav className="ledger-nav" aria-label="Разделы трекера" style={{'--nav-items':menu.length} as CSSProperties}>
     {menu.map(id=><div className="ledger-nav-item" key={id}>{navLink(id)}</div>)}
    </nav>
   </aside>
   <main className="ledger-content">
    <WidgetToolbar/>
    {children}
   </main>
   <nav className="mobile-nav" aria-label="Основные разделы">
    {primary.map(id=><NavigationLink key={id} id={id} page={page} onNavigate={onNavigate}/>)}
    {secondary.length>0&&<button type="button" className={moreActive?'is-active':''} aria-expanded={moreOpen} onClick={()=>setMoreOpen(value=>!value)}>
     <MoreHorizontal size={20} aria-hidden="true"/><span>Ещё</span>
    </button>}
    {navLink('settings')}
   </nav>
   {moreOpen&&<div className="mobile-more-backdrop" onClick={()=>setMoreOpen(false)}>
    <section className="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Дополнительные разделы" onClick={event=>event.stopPropagation()}>
     <div className="mobile-sheet-handle"/>
     <div className="mobile-sheet-heading"><h2>Разделы</h2><button type="button" aria-label="Закрыть" onClick={()=>setMoreOpen(false)}>×</button></div>
     <div className="mobile-more-grid">
      {secondary.map(id=><div className="mobile-more-item" key={id}>{navLink(id,true,()=>setMoreOpen(false))}</div>)}
     </div>
    </section>
   </div>}
  </div>
 </InlineCustomizer>
 </InlineLayoutProvider>;
}
