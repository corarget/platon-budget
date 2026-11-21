import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,Check,ChevronRight,EyeOff,X} from 'lucide-react';
import {
 canHide,canMoveItem,getLayout,layoutGroups,layoutScreens,readLayouts,saveLayouts,subscribeLayouts,visibleItems,
 type CardSize,type Group,type Layout,
} from './personalization';

type PickerState={group:Group;id:string;available:string[]};
type InlineLayoutContextValue={
 editing:boolean;
 openPicker:(group:Group,id:string,available:string[])=>void;
};
const InlineLayoutContext=createContext<InlineLayoutContextValue>({editing:false,openPicker:()=>{}});
const sizeChoices:{id:CardSize;label:string}[]=[
 {id:'auto',label:'Авто'},{id:'third',label:'1/3'},{id:'half',label:'1/2'},
 {id:'two-thirds',label:'2/3'},{id:'full',label:'На всю ширину'},
];

function groupLabel(group:Group){return layoutScreens.flatMap(screen=>screen.groups).find(([id])=>id===group)?.[1]??'Настройка поля'}

export function InlineLayoutProvider({editing,children}:{editing:boolean;children:ReactNode}){
 const [picker,setPicker]=useState<PickerState|null>(null);
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 useEffect(()=>{if(!editing)setPicker(null)},[editing]);
 useEffect(()=>{
  if(!picker)return;
  const closeOnEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')setPicker(null)};
  window.addEventListener('keydown',closeOnEscape);
  return ()=>window.removeEventListener('keydown',closeOnEscape);
 },[picker]);

 function openPicker(group:Group,id:string,available:string[]){
  setPicker({group,id,available});
 }
 function save(group:Group,layout:Layout){
  const next=readLayouts();
  next[group]=layout;
  saveLayouts(next);
 }
 function replace(nextId:string){
  if(!picker)return;
  const {group,id}=picker;
  if(nextId===id){setPicker(null);return}
  const layout=getLayout(group);
  const order=[...layout.order];
  const from=order.indexOf(id),to=order.indexOf(nextId);
  if(from<0||to<0)return;
  const hidden=new Set(layout.hidden);
  const sizes={...(layout.sizes||{})};
  if(hidden.has(nextId)){
   // Pull a hidden widget into this slot and move the displaced widget into the hidden list.
   order[from]=nextId;
   hidden.delete(nextId);
   hidden.add(id);
   if(sizes[id]!==undefined){sizes[nextId]=sizes[id];delete sizes[id]}
  }else{
   [order[from],order[to]]=[order[to],order[from]];
   hidden.delete(id);
   hidden.delete(nextId);
   const currentSize=sizes[id],nextSize=sizes[nextId];
   if(nextSize===undefined)delete sizes[id];else sizes[id]=nextSize;
   if(currentSize===undefined)delete sizes[nextId];else sizes[nextId]=currentSize;
  }
  save(group,{...layout,order,hidden:[...hidden],sizes});
  setPicker(null);
 }
 function move(delta:number){
  if(!picker)return;
  const {group,id}=picker,layout=getLayout(group);
  const movable=layout.order.filter(item=>!layout.hidden.includes(item)&&canMoveItem(group,item));
  const index=movable.indexOf(id),target=index+delta;
  if(index<0||target<0||target>=movable.length)return;
  const order=[...layout.order];
  const from=order.indexOf(id),to=order.indexOf(movable[target]);
  [order[from],order[to]]=[order[to],order[from]];
  save(group,{...layout,order});
 }
 function hide(){
  if(!picker)return;
  const {group,id}=picker,layout=getLayout(group);
  if(!canHide(group,id)||visibleItems(group).length<=1)return;
  save(group,{...layout,hidden:[...new Set([...layout.hidden,id])]});
  setPicker(null);
 }
 function setSize(size:CardSize){
  if(!picker||picker.group!=='overview')return;
  const layout=getLayout(picker.group);
  const sizes={...(layout.sizes||{})};
  if(size==='auto')delete sizes[picker.id];else sizes[picker.id]=size;
  save(picker.group,{...layout,sizes});
 }

 const value={editing,openPicker};
 const layout=picker?getLayout(picker.group):null;
 const groupItems=picker?layoutGroups[picker.group] as readonly (readonly [string,string])[]:[];
 const label=picker?(groupItems.find(([key])=>key===picker.id)?.[1]??picker.id):'';
 const options=picker?picker.available.filter(id=>groupItems.some(([key])=>key===id)):[];
 const visible=layout?layout.order.filter(id=>!layout.hidden.includes(id)):[];
 const movable=layout&&picker?layout.order.filter(id=>!layout.hidden.includes(id)&&canMoveItem(picker.group,id)):[];
 const position=picker&&movable?movable.indexOf(picker.id):-1;
 const currentSize=layout&&picker?(layout.sizes?.[picker.id]??'auto'):'auto';

 return <InlineLayoutContext.Provider value={value}>
  {children}
  {editing&&picker&&layout&&<div className="inline-picker-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setPicker(null)}}>
   <section className="inline-picker-sheet" role="dialog" aria-modal="true" aria-labelledby="inline-picker-title">
    <div className="inline-picker-handle"/>
    <header className="inline-picker-heading">
     <div><span>{groupLabel(picker.group)}</span><h2 id="inline-picker-title">{label}</h2><p>Выбери, что должно отображаться в этом поле</p></div>
     <button type="button" className="inline-picker-close" aria-label="Закрыть" onClick={()=>setPicker(null)}><X size={18}/></button>
    </header>
    <div className="inline-picker-options">
     {options.map(id=>{
      const optionLabel=groupItems.find(([key])=>key===id)?.[1]??id;
      const isCurrent=id===picker.id;
      const isHidden=layout.hidden.includes(id);
      return <button type="button" key={id} className={'inline-picker-option'+(isCurrent?' is-current':'')} aria-pressed={isCurrent} onClick={()=>replace(id)}>
       <span><b>{optionLabel}</b><small>{isCurrent?'Сейчас выбрано':isHidden?'Скрыто · заменить текущее поле':'Поменять местами с этим полем'}</small></span>
       {isCurrent?<Check size={17}/>:<ChevronRight size={17}/>}
      </button>;
     })}
     {!options.length&&<p className="inline-picker-empty">Для этого блока пока нет других вариантов.</p>}
    </div>
    {picker.group==='overview'&&<div className="inline-picker-size">
     <span>Ширина карточки</span>
     <div>{sizeChoices.map(choice=><button type="button" key={choice.id} aria-pressed={currentSize===choice.id} onClick={()=>setSize(choice.id)}>{choice.label}</button>)}</div>
    </div>}
    <footer className="inline-picker-footer">
     <div className="inline-picker-position">
      <button type="button" disabled={position<=0} onClick={()=>move(-1)}><ArrowUp size={15}/> Выше</button>
      <button type="button" disabled={position<0||position>=movable.length-1} onClick={()=>move(1)}><ArrowDown size={15}/> Ниже</button>
     </div>
     <button type="button" className="inline-picker-hide" disabled={!canHide(picker.group,picker.id)||visible.length<=1} onClick={hide}><EyeOff size={15}/> Скрыть поле</button>
    </footer>
   </section>
  </div>}
 </InlineLayoutContext.Provider>;
}

export function useInlineLayout(){return useContext(InlineLayoutContext)}
