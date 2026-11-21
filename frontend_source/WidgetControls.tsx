import {useRef,type PointerEvent} from 'react';
import {GripVertical,Minus} from 'lucide-react';
import {canHide,canMoveItem,getLayout,moveWidget,readLayouts,saveLayouts,type Group} from './personalization';

export function WidgetControls({group,id,title,available,open,hide}:{ 
 group:Group;id:string;title:string;available:string[];open:()=>void;hide:()=>void;
}){
 const drag=useRef<{pointer:number;x:number;y:number;source:HTMLElement;target?:HTMLElement;moved:boolean}|null>(null);
 const suppressClick=useRef(false);

 function clear(){
  const state=drag.current;
  if(!state)return;
  delete state.source.dataset.widgetDragging;
  if(state.target)delete state.target.dataset.widgetDrop;
  drag.current=null;
 }

 function start(event:PointerEvent<HTMLButtonElement>){
  if(event.button!==0)return;
  const source=event.currentTarget.closest<HTMLElement>('[data-inline-group][data-inline-item]');
  if(!source)return;
  suppressClick.current=false;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,source,moved:false};
 }

 function track(event:PointerEvent<HTMLButtonElement>){
  const state=drag.current;
  if(!state||state.pointer!==event.pointerId)return;
  if(!state.moved&&Math.hypot(event.clientX-state.x,event.clientY-state.y)<7)return;
  state.moved=true;
  state.source.dataset.widgetDragging='true';
  const closest=document.elementFromPoint?.(event.clientX,event.clientY)?.closest<HTMLElement>('[data-inline-editable] [data-widget-controls], [data-inline-editable]');
  const candidate=closest?.closest<HTMLElement>('[data-inline-group="'+group+'"]');
  const next=candidate?.dataset.inlineItem;
  const target=next&&next!==id&&available.includes(next)&&canMoveItem(group,next)?candidate:undefined;
  if(target!==state.target){
   if(state.target)delete state.target.dataset.widgetDrop;
   state.target=target;
   if(target)target.dataset.widgetDrop='true';
  }
  if(event.clientY<105)window.scrollBy(0,-12);
  else if(event.clientY>window.innerHeight-75)window.scrollBy(0,12);
 }

 function finish(event:PointerEvent<HTMLButtonElement>){
  const state=drag.current;
  if(!state||state.pointer!==event.pointerId)return;
  const target=state.target?.dataset.inlineItem;
  suppressClick.current=state.moved;
  clear();
  if(target){
   const layouts=readLayouts(),layout=getLayout(group,layouts);
   const next=moveWidget(group,layout,available,id,target);
   if(next!==layout&&!saveLayouts({...layouts,[group]:next})){
    window.dispatchEvent(new CustomEvent('platon-save-error',{detail:'Порядок блоков не сохранился.'}));
   }
  }
 }

 return <div className="widget-controls" data-widget-controls>
  {canHide(group,id)&&<button type="button" className="widget-control widget-dismiss"
   aria-label={'Убрать «'+title+'» с экрана'} title="Убрать блок с экрана" onClick={hide}>
   <Minus size={16} aria-hidden="true"/><span>Убрать</span>
  </button>}
  {canMoveItem(group,id)&&<button type="button" className="widget-control widget-grab"
   aria-label={'Переместить «'+title+'»'} title="Перетащи, чтобы изменить порядок, или нажми для точной настройки"
   onPointerDown={start} onPointerMove={track} onPointerUp={finish}
   onPointerCancel={()=>{suppressClick.current=!!drag.current?.moved;clear()}} onLostPointerCapture={clear}
   onClick={event=>{if(event.detail&&suppressClick.current){event.preventDefault();suppressClick.current=false;return}open()}}>
   <GripVertical size={16} aria-hidden="true"/><span>Переместить</span>
  </button>}
 </div>;
}
