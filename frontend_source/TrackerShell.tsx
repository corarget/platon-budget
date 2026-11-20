import type {ReactNode} from 'react';
import {Clock3, Settings2, ShoppingCart, Wallet} from 'lucide-react';

const sections = [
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
 return <div className="tracker-shell tracker-shell-with-views">
  <header className="tracker-masthead">
   <div className="tracker-masthead-content">
    <a className="tracker-brand" href="#hours" onClick={()=>onNavigate('hours')} aria-label="Platon, рабочее время">
     <img src="/favicon.png" alt="" width={30} height={30}/><span>platon<span>.</span></span>
    </a>
    <nav className="tracker-nav" aria-label="Разделы трекера">
     {sections.map(({id, title, href, Icon})=>
      <a key={id} href={href} aria-current={page===id?'page':undefined}
       onClick={id==='shopping'?undefined:()=>onNavigate(id)}>
       <Icon size={19} aria-hidden="true"/><span>{title}</span>
      </a>
     )}
    </nav>
   </div>
  </header>
  <main className="tracker-content">{children}</main>
 </div>;
}
