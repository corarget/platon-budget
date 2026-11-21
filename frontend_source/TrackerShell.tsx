import {useEffect,useState,type CSSProperties,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,ChartNoAxesCombined,Clock3,LayoutDashboard,MoreHorizontal,Settings2,ShoppingCart,Target,Wallet,EyeOff} from 'lucide-react';
import {
 canHide,canMoveItem,getLayout,readLayouts,saveLayouts,visibleItems,
} from './personalization';
import {InlineLayoutProvider} from './inline-layout';
import InlineCustomizer from './InlineCustomizer';

const sections = [
 {id:'overview', title:'Обзор', href:'#overview', Icon:LayoutDashboard},
 {id:'analytics', title:'Аналитика', href:'#analytics', Icon:ChartNoAxesCombined},
 {id:'planning', title:'План', href:'#planning', Icon:Target},
 {id:'hours', title:'Время', href:'#hours', Icon:Clock3},
 {id:'money', title:'Деньги', href:'#money', Icon:Wallet},
 {id:'shopping', title:'Покупки', href:'/shopping', Icon:ShoppingCart},
 {id:'settings', title:'Настройки', href:'#settings', Icon:Settings2},
] as const;

const mobilePrimary=['overview','money','hours','analytics'];

export default function TrackerShell({page, onNavigate, children}:{
 page:string;
 onNavigate:(section:string)=>void;
 children:ReactNode;
}) {
 const [editing,setEditing]=useState(false);
 const [moreOpen,setMoreOpen]=useState(false);
 const menu=visibleItems('navigation');
 const layout=getLayout('navigation');
 const movable=layout.order.filter(id=>canMoveItem('navigation',id));
 const primary=mobilePrimary.filter(id=>menu.includes(id));
 const secondary=menu.filter(id=>!primary.includes(id));
 const moreActive=secondary.some(id=>id===page);
 const screen=page==='settings'?null:page as Parameters<typeof InlineCustomizer>[0]['page'];

 useEffect(()=>{setEditing(false);setMoreOpen(false)},[page]);

 function moveNav(id:string,delta:number){
  const index=movable.indexOf(id),target=index+delta;
  if(index<0||target<0||target>=movable.length)return;
  const next=[...movable];
  next.splice(target,0,next.splice(index,1)[0]);
  let pointer=0;
  const order=layout.order.map(item=>canMoveItem('navigation',item)?next[pointer++]:item);
  saveLayouts({...readLayouts(),navigation:{...layout,order}});
 }
 function hideNav(id:string){
  if(!canHide('navigation',id))return;
  saveLayouts({...readLayouts(),navigation:{...layout,hidden:[...new Set([...layout.hidden,id])] }});
 }
 function navLink(id:string,compact=false){
  const item=sections.find(section=>section.id===id);
  if(!item)return null;
  const {title,href,Icon}=item;
  return <a key={id} href={href} className={(page===id?'is-active ':'')+(compact?'mobile-more-link':'')}
   aria-current={page===id?'page':undefined} onClick={id==='shopping'?()=>setMoreOpen(false):()=>{onNavigate(id);setMoreOpen(false)}}>
   <Icon size={compact?19:20} strokeWidth={1.8} aria-hidden="true"/><span>{title}</span>
  </a>;
 }

 return <InlineLayoutProvider editing={editing}>
  <div className="ledger-shell">
   <aside className="ledger-sidebar">
    <a className="ledger-brand" href="#overview" onClick={()=>onNavigate('overview')} aria-label="Platon, обзор">
     <strong>platon<span>.</span></strong>
    </a>
    <div className="ledger-brand-note">Личный финансовый кабинет</div>
    <nav className="ledger-nav" aria-label="Разделы трекера" style={{'--nav-items':menu.length} as CSSProperties}>
     {menu.map(id=>{
      const item=sections.find(section=>section.id===id)!;
      const position=movable.indexOf(id);
      return <div className="ledger-nav-item" key={id}>
       {navLink(id)}
       {editing&&<div className="ledger-nav-controls">
        {canMoveItem('navigation',id)&&<button type="button" disabled={position<=0} aria-label={'Переместить '+item.title+' выше'} onClick={()=>moveNav(id,-1)}><ArrowUp size={13}/></button>}
        {canMoveItem('navigation',id)&&<button type="button" disabled={position===movable.length-1} aria-label={'Переместить '+item.title+' ниже'} onClick={()=>moveNav(id,1)}><ArrowDown size={13}/></button>}
        {canHide('navigation',id)&&<button type="button" aria-label={'Скрыть '+item.title} onClick={()=>hideNav(id)}><EyeOff size={13}/></button>}
       </div>}
      </div>;
     })}
    </nav>
    <div className="ledger-sidebar-footer">PERSONAL FINANCE · BYN</div>
   </aside>
   <main className="ledger-content">
    {screen&&<InlineCustomizer page={screen} editing={editing} onEditingChange={setEditing}/>}
    {children}
   </main>
   <nav className="mobile-nav" aria-label="Основные разделы">
    {primary.map(id=>navLink(id,true))}
    <button type="button" className={moreActive?'is-active':''} aria-expanded={moreOpen} onClick={()=>setMoreOpen(value=>!value)}>
     <MoreHorizontal size={20}/><span>Ещё</span>
    </button>
   </nav>
   {moreOpen&&<div className="mobile-more-backdrop" onClick={()=>setMoreOpen(false)}>
    <section className="mobile-more-sheet" role="dialog" aria-modal="true" aria-label="Дополнительные разделы" onClick={event=>event.stopPropagation()}>
     <div className="mobile-sheet-handle"/>
     <div className="mobile-sheet-heading"><div><small>PLATON</small><h2>Ещё</h2></div><button type="button" aria-label="Закрыть" onClick={()=>setMoreOpen(false)}>×</button></div>
     <div className="mobile-more-grid">
      {secondary.map(id=>{
       const item=sections.find(section=>section.id===id)!;
       const position=movable.indexOf(id);
       return <div className="mobile-more-item" key={id}>
        {navLink(id,true)}
        {editing&&<div className="mobile-more-controls">
         {canMoveItem('navigation',id)&&<button type="button" disabled={position<=0} aria-label={'Переместить '+item.title+' выше'} onClick={()=>moveNav(id,-1)}><ArrowUp size={13}/></button>}
         {canMoveItem('navigation',id)&&<button type="button" disabled={position===movable.length-1} aria-label={'Переместить '+item.title+' ниже'} onClick={()=>moveNav(id,1)}><ArrowDown size={13}/></button>}
         {canHide('navigation',id)&&<button type="button" aria-label={'Скрыть '+item.title} onClick={()=>hideNav(id)}><EyeOff size={13}/></button>}
        </div>}
       </div>;
      })}
     </div>
    </section>
   </div>}
  </div>
 </InlineLayoutProvider>;
}
