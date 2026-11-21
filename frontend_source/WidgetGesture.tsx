import {useEffect,useRef,type PointerEvent} from 'react';

export function useWidgetHold(enabled:boolean,start:()=>void){
 const gesture=useRef<{id:number;x:number;y:number;timer:number;fired:boolean}|null>(null);
 const suppressUntil=useRef(0);

 function clear(){
  const current=gesture.current;
  if(!current)return;
  window.clearTimeout(current.timer);
  if(current.fired)suppressUntil.current=Date.now()+500;
  gesture.current=null;
 }
 useEffect(()=>clear,[]);

 return {
  onPointerDownCapture(event:PointerEvent<HTMLElement>){
   if(!enabled||event.pointerType==='mouse'||event.button!==0||!(event.target instanceof Element))return;
   if(!event.target.closest('[data-inline-item]')||event.target.closest('button,a,input,select,textarea,summary,[contenteditable]'))return;
   clear();
   const state={id:event.pointerId,x:event.clientX,y:event.clientY,timer:0,fired:false};
   gesture.current=state;
   state.timer=window.setTimeout(()=>{state.fired=true;start()},520);
  },
  onPointerMoveCapture(event:PointerEvent<HTMLElement>){
   const state=gesture.current;
   if(state?.id===event.pointerId&&!state.fired&&Math.hypot(event.clientX-state.x,event.clientY-state.y)>8)clear();
  },
  onPointerUpCapture:clear,
  onPointerCancelCapture:clear,
  onContextMenuCapture(event:React.MouseEvent<HTMLElement>){
   if(gesture.current||Date.now()<suppressUntil.current)event.preventDefault();
  },
  onClickCapture(event:React.MouseEvent<HTMLElement>){
   if(Date.now()<suppressUntil.current){suppressUntil.current=0;event.preventDefault();event.stopPropagation()}
  },
 };
}
