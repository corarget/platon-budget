import {useEffect,useState,type DragEvent} from 'react';
import {ArrowDown,ArrowUp,GripVertical} from 'lucide-react';
import {
 canHide,defaultLayout,getLayout,layoutGroups,layoutScreens,canMoveItem,readLayouts,saveLayouts,subscribeLayouts,
 type Group,type Layout,type LayoutScreen,
} from './personalization';

export default function LayoutSettings({initialScreen}:{initialScreen?:LayoutScreen}){
 const [selected,setSelected]=useState<LayoutScreen>(initialScreen??'overview');
 const [layouts,setLayouts]=useState(readLayouts);
 const [storageError,setStorageError]=useState(false);
 useEffect(()=>subscribeLayouts(()=>setLayouts(readLayouts())),[]);
 const screen=layoutScreens.find(item=>item.id===selected)!;

 function update(group:Group,next:Layout){
  setStorageError(!saveLayouts({...readLayouts(),[group]:next}));
 }
 function resetScreen(){
  const next=readLayouts();
  for(const [group] of screen.groups)next[group]=defaultLayout(group);
  setStorageError(!saveLayouts(next));
 }

 return <section className="extended-card layout-settings">
  <div className="panel-heading">
   <h2>Карточки и показатели</h2>
   <button type="button" className="quiet" onClick={resetScreen}>Сбросить экран</button>
  </div>
  <div className="extended-form">
   <label>Что настроить
    <select value={selected} onChange={event=>setSelected(event.target.value as LayoutScreen)}>
     {layoutScreens.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
   </label>
  </div>
  <p className="hint">Сними галочку, чтобы скрыть элемент. Перетащи его или используй стрелки для изменения порядка. Настройки сохраняются в этом браузере.</p>
  {screen.groups.map(([group,title],index)=><LayoutGroup key={group} group={group} title={title}
   initiallyOpen={index===0} layout={getLayout(group,layouts)} update={next=>update(group,next)}/>)}
  {storageError&&<p role="alert" className="hint">Браузер не разрешил сохранить настройки интерфейса.</p>}
 </section>;
}

function LayoutGroup({group,title,initiallyOpen,layout,update}:{
 group:Group;title:string;initiallyOpen:boolean;layout:Layout;update:(next:Layout)=>void;
}){
 const [open,setOpen]=useState(initiallyOpen);
 const [dragging,setDragging]=useState<string|null>(null);
 const {order,hidden}=layout;
 const movable=order.filter(id=>canMoveItem(group,id));
 function move(from:number,to:number){
  if(from===to||from<0||to<0||to>=movable.length)return;
  const next=[...movable];
  next.splice(to,0,next.splice(from,1)[0]);
  let index=0;
  update({...layout,order:order.map(id=>canMoveItem(group,id)?next[index++]:id)});
 }
 function drop(event:DragEvent<HTMLDivElement>,index:number){
  event.preventDefault();
  if(dragging)move(movable.indexOf(dragging),index);
  setDragging(null);
 }

 return <details open={open} onToggle={event=>setOpen(event.currentTarget.open)} className="layout-setting-group">
  <summary>{title}<span>{order.length-hidden.length} из {order.length}</span></summary>
  <div className="dashboard-widget-list">
   {order.map(id=>{
    const index=movable.indexOf(id);
    const item=layoutGroups[group].find(([key])=>key===id)!;
    const label=item[1];
    return <div key={id} className={'dashboard-widget'+(dragging===id?' dragging':'')}
     onDragOver={event=>{if(dragging&&index>=0)event.preventDefault()}} onDrop={index>=0?event=>drop(event,index):undefined}>
     {index>=0&&<span draggable className="layout-grip" title="Перетащить" aria-hidden="true"
      onDragStart={event=>{event.dataTransfer.setData('text/plain',id);event.dataTransfer.effectAllowed='move';setDragging(id)}}
      onDragEnd={()=>setDragging(null)}><GripVertical size={17}/></span>}
     <label>
      <input type="checkbox" checked={!hidden.includes(id)} disabled={!canHide(group,id)}
       onChange={event=>update({...layout,hidden:event.target.checked?hidden.filter(key=>key!==id):[...hidden,id]})}/>
      {label}
     </label>
     {index>=0&&<span className="layout-move">
      <button type="button" disabled={index===0} aria-label={label+' выше'} onClick={()=>move(index,index-1)}><ArrowUp size={15}/></button>
      <button type="button" disabled={index===movable.length-1} aria-label={label+' ниже'} onClick={()=>move(index,index+1)}><ArrowDown size={15}/></button>
     </span>}
    </div>;
   })}
  </div>
 </details>;
}
