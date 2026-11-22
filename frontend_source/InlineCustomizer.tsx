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
import StatDesigner,{StatTile} from './StatDesigner';
import {settingsHref} from './tracker-route';

type Props={page:string;editing:boolean;onEditingChange:(value:boolean)=>void;children:ReactNode;statSource:StatSource;onAppearance?:()=>void};
type DesignContext={
 editing:boolean;begin:()=>void;finish:()=>void;add:()=>void;appearance:()=>void;edit:(id:string)=>void;
 cards:StatCard[];source:StatSource;page:string;
};
const ScreenCustomization=createContext<DesignContext|null>(null);
type Sheet={page:string;id?:string};

export function CustomizeScreenButton({label='Настроить экран'}:{label?:string}={}){
 const editor=useContext(ScreenCustomization);
 if(!editor||editor.editing)return null;
 return <button type="button" className="customize-launch secondary" onClick={editor.begin}>
  <SlidersHorizontal size={16} aria-hidden="true"/> {label}
 </button>;
}

export function WidgetToolbar(){
 const editor=useContext(ScreenCustomization);
 const {hiddenTitle,undo}=useInlineLayout();
 if(!editor?.editing)return null;
 return <div className="widget-toolbar">
  <div className="widget-toolbar-copy">
   <span className="widget-toolbar-kicker">НАСТРОЙКА ЭКРАНА</span>
   <strong>Выбери карточку, которую хочешь изменить</strong>
   <p>Нажми на карточку или на кнопку «Настроить». Размер, текст и отступы откроются в отдельном окне.</p>
  </div>
  <div className="widget-toolbar-actions">
   <button type="button" className="secondary" onClick={editor.add}><Plus size={17} aria-hidden="true"/> Добавить блок</button>
   <button type="button" className="quiet" onClick={editor.appearance}>Общий дизайн</button>
   <button type="button" className="primary widget-done" onClick={editor.finish}><Check size={16} aria-hidden="true"/> Готово</button>
  </div>
  {hiddenTitle&&<div className="widget-undo" role="status"><span>Скрыта карточка «{hiddenTitle}»</span>
   <button type="button" className="quiet" onClick={undo}><RotateCcw size={15} aria-hidden="true"/> Вернуть</button></div>}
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

export default function InlineCustomizer({page,editing,onEditingChange,children,statSource,onAppearance}:Props){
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
 const groups:[Group,string][]=screen.groups.map(([key,label]):[Group,string]=>[key,label]);
 if(page!=='settings')groups.push(['navigation','Меню']);
 const hidden=groups.flatMap(([key,label])=>getLayout(key,layouts).hidden.flatMap(id=>{
  const title=layoutEntries(key).find(([item])=>item===id)?.[1];
  return title?[{group:key,id,title,section:label}]:[];
 }));
 const openSheet=(id?:string)=>{
  trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setError('');
  setSheet({page,id});
 };
 function restore(group:Group,id:string){
  const current=readLayouts(),layout=getLayout(group,current);
  if(saveLayouts({...current,[group]:{...layout,hidden:layout.hidden.filter(item=>item!==id)}}))setSheet(null);
  else setError('Не получилось вернуть блок. Попробуй ещё раз.');
 }
 function saveCard(card:StatCard){
  if(!statScreen)return;
  const current=readStatLayouts()[statScreen]??[];
  const next=current.some(item=>item.id===card.id)?current.map(item=>item.id===card.id?card:item):[...current,card];
  if(writeStatCards(statScreen,next))setSheet(null);
  else setError('Не получилось сохранить блок. Попробуй ещё раз.');
 }
 const initial=sheet?.id?cards.find(card=>card.id===sheet.id):undefined;
 return <ScreenCustomization.Provider value={{
  page,editing,cards,source:statSource,begin:()=>onEditingChange(true),finish:()=>onEditingChange(false),
  add:()=>openSheet(),appearance:()=>{
   onEditingChange(false);
   if(onAppearance)onAppearance();
   else location.hash=settingsHref('appearance');
  },edit:openSheet,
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
    <div><span className="customize-kicker">{initial?'ИЗМЕНЕНИЕ БЛОКА':'НАСТРОЙКА ЭКРАНА'}</span>
     <h2 id="widget-sheet-title">{initial?'Настроить блок':'Добавить блок'}</h2></div>
    <button type="button" className="quiet customize-close" autoFocus aria-label="Закрыть" onClick={()=>setSheet(null)}><X size={21}/></button>
   </header>
   <div className="customize-content">
    <StatDesigner key={sheet?.id??'new-widget'} source={statSource} initial={initial} catalogEnabled={!!statScreen}
     hidden={hidden} onRestore={restore} onSave={saveCard}/>
    {error&&<p className="customize-error" role="alert">{error}</p>}
   </div>
  </dialog>}
 </ScreenCustomization.Provider>;
}
