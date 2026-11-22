type AuditIssue={type:'font-size'|'contrast';element:string;value:string;ratio?:number;required?:number};
function parseColor(value:string):[number,number,number]|null{
 const match=value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
 if(match)return [Number(match[1]),Number(match[2]),Number(match[3])];
 const hex=value.match(/^#([\da-f]{6})$/i);
 if(hex)return [0,2,4].map(i=>parseInt(hex[1].slice(i,i+2),16)) as [number,number,number];
 return null;
}
function luminance(rgb:[number,number,number]){
 const values=rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
 return values[0]*.2126+values[1]*.7152+values[2]*.0722;
}
function ratio(a:[number,number,number],b:[number,number,number]){
 const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
function backgroundOf(element:Element):[number,number,number]|null{
 let current:Element|null=element;
 while(current){
  const color=parseColor(getComputedStyle(current).backgroundColor);
  if(color&&getComputedStyle(current).backgroundColor!=='rgba(0, 0, 0, 0)')return color;
  current=current.parentElement;
 }
 return parseColor(getComputedStyle(document.documentElement).backgroundColor);
}
export function auditDesignSystem(){
 const issues:AuditIssue[]=[];
 const root=getComputedStyle(document.documentElement);
 const primary=parseColor(root.getPropertyValue('--text-primary').trim());
 const secondary=parseColor(root.getPropertyValue('--text-secondary').trim());
 const disabled=parseColor(root.getPropertyValue('--text-disabled').trim());
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 const seen=new Set<string>();
 while(walker.nextNode()){
  const node=walker.currentNode;
  if(!node.textContent?.trim()||!node.parentElement)continue;
  const element=node.parentElement,style=getComputedStyle(element);
  if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)continue;
  const size=parseFloat(style.fontSize);
  seen.add(style.fontSize);
  if(size<12)issues.push({type:'font-size',element:element.tagName.toLowerCase()+(element.className&&typeof element.className==='string'?'.'+element.className.split(' ').filter(Boolean).join('.'):''),value:style.fontSize});
  const foreground=parseColor(style.color),background=backgroundOf(element);
  if(!foreground||!background)continue;
  const current=style.color;
  const isPrimary=primary&&foreground.every((value,index)=>value===primary[index]);
  const isSecondary=secondary&&foreground.every((value,index)=>value===secondary[index]);
  const isDisabled=disabled&&foreground.every((value,index)=>value===disabled[index]);
  const required=isPrimary?12:isSecondary?7:isDisabled?4.5:4.5;
  const actual=ratio(foreground,background);
  if(actual<required)issues.push({type:'contrast',element:element.tagName.toLowerCase(),value:current,ratio:Number(actual.toFixed(2)),required});
 }
 return {ok:issues.length===0,uniqueFontSizes:[...seen].sort((a,b)=>parseFloat(a)-parseFloat(b)),issues};
}
