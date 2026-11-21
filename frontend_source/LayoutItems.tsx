import {Fragment,cloneElement,isValidElement,useEffect,useState,type HTMLAttributes,type ReactNode} from 'react';
import {
 getLayout,layoutGroups,subscribeLayouts,visibleItems,
 type CardSize,type Group,type ItemId,
} from './personalization';
import {useInlineLayout} from './inline-layout';

export type LayoutTarget = HTMLAttributes<HTMLElement> & {
 'data-inline-group':Group;
 'data-inline-item':string;
 'data-inline-size'?:CardSize;
 'data-inline-editable'?:'true';
};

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
  if(!available.includes(id))return null;
  const label=(layoutGroups[group] as readonly (readonly [string,string])[]).find(([key])=>key===id)?.[1]??id;
  const select=()=>openPicker(group,id,available);
  const target:LayoutTarget={
   'data-inline-group':group,
   'data-inline-item':id,
   'data-inline-size':group==='overview'?layout.sizes?.[id]:undefined,
   'data-inline-editable':editing?'true':undefined,
  };
  if(editing)Object.assign(target,{
   tabIndex:0,
   'aria-haspopup':'dialog',
   'aria-label':'Настроить поле: '+label,
   onClickCapture(event:React.MouseEvent<HTMLElement>){
    if(!(event.target instanceof Element)||event.target.closest('[data-inline-editable]')!==event.currentTarget)return;
    event.preventDefault();
    event.stopPropagation();
    select();
   },
   onKeyDownCapture(event:React.KeyboardEvent<HTMLElement>){
    if(!(event.target instanceof Element)||event.target.closest('[data-inline-editable]')!==event.currentTarget)return;
    if(event.key!=='Enter'&&event.key!==' ')return;
    event.preventDefault();
    event.stopPropagation();
    select();
   },
  });
  if(isValidElement<LayoutTarget>(content)&&typeof content.type==='string'){
   return cloneElement(content,{...target,key:id});
  }
  if(isValidElement<{layoutTarget?:LayoutTarget}>(content)&&content.type!==Fragment){
   return cloneElement(content,{layoutTarget:target,key:id});
  }
  return editing?<div key={id} {...target}>{content}</div>:<Fragment key={id}>{content}</Fragment>;
 });
}
