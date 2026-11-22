import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowDown,ArrowUp,EyeOff,RotateCcw,X} from 'lucide-react';
import {
 canHide,canMoveItem,canResizeItem,getLayout,layoutEntries,layoutScreens,moveWidget,readLayouts,saveLayouts,subscribeLayouts,
 type CardSize,type Group,type Layout,
} from './personalization';
import {isWidgetGroup} from './personalization';
import {readAppearance,spacingScale} from './appearance';

type PickerState={group:Group;id:string;available:string[]};
type InlineLayoutContextValue={
 editing:boolean;
 openPicker:(group:Group,id:string,available:string[])=>void;
 hideWidget:(group:Group,id:string)=>void;
 undo:()=>void;
 hiddenTitle:string;
};
const InlineLayoutContext=createContext<InlineLayoutContextValue>({editing:false,openPicker:()=>{},hideWidget:()=>{},undo:()=>{},hiddenTitle:''});

const sizeChoices:{id:CardSize;label:string;percent:number}[]=[
 {id:'auto',label:'Авто',percent:50},
 {id:'quarter',label:'25%',percent:25},
 {id:'third',label:'33%',percent:33},
 {id:'half',label:'50%',percent:50},
 {id:'two-thirds',label:'67%',percent:67},
 {id:'three-quarters',label:'75%',percent:75},
 {id:'full',label:'100%',percent:100},
];
const heightLabels=['Обычная','Чуть выше','Средняя','Высокая','Очень высокая'];

function groupLabel(group:Group){
 return layoutScreens.flatMap<readonly [Group,string]>(screen=>screen.groups)
  .find(([id])=>id===group)?.[1]??'Блок на экране';
}

export function InlineLayoutProvider({editing,children}:{editing:boolean;children:ReactNode}){
 const [picker,setPicker]=useState<PickerState|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const [message,setMessage]=useState('');
 const [lastHidden,setLastHidden]=useState<{group:Group;id:string;title:string}|null>(null);
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 useEffect(()=>{if(!editing){setPicker(null);setLastHidden(null)}},[editing]);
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
  setMessage(saved?'':'Не получилось сохранить. Изменения остались прежними.');
  return saved;
 }
 function move(delta:number){
  if(!picker)return;
  const {group,id}=picker,layout=getLayout(group);
  const movable=layout.order.filter(item=>picker.available.includes(item)&&!layout.hidden.includes(item)&&canMoveItem(group,item));
  const target=movable[movable.indexOf(id)+delta];
  if(!target)return;
  const next=moveWidget(group,layout,picker.available,id,target);
  if(next!==layout)save(group,next);
 }
 function hideWidget(group:Group,id:string){
  if(!canHide(group,id))return;
  const layout=getLayout(group);
  if(layout.hidden.includes(id))return;
  if(save(group,{...layout,hidden:[...layout.hidden,id]})){
   setLastHidden({group,id,title:layoutEntries(group).find(([key])=>key===id)?.[1]??id});
   setPicker(null);
  }else if(!picker){
   window.dispatchEvent(new CustomEvent('platon-save-error',{detail:'Не получилось убрать блок.'}));
  }
 }
 function undo(){
  if(!lastHidden)return;
  const {group,id}=lastHidden,layout=getLayout(group);
  if(save(group,{...layout,hidden:layout.hidden.filter(item=>item!==id)}))setLastHidden(null);
 }
 function setSize(size:CardSize){
  if(!picker||!canResizeItem(picker.group,picker.id))return;
  const layout=getLayout(picker.group),sizes={...(layout.sizes||{})};
  if(size==='auto')delete sizes[picker.id];else sizes[picker.id]=size;
  save(picker.group,{...layout,sizes});
 }
 function setHeight(height:number){
  if(!picker||!isWidgetGroup(picker.group))return;
  const layout=getLayout(picker.group),heights={...(layout.heights||{})};
  if(height<=1)delete heights[picker.id];else heights[picker.id]=Math.min(5,Math.max(1,height));
  save(picker.group,{...layout,heights});
 }
 function setFontSize(size:number){
  if(!picker||!isWidgetGroup(picker.group))return;
  const layout=getLayout(picker.group),fontSizes={...(layout.fontSizes||{})};
  if(size===readAppearance().fontSize)delete fontSizes[picker.id];else fontSizes[picker.id]=size;
  save(picker.group,{...layout,fontSizes});
 }
 function setPadding(padding:number){
  if(!picker||!isWidgetGroup(picker.group))return;
  const layout=getLayout(picker.group),paddings={...(layout.paddings||{})};
  if(padding===readAppearance().spacing)delete paddings[picker.id];else paddings[picker.id]=padding;
  save(picker.group,{...layout,paddings});
 }
 function resetCard(){
  if(!picker||!isWidgetGroup(picker.group))return;
  const layout=getLayout(picker.group);
  const sizes={...(layout.sizes||{})},heights={...(layout.heights||{})};
  const fontSizes={...(layout.fontSizes||{})},paddings={...(layout.paddings||{})};
  delete sizes[picker.id];delete heights[picker.id];delete fontSizes[picker.id];delete paddings[picker.id];
  save(picker.group,{...layout,sizes,heights,fontSizes,paddings});
 }

 const value={editing,openPicker,hideWidget,undo,hiddenTitle:lastHidden&&getLayout(lastHidden.group).hidden.includes(lastHidden.id)?lastHidden.title:''};
 const layout=picker?getLayout(picker.group):null;
 const groupItems=picker?layoutEntries(picker.group):[];
 const label=picker?(groupItems.find(([key])=>key===picker.id)?.[1]??picker.id):'';
 const movable=layout&&picker?layout.order.filter(item=>picker.available.includes(item)&&!layout.hidden.includes(item)&&canMoveItem(picker.group,item)):[];
 const position=picker?movable.indexOf(picker.id):-1;
 const currentSize=layout&&picker?(layout.sizes?.[picker.id]??'auto'):'auto';
 const appearance=readAppearance();
 const defaultFontSize=appearance.fontSize;
 const defaultPadding=appearance.spacing;
 const currentFontSize=layout&&picker?(layout.fontSizes?.[picker.id]??defaultFontSize):defaultFontSize;
 const currentPadding=layout&&picker?(layout.paddings?.[picker.id]??defaultPadding):defaultPadding;
 const currentHeight=layout&&picker?(layout.heights?.[picker.id]??1):1;
 const previewWidth=sizeChoices.find(item=>item.id===currentSize)?.percent??50;
 const canEditAppearance=!!picker&&isWidgetGroup(picker.group);
 const canEditWidth=!!picker&&canResizeItem(picker.group,picker.id);
 const hasOverrides=!!(picker&&layout&&(layout.sizes?.[picker.id]||layout.heights?.[picker.id]||layout.fontSizes?.[picker.id]||layout.paddings?.[picker.id]));

 return <InlineLayoutContext.Provider value={value}>
  {children}
  {editing&&picker&&layout&&<dialog ref={dialog} className="inline-picker-sheet" aria-labelledby="inline-picker-title"
   onCancel={event=>{event.preventDefault();setPicker(null)}}
   onClick={event=>{
    if(event.target!==event.currentTarget)return;
    const {left,top,right,bottom}=event.currentTarget.getBoundingClientRect();
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)setPicker(null);
   }}>
   <div className="inline-picker-handle"/>
   <header className="inline-picker-heading">
    <div><span>НАСТРОЙКА ЭКРАНА</span><h2 id="inline-picker-title">{label}</h2>
     <p>Меняй параметры и сразу смотри результат.</p></div>
    <button type="button" className="inline-picker-close" aria-label="Закрыть" autoFocus onClick={()=>setPicker(null)}><X size={19}/></button>
   </header>

   <div className="inline-picker-content">
    {canEditAppearance&&<section className="inline-picker-preview" aria-live="polite">
     <div className="inline-picker-section-heading"><div><h3>Вот так будет выглядеть</h3><p>Предпросмотр меняется вместе с настройками</p></div></div>
     <div className="inline-picker-preview-stage">
      <div className="inline-picker-preview-card" style={{
       width:previewWidth+'%',fontSize:currentFontSize+'px',padding:currentPadding+'px',
       minHeight:(104+(currentHeight-1)*20)+'px',
      }}>
       <span>МОИ РАСХОДЫ</span><strong>Сумма из ваших данных</strong><small>За последние 7 дней</small>
       <i aria-hidden="true"/>
      </div>
     </div>
     <small className="inline-picker-preview-note">На телефоне карточки автоматически занимают всю ширину.</small>
    </section>}

    {canEditWidth&&<section className="inline-picker-section">
     <div className="inline-picker-section-heading"><div><h3>Ширина карточки</h3><p>Выбери, сколько места она займёт на компьютере</p></div></div>
     <div className="inline-picker-width-grid">
      {sizeChoices.map(choice=><button type="button" key={choice.id} className="inline-picker-width-choice"
       aria-pressed={currentSize===choice.id} onClick={()=>setSize(choice.id)}>
       <span className="inline-picker-width-track"><i style={{width:choice.percent+'%'}}/></span>
       <strong>{choice.label}</strong>
       <small>{choice.id==='auto'?'Стандартно':choice.id==='full'?'Вся строка':'Ширина'}</small>
      </button>)}
     </div>
    </section>}

    {canEditAppearance&&<section className="inline-picker-section">
     <div className="inline-picker-section-heading"><div><h3>Размер текста</h3><p>Сделай подписи и цифры удобными для чтения</p></div>
      <output>{currentFontSize} px</output></div>
     <label className="inline-picker-range">
      <span><small>Меньше</small><small>Больше</small></span>
      <input type="range" min={12} max={20} step={1} value={currentFontSize}
       aria-label="Размер текста карточки" aria-valuetext={currentFontSize+' пикселей'}
       onChange={event=>setFontSize(Number(event.target.value))}/>
     </label>
    </section>}

    {canEditAppearance&&<section className="inline-picker-section">
     <div className="inline-picker-section-heading"><div><h3>Внутренние отступы</h3><p>Сколько свободного места оставить внутри карточки</p></div>
      <output>{currentPadding} px</output></div>
     <label className="inline-picker-range">
      <span><small>Плотнее</small><small>Свободнее</small></span>
      <input type="range" min={0} max={spacingScale.length-1} step={1} value={spacingScale.reduce((best,value,index,all)=>Math.abs(value-currentPadding)<Math.abs(all[best]-currentPadding)?index:best,0)}
       aria-label="Внутренние отступы карточки"
       onChange={event=>setPadding(spacingScale[Number(event.target.value)])}/>
     </label>
    </section>}

    {canEditAppearance&&<section className="inline-picker-section">
     <div className="inline-picker-section-heading"><div><h3>Высота карточки</h3><p>Если внутри тесно, сделай карточку выше</p></div>
      <output>{heightLabels[currentHeight-1]}</output></div>
     <label className="inline-picker-range">
      <span><small>Обычная</small><small>Выше</small></span>
      <input type="range" min={1} max={5} step={1} value={currentHeight}
       aria-label="Высота карточки" onChange={event=>setHeight(Number(event.target.value))}/>
     </label>
    </section>}

    {position>=0&&movable.length>1&&<section className="inline-picker-section">
     <div className="inline-picker-section-heading"><div><h3>Положение</h3><p>Поставь карточку выше или ниже</p></div>
      <output>{position+1} из {movable.length}</output></div>
     <div className="inline-picker-position">
      <button type="button" disabled={position<=0} onClick={()=>move(-1)}><ArrowUp size={17}/> Выше</button>
      <button type="button" disabled={position>=movable.length-1} onClick={()=>move(1)}><ArrowDown size={17}/> Ниже</button>
     </div>
    </section>}

    {message&&<p className="inline-picker-error" role="alert">{message}</p>}
   </div>

   <footer className="inline-picker-footer">
    {canEditAppearance&&<button type="button" className="inline-picker-reset" disabled={!hasOverrides} onClick={resetCard}>
     <RotateCcw size={15}/> Вернуть как было
    </button>}
    <button type="button" className="inline-picker-hide" disabled={!canHide(picker.group,picker.id)}
     onClick={()=>hideWidget(picker.group,picker.id)}><EyeOff size={16}/> Убрать карточку</button>
   </footer>
  </dialog>}
 </InlineLayoutContext.Provider>;
}

export function useInlineLayout(){return useContext(InlineLayoutContext)}
