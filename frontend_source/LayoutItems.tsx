import {Fragment,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,EyeOff} from 'lucide-react';
import {
 canHide,canMoveItem,getLayout,layoutGroups,readLayouts,saveLayouts,visibleItems,
 type Group, type ItemId,
} from './personalization';
import {useInlineLayout} from './inline-layout';

export function LayoutItems<G extends Group>({group,items}:{
 group:G;
 items:Partial<Record<ItemId<G>,ReactNode>>;
}) {
 const editing=useInlineLayout();
 return visibleItems(group).map(id=>{
  const content=items[id as ItemId<G>];
  if(content===undefined||content===null||content===false)return null;
  if(!editing||group==='overviewHeader')return <Fragment key={id}>{content}</Fragment>;

  const layout=getLayout(group);
  const label=layoutGroups[group].find(([key])=>key===id)?.[1]??id;
  const movable=layout.order.filter(item=>canMoveItem(group,item));
  const position=movable.indexOf(id);
  function move(delta:number){
   const target=position+delta;
   if(position<0||target<0||target>=movable.length)return;
   const next=[...movable];
   next.splice(target,0,next.splice(position,1)[0]);
   let index=0;
   const order=layout.order.map(item=>canMoveItem(group,item)?next[index++]:item);
   saveLayouts({...readLayouts(),[group]:{...layout,order}});
  }
  function hide(){
   saveLayouts({...readLayouts(),[group]:{...layout,hidden:[...new Set([...layout.hidden,id])] }});
  }

  return <div className="inline-layout-item" key={id} data-inline-group={group} data-inline-item={id}>
   <div className="inline-layout-controls">
    <span>{label}</span>
    {canMoveItem(group,id)&&<button type="button" disabled={position<=0} aria-label={'Переместить «'+label+'» выше'} title="Выше" onClick={()=>move(-1)}><ArrowUp size={14}/></button>}
    {canMoveItem(group,id)&&<button type="button" disabled={position===movable.length-1} aria-label={'Переместить «'+label+'» ниже'} title="Ниже" onClick={()=>move(1)}><ArrowDown size={14}/></button>}
    {canHide(group,id)&&<button type="button" className="inline-hide-item" aria-label={'Скрыть «'+label+'»'} title="Скрыть" onClick={hide}><EyeOff size={14}/></button>}
   </div>
   <div className="inline-layout-content">{content}</div>
  </div>;
 });
}
