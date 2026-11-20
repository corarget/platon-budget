import type {LucideIcon} from 'lucide-react';
import {RefreshCw} from 'lucide-react';

type WorkspaceTab<T extends string> = {id:T; label:string; icon:LucideIcon};
type WorkspaceHeaderProps<T extends string> = {
 title:string;
 icon:LucideIcon;
 tabs?:readonly WorkspaceTab<T>[];
 active?:T;
 onSelect?:(tab:T)=>void;
 sync?:{loading:boolean; stamp:string; refresh:()=>void};
};

export default function WorkspaceHeader<T extends string>({
 title,icon:Icon,tabs,active,onSelect,sync,
}:WorkspaceHeaderProps<T>) {
 const syncText=sync?.loading?'Обновление':sync?.stamp?'Обновлено '+sync.stamp:'Обновить';
 return <header className="page-intro">
  <div className="page-heading">
   <div className="page-title">
    <div className="page-icon"><Icon size={26} strokeWidth={1.7} aria-hidden="true"/></div>
    <h1>{title}</h1>
   </div>
  </div>
  {(tabs||sync)&&<div className="workspace-controls">
   {tabs&&<nav className="local-nav" aria-label={'Вкладки: '+title}>
   {tabs.map(({id,label,icon:TabIcon})=><button key={id} type="button" className={active===id?'selected':''}
    aria-pressed={active===id} onClick={()=>onSelect?.(id)}>
    <TabIcon size={16} aria-hidden="true"/><span>{label}</span>
   </button>)}
  </nav>}
   {sync&&<button type="button" className="sync-status" aria-label={'Обновить: '+title}
    title={syncText} aria-busy={sync.loading} onClick={sync.refresh}>
    <RefreshCw size={17} aria-hidden="true"/><span>{syncText}</span>
   </button>}
  </div>}
 </header>;
}
