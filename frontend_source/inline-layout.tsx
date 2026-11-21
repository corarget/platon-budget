import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,ChevronRight,EyeOff,X} from 'lucide-react';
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

function groupLabel(group:Group){
 return layoutScreens.flatMap<readonly [Group,string]>(screen=>screen.groups)
  .find(([id])=>id===group)?.[1]??'Настройка поля';
}

export function InlineLayoutProvider({editing,children}:{editing:boolean;children:ReactNode}){
 const [picker,setPicker]=useState<PickerState|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const [message,setMessage]=useState('');
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 useEffect(()=>{if(!editing)setPicker(null)},[editing]);
 useEffect(()=>{
  const sheet=dialog.current;
  if(!editing||!picker||!sheet)return;
  sheet.showModal();
  return ()=>sheet.close();
 },[editing,picker]);

 function openPicker(group:Group,id:string,available:string[]){
  setMessage('');
  setPicker({group,id,available});
 }
 function save(group:Group,layout:Layout){
  const next=readLayouts();
  next[group]=layout;
  const saved=saveLayouts(next);
  setMessage(saved?'':'Не удалось сохранить настройки экрана.');
  return saved;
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
  if(hidden.has(nextId)&&!canHide(group,id))return;
  if(!canMoveItem(group,id)||!canMoveItem(group,nextId))return;
  [order[from],order[to]]=[order[to],order[from]];
  if(hidden.delete(nextId))hidden.add(id);
  const currentSize=sizes[id],nextSize=sizes[nextId];
  if(nextSize===undefined)delete sizes[id];else sizes[id]=nextSize;
  if(currentSize===undefined)delete sizes[nextId];else sizes[nextId]=currentSize;
  if(save(group,{...layout,order,hidden:[...hidden],sizes}))setPicker(null);
 }
 function move(delta:number){
  if(!picker)return;
  const {group,id}=picker,layout=getLayout(group);
  const movable=layout.order.filter(item=>picker.available.includes(item)&&!layout.hidden.includes(item)&&canMoveItem(group,item));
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
  if(save(group,{...layout,hidden:[...new Set([...layout.hidden,id])]}))setPicker(null);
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
 const options=picker&&layout?layout.order.filter(id=>
  id!==picker.id&&picker.available.includes(id)&&canMoveItem(picker.group,picker.id)&&
  canMoveItem(picker.group,id)&&(!layout.hidden.includes(id)||canHide(picker.group,picker.id))):[];
 const visible=layout?layout.order.filter(id=>!layout.hidden.includes(id)):[];
 const movable=layout&&picker?layout.order.filter(id=>picker.available.includes(id)&&!layout.hidden.includes(id)&&canMoveItem(picker.group,id)):[];
 const position=picker&&movable?movable.indexOf(picker.id):-1;
 const currentSize=layout&&picker?(layout.sizes?.[picker.id]??'auto'):'auto';

 return <InlineLayoutContext.Provider value={value}>
  {children}
  {editing&&picker&&layout&&<dialog ref={dialog} className="inline-picker-sheet" aria-labelledby="inline-picker-title"
   onCancel={event=>{event.preventDefault();setPicker(null)}}
   onClick={event=>{if(event.target===event.currentTarget){
    const {left,right,top,bottom}=event.currentTarget.getBoundingClientRect();
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)setPicker(null);
   }}}>

    <div className="inline-picker-handle"/>
    <header className="inline-picker-heading">
     <div><span>{groupLabel(picker.group)}</span><h2 id="inline-picker-title">{label}</h2></div>
     <button type="button" className="inline-picker-close" aria-label="Закрыть" autoFocus onClick={()=>setPicker(null)}><X size={18}/></button>
    </header>
    {!!options.length&&<div className="inline-picker-options">
     <p className="inline-picker-options-label">Заменить на</p>
     {options.map(id=>{
      const optionLabel=groupItems.find(([key])=>key===id)?.[1]??id;
      const isHidden=layout.hidden.includes(id);
      return <button type="button" key={id} className="inline-picker-option" onClick={()=>replace(id)}>
       <span><b>{optionLabel}</b><small>{isHidden?'Скрыто · заменить текущее поле':'Поменять местами с этим полем'}</small></span>
       <ChevronRight size={17} aria-hidden="true"/>
      </button>;
     })}
    </div>}
    {picker.group==='overview'&&<div className="inline-picker-size">
     <span>Ширина на компьютере</span>
     <div>{sizeChoices.map(choice=><button type="button" key={choice.id} aria-pressed={currentSize===choice.id} onClick={()=>setSize(choice.id)}>{choice.label}</button>)}</div>
    </div>}
    {message&&<p className="inline-picker-error" role="alert">{message}</p>}
    <footer className="inline-picker-footer">
     <div className="inline-picker-position">
      <button type="button" disabled={position<=0} onClick={()=>move(-1)}><ArrowUp size={15}/> Выше</button>
      <button type="button" disabled={position<0||position>=movable.length-1} onClick={()=>move(1)}><ArrowDown size={15}/> Ниже</button>
     </div>
     <button type="button" className="inline-picker-hide" disabled={!canHide(picker.group,picker.id)||visible.length<=1} onClick={hide}><EyeOff size={15}/> Скрыть поле</button>
    </footer>
  </dialog>}
 </InlineLayoutContext.Provider>;
}

export function useInlineLayout(){return useContext(InlineLayoutContext)}
