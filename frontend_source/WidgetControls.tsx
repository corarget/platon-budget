import {useRef,type PointerEvent} from 'react';
import {GripVertical,Minus,MoveDiagonal} from 'lucide-react';
import {
 canHide,canMoveItem,canResizeItem,getLayout,moveWidget,readLayouts,saveLayouts,
 type CardSize,type Group,
} from './personalization';

const widthColumns:Record<CardSize,number>={auto:6,quarter:3,third:4,half:6,'two-thirds':8,'three-quarters':9,full:12};
const widthChoices:CardSize[]=['quarter','third','half','two-thirds','three-quarters','full'];
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));
function nearestWidth(columns:number):CardSize {
 return widthChoices.reduce((best,size)=>Math.abs(widthColumns[size]-columns)<Math.abs(widthColumns[best]-columns)?size:best,'half');
}
type MoveState={pointer:number;x:number;y:number;source:HTMLElement;target?:HTMLElement;moved:boolean};
type ResizeState={
 pointer:number;x:number;y:number;source:HTMLElement;columnWidth:number;
 initialSize:CardSize;initialHeight:number;nextSize:CardSize;nextHeight:number;moved:boolean;
};

export function WidgetControls({group,id,title,available,open,hide}:{
 group:Group;id:string;title:string;available:string[];open:()=>void;hide:()=>void;
}){
 const drag=useRef<MoveState|null>(null);
 const resize=useRef<ResizeState|null>(null);
 const suppressClick=useRef(false);

 function clearMove(){
  const state=drag.current;
  if(!state)return;
  delete state.source.dataset.widgetDragging;
  if(state.target)delete state.target.dataset.widgetDrop;
  drag.current=null;
 }
 function clearResize(restore=false){
  const state=resize.current;
  if(!state)return;
  delete state.source.dataset.widgetResizing;
  if(restore){
   if(state.initialSize==='half')delete state.source.dataset.inlineSize;
   else state.source.dataset.inlineSize=state.initialSize;
   if(state.initialHeight===1)delete state.source.dataset.inlineHeight;
   else state.source.dataset.inlineHeight=String(state.initialHeight);
   if(state.initialHeight===1)state.source.style.removeProperty('--inline-card-min-height');
   else state.source.style.setProperty('--inline-card-min-height',(160+(state.initialHeight-1)*72)+'px');
  }
  resize.current=null;
 }

 function startMove(event:PointerEvent<HTMLButtonElement>){
  if(event.button!==0||resize.current)return;
  const source=event.currentTarget.closest<HTMLElement>('[data-inline-group][data-inline-item]');
  if(!source)return;
  suppressClick.current=false;
  event.preventDefault();
  event.currentTarget.setPointerCapture?.(event.pointerId);
  drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,source,moved:false};
 }
 function trackMove(event:PointerEvent<HTMLButtonElement>){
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
 function finishMove(event:PointerEvent<HTMLButtonElement>){
  const state=drag.current;
  if(!state||state.pointer!==event.pointerId)return;
  const target=state.target?.dataset.inlineItem;
  suppressClick.current=state.moved;
  clearMove();
  if(target){
   const layouts=readLayouts(),layout=getLayout(group,layouts);
   const next=moveWidget(group,layout,available,id,target);
   if(next!==layout&&!saveLayouts({...layouts,[group]:next})){
    window.dispatchEvent(new CustomEvent('platon-save-error',{detail:'Порядок блоков не сохранился.'}));
   }
  }
 }

 function startResize(event:PointerEvent<HTMLButtonElement>){
  if(event.button!==0||!canResizeItem(group,id))return;
  const source=event.currentTarget.closest<HTMLElement>('[data-inline-group][data-inline-item]');
  if(!source)return;
  event.preventDefault();
  event.stopPropagation();
  const grid=source.parentElement;
  const rect=grid?.getBoundingClientRect()??source.getBoundingClientRect();
  const style=grid?window.getComputedStyle(grid):null;
  const gap=Number.parseFloat(style?.columnGap??'0')||0;
  const columnWidth=Math.max(44,(rect.width-gap*11)/12);
  const rawSize=source.dataset.inlineSize as CardSize|undefined;
  const initialSize=rawSize&&rawSize in widthColumns?rawSize:source.dataset.width==='full'?'full':'half';
  const layout=getLayout(group);
  const initialHeight=(layout.heights?.[id]??Number(source.dataset.inlineHeight))||1;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  resize.current={
   pointer:event.pointerId,x:event.clientX,y:event.clientY,source,columnWidth,
   initialSize,initialHeight,nextSize:initialSize,nextHeight:initialHeight,moved:false,
  };
 }
 function trackResize(event:PointerEvent<HTMLButtonElement>){
  const state=resize.current;
  if(!state||state.pointer!==event.pointerId)return;
  const deltaX=event.clientX-state.x,deltaY=event.clientY-state.y;
  if(!state.moved&&Math.hypot(deltaX,deltaY)<5)return;
  state.moved=true;
  state.source.dataset.widgetResizing='true';
  state.nextSize=nearestWidth(clamp(widthColumns[state.initialSize]+Math.round(deltaX/state.columnWidth),3,12));
  state.nextHeight=clamp(state.initialHeight+Math.round(deltaY/68),1,5);
  state.source.dataset.inlineSize=state.nextSize;
  if(state.nextHeight>1)state.source.dataset.inlineHeight=String(state.nextHeight);
  else delete state.source.dataset.inlineHeight;
  if(state.nextHeight>1)state.source.style.setProperty('--inline-card-min-height',(160+(state.nextHeight-1)*72)+'px');
  else state.source.style.removeProperty('--inline-card-min-height');
 }
 function finishResize(event:PointerEvent<HTMLButtonElement>){
  const state=resize.current;
  if(!state||state.pointer!==event.pointerId)return;
  const {nextSize,nextHeight,moved}=state;
  delete state.source.dataset.widgetResizing;
  resize.current=null;
  if(!moved)return;
  const layouts=readLayouts(),layout=getLayout(group,layouts);
  const sizes={...(layout.sizes??{}),[id]:nextSize};
  const heights={...(layout.heights??{})};
  if(nextHeight===1)delete heights[id];else heights[id]=nextHeight;
  if(!saveLayouts({...layouts,[group]:{...layout,sizes,heights}})){
   if(state.initialSize==='half')delete state.source.dataset.inlineSize;
   else state.source.dataset.inlineSize=state.initialSize;
   if(state.initialHeight===1)delete state.source.dataset.inlineHeight;
   else state.source.dataset.inlineHeight=String(state.initialHeight);
   if(state.initialHeight===1)state.source.style.removeProperty('--inline-card-min-height');
   else state.source.style.setProperty('--inline-card-min-height',(160+(state.initialHeight-1)*72)+'px');
   window.dispatchEvent(new CustomEvent('platon-save-error',{detail:'Размер карточки не сохранился.'}));
  }
 }
 return <div className="widget-controls" data-widget-controls>
  {canHide(group,id)&&<button type="button" className="widget-control widget-dismiss"
   aria-label={'Убрать «'+title+'» с экрана'} title="Убрать блок с экрана" onClick={hide}>
   <Minus size={16} aria-hidden="true"/><span>Убрать</span>
  </button>}
  {canMoveItem(group,id)&&<button type="button" className="widget-control widget-grab"
   aria-label={'Перетащить «'+title+'»'} title="Перетащи за этот значок, чтобы изменить порядок"
   onPointerDown={startMove} onPointerMove={trackMove} onPointerUp={finishMove}
   onPointerCancel={()=>{suppressClick.current=!!drag.current?.moved;clearMove()}} onLostPointerCapture={clearMove}
   onClick={event=>{if(event.detail&&suppressClick.current){event.preventDefault();suppressClick.current=false;return}open()}}>
   <GripVertical size={16} aria-hidden="true"/><span>Переместить</span>
  </button>}
  {canResizeItem(group,id)&&<button type="button" className="widget-control widget-resize"
   aria-label={'Изменить размер карточки «'+title+'»'} title="Потяни, чтобы изменить ширину и высоту"
   onPointerDown={startResize} onPointerMove={trackResize} onPointerUp={finishResize}
   onPointerCancel={()=>clearResize(true)} onLostPointerCapture={()=>clearResize(true)}>
   <MoveDiagonal size={18} aria-hidden="true"/><span className="widget-resize-label">Размер</span>
  </button>}
 </div>;
}
