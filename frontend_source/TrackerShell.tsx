import type {CSSProperties,ReactNode} from 'react';
import {ChartNoAxesCombined,Clock3,LayoutDashboard,Settings2,SlidersHorizontal,ShoppingCart,Target,Wallet} from 'lucide-react';
import {customizeHref,visibleItems,type LayoutScreen} from './personalization';

const sections = [
 {id:'overview', title:'Обзор', href:'#overview', Icon:LayoutDashboard},
 {id:'analytics', title:'Аналитика', href:'#analytics', Icon:ChartNoAxesCombined},
 {id:'planning', title:'План', href:'#planning', Icon:Target},
 {id:'hours', title:'Время', href:'#hours', Icon:Clock3},
 {id:'money', title:'Деньги', href:'#money', Icon:Wallet},
 {id:'shopping', title:'Покупки', href:'/shopping', Icon:ShoppingCart},
 {id:'settings', title:'Настройки', href:'#settings', Icon:Settings2},
] as const;

export default function TrackerShell({page, onNavigate, children}:{
 page:string;
 onNavigate:(section:string)=>void;
 children:ReactNode;
}) {
 const menu=visibleItems('navigation');
 const screen=page==='settings'?null:page as LayoutScreen;
 return <div className="ledger-shell">
  <aside className="ledger-sidebar">
   <a className="ledger-brand" href="#overview" onClick={()=>onNavigate('overview')} aria-label="Platon, обзор">
    <strong>platon<span>.</span></strong>
   </a>
   <nav className="ledger-nav" aria-label="Разделы трекера" style={{'--nav-items':menu.length} as CSSProperties}>
    {menu.map(id=>sections.find(item=>item.id===id)!).map(({id,title,href,Icon})=><a key={id} href={href} title={title}
     aria-current={page===id?'page':undefined} onClick={id==='shopping'?undefined:()=>onNavigate(id)}>
     <Icon size={20} strokeWidth={1.75} aria-hidden="true"/><span>{title}</span>
    </a>)}
   </nav>
  </aside>
  <main className="ledger-content">
   {screen&&<div className="layout-page-tools"><a className="quiet" href={customizeHref(screen)}><SlidersHorizontal size={15} aria-hidden="true"/>Настроить экран</a></div>}
   {children}
  </main>
 </div>;
}
