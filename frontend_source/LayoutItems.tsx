import {Fragment,cloneElement,isValidElement,useEffect,useState,type CSSProperties,type HTMLAttributes,type ReactNode} from 'react';
import {
 getLayout,isWidgetGroup,layoutEntries,subscribeLayouts,visibleItems,
 type CardSize,type Group,type ItemId,
} from './personalization';
import {useInlineLayout} from './inline-layout';
import {WidgetControls} from './WidgetControls';

export type LayoutTarget = HTMLAttributes<HTMLElement> & {
 'data-inline-group':Group;
 'data-inline-item':string;
 'data-inline-size'?:CardSize;
 'data-inline-height'?:string;
 'data-inline-editable'?:'true';
};

export function LayoutItems<G extends Group>({group,items,extra,onSelect}:{
 group:G;
 items:Partial<Record<ItemId<G>,ReactNode>>;
 extra?:Record<string,ReactNode>;
 onSelect?:(id:string)=>boolean;
}) {
 const {editing,openPicker}=useInlineLayout();
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 const layout=getLayout(group);
 const elements={...items,...extra} as Record<string,ReactNode>;
 const available=(Object.entries(elements) as [string,ReactNode][])
  .filter(([,content])=>content!==undefined&&content!==null&&content!==false)
  .map(([id])=>id);

 return visibleItems(group).map(id=>{
  const content=elements[id];
  if(!available.includes(id))return null;
  const label=layoutEntries(group).find(([key])=>key===id)?.[1]??id;
  const height=layout.heights?.[id]??1;
  const fontSize=layout.fontSizes?.[id];
  const padding=layout.paddings?.[id];
  const style={
   ...(height>1?{'--inline-card-min-height':(160+(height-1)*72)+'px'}:{}),
   ...(fontSize?{
    '--text-size':fontSize+'px',
    '--ui-label':Math.max(12,fontSize-1)+'px',
    '--ui-control':fontSize+'px',
    fontSize:fontSize+'px',
   }:{}),
   ...(padding?{'--card-pad':padding+'px'}:{}),
  } as CSSProperties;
  const target:LayoutTarget={
   'data-inline-group':group,
   'data-inline-item':id,
   'data-inline-size':layout.sizes?.[id],
   'data-inline-height':height>1?String(height):undefined,
   style:Object.keys(style).length?style:undefined,
   'data-inline-editable':editing?'true':undefined,
  };
  if(editing)Object.assign(target,{
   tabIndex:0,
   'aria-haspopup':'dialog',
   'aria-label':'Настроить карточку: '+label,
   onClickCapture(event:React.MouseEvent<HTMLElement>){
    if(!(event.target instanceof Element)||event.target.closest('[data-widget-controls]')||event.target.closest('[data-inline-editable]')!==event.currentTarget)return;
    event.preventDefault();
    event.stopPropagation();
    if(!onSelect?.(id))openPicker(group,id,available);
   },
   onKeyDownCapture(event:React.KeyboardEvent<HTMLElement>){
    if(!(event.target instanceof Element)||event.target.closest('[data-widget-controls]')||event.target.closest('[data-inline-editable]')!==event.currentTarget)return;
    if(event.key!=='Enter'&&event.key!==' ')return;
    event.preventDefault();
    event.stopPropagation();
    if(!onSelect?.(id))openPicker(group,id,available);
   },
  });
  const controls=editing&&isWidgetGroup(group)?<WidgetControls title={label} open={()=>openPicker(group,id,available)}/>:undefined;
  if(isValidElement<LayoutTarget>(content)&&typeof content.type==='string'){
   if(target.style)target.style={...(content.props.style??{}),...target.style};
   if(controls&&['section','article','div'].includes(content.type)){
    return cloneElement(content,{...target,key:id,className:(content.props.className??'')+' has-widget-controls'},
     <>{controls}{content.props.children}</>);
   }
   return cloneElement(content,{...target,key:id});
  }
  if(isValidElement<{layoutTarget?:LayoutTarget;widgetControls?:ReactNode}>(content)&&content.type!==Fragment){
   return cloneElement(content,{layoutTarget:target,widgetControls:controls,key:id});
  }
  return editing?<div key={id} {...target}>{content}</div>:<Fragment key={id}>{content}</Fragment>;
 });
}
