import {useRef,type ReactNode} from 'react';
export default function SwipePages({children,onStep}:{children:ReactNode,onStep:(n:number)=>void}){
 const start=useRef<{x:number,y:number,time:number}|null>(null);
 return <div className="swipe-pages" onTouchStart={e=>{
  start.current=null;
  if(e.touches.length!==1||!(e.target instanceof Element))return;
  const {clientX:x,clientY:y}=e.touches[0];
  if(x<24||x>innerWidth-24||e.target.closest('input,textarea,select,button,a,summary,svg,[contenteditable=true]'))return;
  for(let el:Element|null=e.target;el&&el!==e.currentTarget;el=el.parentElement){
   if(el.scrollWidth>el.clientWidth+1&&['auto','scroll'].includes(getComputedStyle(el).overflowX))return;
  }
  start.current={x,y,time:performance.now()};
 }} onTouchMove={e=>{
  const origin=start.current;
  if(!origin)return;
  if(e.touches.length!==1){start.current=null;return}
  const dx=Math.abs(e.touches[0].clientX-origin.x),dy=Math.abs(e.touches[0].clientY-origin.y);
  if(dy>=12&&dy>dx)start.current=null;
 }} onTouchCancel={()=>{start.current=null}} onTouchEnd={e=>{
  const origin=start.current;
  start.current=null;
  if(!origin||e.touches.length||!e.changedTouches.length)return;
  const {clientX,clientY}=e.changedTouches[0], dx=clientX-origin.x;
  const elapsed=performance.now()-origin.time;
  const threshold=elapsed<300?42:68;
  if(elapsed<900&&Math.abs(dx)>=threshold&&Math.abs(dx)>1.65*Math.abs(clientY-origin.y))onStep(dx<0?1:-1);
 }}>{children}</div>;
}