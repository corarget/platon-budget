import {CustomizeScreenButton} from './InlineCustomizer';
import type {LucideIcon} from 'lucide-react';
import {RefreshCw} from 'lucide-react';

type WorkspaceTab<T extends string> = {id:T; label:string; icon:LucideIcon};
type WorkspaceHeaderProps<T extends string> = {
 title:string;
 tabs?:readonly WorkspaceTab<T>[];
 active?:T;
 onSelect?:(tab:T)=>void;
 sync?:{loading:boolean; stamp:string; refresh:()=>void};
};

export default function WorkspaceHeader<T extends string>({
 title,tabs,active,onSelect,sync,
}:WorkspaceHeaderProps<T>) {
 const syncText=sync?.loading?'Обновление':sync?.stamp?'Обновлено '+sync.stamp:'Обновить';
 return <header className="workspace-heading">
  <div className="workspace-title">
   <h1>{title}</h1>
   <div className="screen-actions"><CustomizeScreenButton/>{sync&&<button type="button" className="sync-status" aria-label={'Обновить '+title}
    title={syncText} aria-busy={sync.loading} onClick={sync.refresh}>
    <RefreshCw size={16} aria-hidden="true"/><span>{syncText}</span>
   </button>}</div>
  </div>
  {tabs&&<nav className={tabs.length>3?'local-nav local-nav-wide':'local-nav'} aria-label={'Вкладки '+title}>
   {tabs.map(({id,label,icon:TabIcon})=><button key={id} type="button" className={active===id?'selected':''}
    aria-pressed={active===id} onClick={()=>onSelect?.(id)}>
    <TabIcon size={17} aria-hidden="true"/><span>{label}</span>
   </button>)}
  </nav>}
 </header>;
}
