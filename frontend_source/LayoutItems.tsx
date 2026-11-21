import {Fragment,useEffect,useState,type ReactNode} from 'react';
import {
 getLayout,layoutGroups,subscribeLayouts,visibleItems,
 type Group,type ItemId,
} from './personalization';
import {useInlineLayout} from './inline-layout';

export function LayoutItems<G extends Group>({group,items}:{
 group:G;
 items:Partial<Record<ItemId<G>,ReactNode>>;
}) {
 const {editing,openPicker}=useInlineLayout();
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 const layout=getLayout(group);
 const available=(Object.entries(items) as [string,ReactNode][])
  .filter(([,content])=>content!==undefined&&content!==null&&content!==false)
  .map(([id])=>id);

 return visibleItems(group).map(id=>{
  const content=items[id as ItemId<G>];
  if(content===undefined||content===null||content===false)return null;
  const label=(layoutGroups[group] as readonly (readonly [string,string])[]).find(([key])=>key===id)?.[1]??id;

  // The overview grid keeps its wrappers outside edit mode so saved card widths remain applied.
  if(group==='overviewHeader'||(!editing&&group!=='overview'))return <Fragment key={id}>{content}</Fragment>;

  const select=()=>openPicker(group,id,available);
  return <div
   key={id}
   className="inline-layout-item"
   data-inline-group={group}
   data-inline-item={id}
   data-inline-size={group==='overview'?layout.sizes?.[id]??'auto':undefined}
   data-inline-editable={editing?'true':undefined}
   role={editing?'button':undefined}
   tabIndex={editing?0:undefined}
   aria-label={editing?'Настроить поле: '+label:undefined}
   title={editing?'Нажми, чтобы заменить или настроить «'+label+'»':undefined}
   onClick={editing?event=>{event.stopPropagation();select()}:undefined}
   onClickCapture={editing?event=>{
    const target=event.target as HTMLElement;
    // Nested fields own their own click target.
    if(target.closest('[data-inline-item]')!==event.currentTarget)return;
    if(target.closest('button,a,input,select,textarea,summary,[role="button"],[contenteditable="true"]')){
     event.preventDefault();
     event.stopPropagation();
     select();
    }
   }:undefined}
   onKeyDown={editing?event=>{
    if(event.key==='Enter'||event.key===' '){
     event.preventDefault();
     event.stopPropagation();
     select();
    }
   }:undefined}
  >
   <div className="inline-layout-content">{content}</div>
  </div>;
 });
}
