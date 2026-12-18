import './optic.mjs';
// Shared geometry lives in the controller, not detached DOM. No timers, no fake values.
const mq=matchMedia('(prefers-reduced-motion: reduce)');let prior=null,active=new Set(),sessionIntro=false;
const ease='cubic-bezier(.18,.74,.18,1)';
function animate(el,frames,options){if(!el?.animate||mq.matches)return;try{const a=el.animate(frames,options);active.add(a);a.finished.then(()=>active.delete(a),()=>active.delete(a));return a}catch{}}
const shown=(root,selector)=>Array.from(root.querySelectorAll(selector)).find(n=>n.offsetWidth>0);
function markAt(el){
 if(!el)return null;
 const r=el.getBoundingClientRect(),box=el.offsetParent?.getBoundingClientRect();
 return {x:r.left+r.width/2,y:r.bottom,key:el.href||el.dataset.day||el.textContent,w:el.offsetWidth,scope:box?.width};
}
function positionMark(el){if(!el)return;let n=document.createElement('span');n.className='op-position-mark';n.setAttribute('aria-hidden','true');el.append(n);return n}
// Unit-mass spring: k=360 px/s², damping ratio .74. Solve x''+2ζωx'+ω²x=0,
 // then sample at 60 Hz until the displacement settles below .002 of its starting distance.
const spring=(()=>{const w=Math.sqrt(360),z=.74,wd=w*Math.sqrt(1-z*z),step=1/60,frames=[];
 for(let i=0;i<=42;i++){let t=i*step,y=Math.exp(-z*w*t)*(Math.cos(wd*t)+(z*w/wd)*Math.sin(wd*t));frames.push(y);if(i>23&&Math.abs(y)<.002)break}
 frames.push(0);return frames})();
let midFlight=null;
// Capture visible painted position before the router replaces the source tree.
document.addEventListener('click',ev=>{if(!ev.target?.closest?.('.nav-link'))return;const m=shown(document,'.nav-link[aria-current] .op-position-mark');if(m){const r=m.getBoundingClientRect();midFlight=r.left+r.width/2}},true);
function slide(mark,old,now,startX=null){
 if(!mark||!old||!now||old.key===now.key||Math.abs((old.scope??0)-(now.scope??0))>10)return;
 const dx=(startX??old.x)-now.x;
 // Native linear reading order is retained. Animate only the ink, not the hit targets.
 if(Math.abs(dx)>3&&Math.abs(dx)<innerWidth*.9)animate(mark,spring.map((y,i)=>({offset:i/(spring.length-1),transform:'translateX(calc(-50% + '+(dx*y).toFixed(3)+'px)) scaleX('+(1-.08*Math.abs(y)).toFixed(3)+')'})),{duration:Math.round((spring.length-1)*1000/60),easing:'linear'});
}
export function animateFrame(shell,previousRoute,nextRoute){
 if(!shell?.querySelector||document.visibilityState==='hidden')return;
 const plate=shell.querySelector('budget-optic'), n=shown(shell,'.nav-link[aria-current]'), day=shown(shell,'.week-ruler [aria-pressed=true]'),form=shell.querySelector('#entry-form');
 const now={route:nextRoute||location.hash,date:plate?.getAttribute('date-label'),expense:plate?.getAttribute('expense'),hours:plate?.getAttribute('hours'),open:!!form,nav:markAt(n),day:markAt(day)};
 const old=prior;prior=now;
 const moved=!old||old.route!==now.route,changed=old?.date!==now.date,unfold=now.open&&!old?.open, reprice=old?.expense!==now.expense||old?.hours!==now.hours;
 const navMark=positionMark(n),dateMark=positionMark(day);
 if(mq.matches||!(moved||changed||unfold||reprice))return;
 for(const a of active)a.cancel();active.clear();
 slide(navMark,old?.nav,now.nav,midFlight);midFlight=null;slide(dateMark,old?.day,now.day);
 if(moved){animate(shell.querySelector('.mast'),[{transform:'translateY(6px)',opacity:.67},{transform:'translateY(0)',opacity:1}],{duration:220,easing:ease});
 const table=shell.querySelector('.period-panel,.archive-tools');animate(table,[{transform:'translateY(7px)',opacity:.74},{transform:'none',opacity:1}],{duration:255,easing:ease});}
 if(plate&&(moved||changed||reprice)){
   const first=!sessionIntro;sessionIntro=true;
   // On a confirmed data change the relevant ring alone shifts; text is always exact.
   for(const [key,sel,deg]of [['expense','a',-13],['hours','b',17]]){
    if(old&&old[key]===now[key]&&!moved&&!changed)continue;
    const v=plate.querySelector('.op-plane-'+sel);animate(v,[{transform:'rotate('+deg+'deg) scale('+(first?.91:.98)+')',opacity:first?.45:.75},{transform:'rotate(0) scale(1)',opacity:1}],{duration:first?640:420,easing:ease});
    animate(plate.querySelector('.op-'+key+' .op-reading'),[{transform:'translateY(4px)',opacity:.72},{transform:'translateY(0)',opacity:1}],{duration:195,easing:ease});
   }
   if(first){const hair=plate.querySelector('.op-index');animate(hair,[{clipPath:'inset(0 90% 0 0)'},{clipPath:'inset(0 0 0 0)'}],{duration:375,easing:ease});}
 }
 if(unfold)animate(form,[{transform:'translateY(-7px)',opacity:.7},{transform:'translateY(0)',opacity:1}],{duration:225,easing:ease});
}
mq.addEventListener?.('change',ev=>{if(ev.matches){for(const a of active)a.cancel();active.clear()}});
