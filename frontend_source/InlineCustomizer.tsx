import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Check,Plus,RotateCcw,SlidersHorizontal,X} from 'lucide-react';
import {
 getLayout,layoutEntries,layoutScreens,readLayouts,saveLayouts,subscribeLayouts,type Group,
} from './personalization';
import {
 isStatScreen,readStatLayouts,statIdFromWidget,statWidgetId,subscribeStatCards,writeStatCards,
 type StatCard,type StatScreen,type StatSource,
} from './stat-cards';
import {useInlineLayout} from './inline-layout';
import AppearanceSettings from './AppearanceSettings';
import StatDesigner,{StatTile} from './StatDesigner';

type Props={page:string;editing:boolean;onEditingChange:(value:boolean)=>void;children:ReactNode;statSource:StatSource};
type DesignContext={
 editing:boolean;begin:()=>void;finish:()=>void;add:()=>void;appearance:()=>void;edit:(id:string)=>void;
 cards:StatCard[];source:StatSource;page:string;
};
const ScreenCustomization=createContext<DesignContext|null>(null);
type Sheet={page:string;kind:'gallery'|'appearance';id?:string};

export function CustomizeScreenButton(){
 const editor=useContext(ScreenCustomization);
 if(!editor||editor.editing)return null;
 return <button type="button" className="customize-launch secondary" onClick={editor.begin}>
  <SlidersHorizontal size={16} aria-hidden="true"/> Настроить
 </button>;
}

export function WidgetToolbar(){
 const editor=useContext(ScreenCustomization);
 const {hiddenTitle,undo}=useInlineLayout();
 if(!editor?.editing)return null;
 return <div className="widget-toolbar">
  <div className="widget-toolbar-actions">
   <button type="button" className="secondary" onClick={editor.add}><Plus size={17} aria-hidden="true"/> Виджет</button>
   <button type="button" className="quiet" onClick={editor.appearance}>Оформление</button>
   <button type="button" className="primary widget-done" onClick={editor.finish}><Check size={16} aria-hidden="true"/> Готово</button>
  </div>
  {hiddenTitle?<div className="widget-undo" role="status"><span>Убран «{hiddenTitle}»</span>
   <button type="button" className="quiet" onClick={undo}><RotateCcw size={15} aria-hidden="true"/> Вернуть</button></div>:
   <p>Перетащи за ручку или нажми на виджет.</p>}
 </div>;
}

export function useBoardWidgets(page:StatScreen){
 const editor=useContext(ScreenCustomization);
 const extra:Record<string,ReactNode>={};
 if(editor?.page===page){
  for(const card of editor.cards){
   extra[statWidgetId(card.id)]=<StatTile card={card} source={editor.source}/>;
  }
 }
 return {extra,onSelect:(id:string)=>{
  const statId=statIdFromWidget(id);
  if(!editor||!statId)return false;
  editor.edit(statId);
  return true;
 }};
}

export default function InlineCustomizer({page,editing,onEditingChange,children,statSource}:Props){
 const [sheet,setSheet]=useState<Sheet|null>(null);
 const [layouts,setLayouts]=useState(readLayouts);
 const [statLayouts,setStatLayouts]=useState(readStatLayouts);
 const [error,setError]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const trigger=useRef<HTMLElement|null>(null);
 const open=sheet?.page===page;
 useEffect(()=>subscribeLayouts(()=>setLayouts(readLayouts())),[]);
 useEffect(()=>subscribeStatCards(()=>setStatLayouts(readStatLayouts())),[]);
 useEffect(()=>{setSheet(previous=>previous?.page===page?previous:null)},[page]);
 useEffect(()=>{
  const node=dialog.current;
  if(!open||!node)return;
  node.showModal();
  return ()=>{node.close();trigger.current?.focus()};
 },[open]);

 const screen=layoutScreens.find(item=>item.id===page);
 const statScreen=isStatScreen(page)?page:null;
 const cards=statScreen?statLayouts[statScreen]??[]:[];
 if(!screen)return children;
 const groups:[Group,string][]=[...screen.groups.map(([key,label])=>[key,label] as [Group,string]),['navigation','Меню']];
 const hidden=groups.flatMap(([key,label])=>getLayout(key,layouts).hidden.flatMap(id=>{
  const title=layoutEntries(key).find(([item])=>item===id)?.[1];
  return title?[{group:key,id,title,section:label}]:[];
 }));
 const openSheet=(kind:Sheet['kind'],id?:string)=>{
  trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setError('');
  setSheet({page,kind,id});
 };
 function restore(group:Group,id:string){
  const current=readLayouts(),layout=getLayout(group,current);
  if(saveLayouts({...current,[group]:{...layout,hidden:layout.hidden.filter(item=>item!==id)}}))setSheet(null);
  else setError('Виджет не удалось вернуть. Попробуй ещё раз.');
 }
 function saveCard(card:StatCard){
  if(!statScreen)return;
  const current=readStatLayouts()[statScreen]??[];
  const next=current.some(item=>item.id===card.id)?current.map(item=>item.id===card.id?card:item):[...current,card];
  if(writeStatCards(statScreen,next))setSheet(null);
  else setError('Виджет не сохранился. Попробуй ещё раз.');
 }
 const initial=sheet?.id?cards.find(card=>card.id===sheet.id):undefined;
 return <ScreenCustomization.Provider value={{
  page,editing,cards,source:statSource,begin:()=>onEditingChange(true),finish:()=>onEditingChange(false),
  add:()=>openSheet('gallery'),appearance:()=>openSheet('appearance'),edit:id=>openSheet('gallery',id),
 }}>
  {children}
  {open&&<dialog ref={dialog} className="customize-dialog widget-sheet" aria-labelledby="widget-sheet-title"
   onCancel={event=>{event.preventDefault();setSheet(null)}}
   onClick={event=>{
    if(event.target!==event.currentTarget)return;
    const {left,top,right,bottom}=event.currentTarget.getBoundingClientRect();
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)setSheet(null);
   }}>
   <header className="customize-heading">
    <h2 id="widget-sheet-title">{sheet.kind==='appearance'?'Оформление':initial?'Настроить виджет':'Добавить виджет'}</h2>
    <button type="button" className="quiet customize-close" autoFocus aria-label="Закрыть" onClick={()=>setSheet(null)}><X size={21}/></button>
   </header>
   <div className="customize-content">
    {sheet.kind==='appearance'?<AppearanceSettings embedded/>:
     <StatDesigner source={statSource} initial={initial} catalogEnabled={!!statScreen} hidden={hidden} onRestore={restore} onSave={saveCard}/>}
    {error&&<p className="customize-error" role="alert">{error}</p>}
   </div>
  </dialog>}
 </ScreenCustomization.Provider>;
}
