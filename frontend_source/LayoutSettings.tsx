import {useState,type DragEvent} from 'react';
import {ArrowDown,ArrowUp,GripVertical} from 'lucide-react';
import {canHide,canMoveItem,layoutGroups,type Group,type Layout} from './personalization';

export default function WidgetList({group,layout,filter,onChange}:{
 group:Group;
 layout:Layout;
 filter?:string;
 onChange:(next:Layout)=>void;
}){
 const [dragging,setDragging]=useState<string|null>(null);
 const {order,hidden}=layout;
 const movable=order.filter(id=>canMoveItem(group,id));

 function move(from:number,to:number){
  if(from===to||from<0||to<0||to>=movable.length)return;
  const next=[...movable];
  next.splice(to,0,next.splice(from,1)[0]);
  let index=0;
  onChange({...layout,order:order.map(id=>canMoveItem(group,id)?next[index++]:id)});
 }

 function drop(event:DragEvent<HTMLLIElement>,index:number){
  event.preventDefault();
  if(dragging)move(movable.indexOf(dragging),index);
  setDragging(null);
 }

 return <ul className="widget-list">
  {order.map(id=>{
   const index=movable.indexOf(id);
   const label=layoutGroups[group].find(([key])=>key===id)?.[1]??id;
   if(filter&&!label.toLocaleLowerCase('ru').includes(filter))return null;
   const active=!hidden.includes(id);
   const editable=canHide(group,id);
   return <li key={id} className="widget-row" data-dragging={dragging===id||undefined}
    onDragOver={event=>{if(dragging&&index>=0){event.preventDefault();event.dataTransfer.dropEffect='move'}}}
    onDrop={index>=0?event=>drop(event,index):undefined}>
    <span className="widget-grip" draggable={index>=0} aria-hidden="true"
     onDragStart={event=>{event.dataTransfer.setData('text/plain',id);event.dataTransfer.effectAllowed='move';setDragging(id)}}
     onDragEnd={()=>setDragging(null)}>{index>=0&&<GripVertical size={16}/>}</span>
    <label className="widget-visibility">
     <span>{label}<small>{active?'На экране':'Скрыто'}</small></span>
     <input className="widget-switch" type="checkbox" role="switch" checked={active} disabled={!editable}
      onChange={event=>onChange({...layout,hidden:event.target.checked?hidden.filter(key=>key!==id):[...hidden,id]})}/>
    </label>
    {index>=0&&<div className="widget-order">
     <button type="button" disabled={index===0} aria-label={label+' выше'} onClick={()=>move(index,index-1)}><ArrowUp size={16} aria-hidden="true"/></button>
     <button type="button" disabled={index===movable.length-1} aria-label={label+' ниже'} onClick={()=>move(index,index+1)}><ArrowDown size={16} aria-hidden="true"/></button>
    </div>}
   </li>;
  })}
 </ul>;
}
