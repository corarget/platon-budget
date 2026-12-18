// Optical register: graphic engraving, not a progress chart. No network or timers.
const SVG='http://www.w3.org/2000/svg';
function s(tag,attrs,parent){const n=document.createElementNS(SVG,tag);for(const [k,v]of Object.entries(attrs||{}))n.setAttribute(k,v);parent?.append(n);return n}
function node(tag,cls,text,parent){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;parent?.append(n);return n}
let nextId=0;
function engraving(){
 const svg=s('svg',{viewBox:'0 0 280 244', 'aria-hidden':'true',focusable:'false',class:'op-engrave',preserveAspectRatio:'xMidYMid meet'}), defs=s('defs',{},svg), id='oe'+(++nextId);
 const grad=s('linearGradient',{id:id+'a',x1:'0%',y1:'0%',x2:'90%',y2:'40%'},defs);
 for(const [offset,color]of [['0%','#976246'],['28%','#ffbd8c'],['50%','#ffdaad'],['76%','#f3a16f'],['100%','#805649']])s('stop',{offset,'stop-color':color},grad);
 const cool=s('linearGradient',{id:id+'b',x1:'0%',y1:'50%',x2:'90%',y2:'100%'},defs);
 for(const [offset,color]of [['0%','#8881b5'],['35%','#d8d3ff'],['64%','#aea1ef'],['100%','#625f8b']])s('stop',{offset,'stop-color':color},cool);
 const scene=s('g',{'fill':'none'},svg);
 // Two surfaces crossing in projection. Coarse, fixed layers; light glints stay on the engraving.
 const blade=(group,cy,angle,ry0,ry1,rx0,rx1,colour,n)=>{
  const g=s('g',{transform:'translate(140 '+cy+') rotate('+angle+')'},group);
  for(let i=0;i<n;i++){const t=i/(n-1), z=Math.sin(Math.PI*t);
   s('ellipse',{cx:(t-.5)*18,cy:8*Math.cos(t*Math.PI),rx:rx0+(rx1-rx0)*t,ry:ry0+(ry1-ry0)*t,stroke:colour,'stroke-opacity':(.35+.55*z).toFixed(2),'stroke-width':i===0||i===n-1?'1.8':'0.94'},g)}
 }
 const planes=s('g',{class:'op-planes'},scene), g1=s('g',{class:'op-plane op-plane-a'},planes),g2=s('g',{class:'op-plane op-plane-b'},planes);
 blade(g1,120,-38,26,61,115,100,'url(#'+id+'a)',26);
 blade(g2,120,50,21,48,96,79,'url(#'+id+'b)',20);
 // Small diffraction point and registration marks frame the engraving (ornament only).
 s('path',{d:'M33 30h9m-4.5-4.5v9m196 170h9m-4.5-4.5v9',stroke:'#797780','stroke-width':'.8'},scene);
 return svg;
}
export class BudgetOptic extends HTMLElement{
 static observedAttributes=['expense','hours','date-label','cash-label','hours-label'];
 connectedCallback(){this.draw()}
 attributeChangedCallback(){if(this.isConnected)this.draw()}
 draw(){
  const section=node('section','op-panel');section.setAttribute('aria-label','Расходы и часы');const top=node('div','op-index',null,section);node('span','op-index-name','Журнал дня',top);const date=this.getAttribute('date-label')||'';if(date)node('span','op-index-date',date,top);
  const contents=node('div','op-contents',null,section), data=node('dl','op-values',null,contents);
  for(const [attr,label,def,unit]of [['expense','cash-label','Расходы','BYN'],['hours','hours-label','Часы','ч:мин']]){
   const raw=this.getAttribute(attr)?.trim()||'—', group=node('div','op-measure op-'+attr,null,data);
   node('dt','op-label',this.getAttribute(label)||def,group);
   const dd=node('dd','op-reading',null,group);let exact=raw,mark=unit;
   if(attr==='expense'){exact=raw.replace(/\s*BYN$/i,'');}
   else if(raw.includes('ч')||raw.includes('мин')){mark='';}
   if(raw==='—'||raw==='–')mark='';
   const n=node('span','op-num',exact,dd);if(exact.length>8)n.classList.add('op-long');if(mark)node('small','op-unit',mark,dd);
  }
  const visual=node('div','op-optics',null,contents);visual.append(engraving());this.replaceChildren(section);
 }
}
if(!customElements.get('budget-optic'))customElements.define('budget-optic',BudgetOptic);
