import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Check,MousePointer2,RotateCcw,Search,SlidersHorizontal,X} from 'lucide-react';
import {
 defaultLayout,getLayout,layoutGroups,layoutScreens,readLayouts,saveLayouts,subscribeLayouts,
 type Group,type Layout,
} from './personalization';
import {isStatScreen,readStatLayouts,subscribeStatCards,writeStatCards,type StatCard,type StatSource} from './stat-cards';
import AppearanceSettings from './AppearanceSettings';
import WidgetList from './LayoutSettings';
import StatDesigner,{SavedStats} from './StatDesigner';

type Tab='stats'|'blocks'|'navigation'|'appearance';
type Props={page:string;editing:boolean;onEditingChange:(value:boolean)=>void;children:ReactNode;statSource:StatSource};
type DesignContext={editing:boolean;activate:()=>void;openStats:(id?:string)=>void;cards:StatCard[];source:StatSource};
const ScreenCustomization=createContext<DesignContext|null>(null);
const tabLabels:Record<Tab,string>={stats:'Показатели',blocks:'Блоки экрана',navigation:'Меню',appearance:'Оформление'};

export function CustomizeScreenButton(){
 const customizer=useContext(ScreenCustomization);
 if(!customizer)return null;
 const Icon=customizer.editing?Check:SlidersHorizontal;
 return <button type="button" className={'customize-launch '+(customizer.editing?'primary':'secondary')}
  aria-haspopup={customizer.editing?undefined:'dialog'} onClick={customizer.activate}>
  <Icon size={17} aria-hidden="true"/>{customizer.editing?'Готово':'Настроить'}
 </button>;
}

export function ScreenStats(){
 const editor=useContext(ScreenCustomization);
 if(!editor)return null;
 return <SavedStats cards={editor.cards} source={editor.source} edit={editor.openStats}/>;
}

export default function InlineCustomizer({page,editing,onEditingChange,children,statSource}:Props){
 const [openedOn,setOpenedOn]=useState<string|null>(null);
 const open=openedOn===page;
 const [tab,setTab]=useState<Tab>('blocks');
 const [layouts,setLayouts]=useState(readLayouts);
 const [statLayouts,setStatLayouts]=useState(readStatLayouts);
 const [initialId,setInitialId]=useState<string>();
 const [area,setArea]=useState<Group>();
 const [search,setSearch]=useState('');
 const [resetBackup,setResetBackup]=useState<Partial<Record<Group,Layout>>|null>(null);
 const [message,setMessage]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const openControl=useRef<HTMLElement|null>(null);

 useEffect(()=>subscribeLayouts(()=>setLayouts(readLayouts())),[]);
 useEffect(()=>subscribeStatCards(()=>setStatLayouts(readStatLayouts())),[]);
 useEffect(()=>{setOpenedOn(previous=>previous===page?previous:null)},[page]);
 useEffect(()=>{
  const sheet=dialog.current;
  if(!open||!sheet)return;
  sheet.showModal();
  return ()=>{sheet.close();openControl.current?.focus()};
 },[open]);

 const screen=layoutScreens.find(item=>item.id===page);
 if(!screen)return children;
 const statScreen=isStatScreen(page)?page:null;
 const cards=statScreen?statLayouts[statScreen]??[]:[];
 const groups=screen.groups as readonly (readonly [Group,string])[];
 const tabGroups=tab==='navigation'?[['navigation','Разделы меню']] as const:groups;
 const selectedArea=area&&tabGroups.some(([group])=>group===area)?area:tabGroups[0][0];
 const term=search.trim().toLocaleLowerCase('ru');
 const selected=tabGroups.filter(([group,label])=>term?
  label.toLocaleLowerCase('ru').includes(term)||layoutGroups[group].some(([,name])=>name.toLocaleLowerCase('ru').includes(term)):
  group===selectedArea);
 const tabs:Tab[]=statScreen?['stats','blocks','navigation','appearance']:['blocks','navigation','appearance'];

 function pickTab(next:Tab){
  setTab(next);
  setArea(undefined);
  setSearch('');
  setResetBackup(null);
  setMessage('');
 }
 function openEditor(next:Tab,id?:string){
  openControl.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  pickTab(next);
  setInitialId(id);
  setOpenedOn(page);
 }
 function activate(){
  if(editing){onEditingChange(false);return}
  openEditor(statScreen?'stats':'blocks');
 }
 function openStats(id?:string){
  onEditingChange(false);
  openEditor('stats',id);
 }
 function storeStats(next:StatCard[]){
  const saved=statScreen!==null&&writeStatCards(statScreen,next);
  setMessage(saved?'':'Показатели не сохранились в этом браузере.');
  return saved;
 }
 function apply(changes:Partial<Record<Group,Layout>>){
  const saved=saveLayouts({...readLayouts(),...changes});
  setMessage(saved?'':'Настройки не сохранились. Попробуй ещё раз.');
  return saved;
 }

 function reset(){
  const current=readLayouts();
  const previous:Partial<Record<Group,Layout>>={};
  const next:Partial<Record<Group,Layout>>={};
  const groupsToReset=tabGroups.filter(([group])=>group===selectedArea);
  for(const [group] of groupsToReset){
   previous[group]=getLayout(group,current);
   next[group]=defaultLayout(group);
  }
  if(apply(next))setResetBackup(previous);
 }

 const showLayouts=tab==='blocks'||tab==='navigation';
 return <ScreenCustomization.Provider value={{editing,activate,openStats,cards,source:statSource}}>
  {children}
  {open&&<dialog ref={dialog} className={'customize-dialog design-dialog'+(tab==='stats'?' metrics-dialog':'')} aria-labelledby="customize-title"
   onCancel={event=>{event.preventDefault();setOpenedOn(null)}}
   onClick={event=>{
    if(event.target!==event.currentTarget)return;
    const {left,top,right,bottom}=event.currentTarget.getBoundingClientRect();
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)setOpenedOn(null);
   }}>
   <header className="customize-heading">
    <div><h2 id="customize-title">Настроить экран</h2><p>{screen.label}</p></div>
    <button type="button" className="quiet customize-close" autoFocus aria-label="Закрыть" onClick={()=>setOpenedOn(null)}><X size={21}/></button>
   </header>
   <div className="customize-tabs" role="group" aria-label="Раздел настройки">
    {tabs.map(item=><button type="button" key={item} aria-pressed={item===tab} onClick={()=>{pickTab(item);setInitialId(undefined)}}>{tabLabels[item]}</button>)}
   </div>
   <div className="customize-content">
    {tab==='appearance'&&<AppearanceSettings embedded/>}
    {tab==='stats'&&statScreen&&<StatDesigner cards={cards} source={statSource} initialId={initialId} screen={screen.label} onChange={storeStats}/>}
    {showLayouts&&<>
     <div className="layout-filters">
      {tab==='blocks'&&<label>Раздел экрана<select value={selectedArea} onChange={event=>{setArea(event.target.value as Group);setSearch('');setResetBackup(null)}}>
       {tabGroups.map(([group,title])=><option key={group} value={group}>{title}</option>)}
      </select></label>}
      <label>Поиск<span className="stat-search"><Search size={17} aria-hidden="true"/><input type="search" value={search}
       placeholder="Найти блок или поле…" onChange={event=>setSearch(event.target.value)}/></span></label>
     </div>
     {selected.length?selected.map(([group,title])=><section className="layout-results" key={group}>
      {term&&<h3>{title}</h3>}
      <WidgetList group={group} layout={getLayout(group,layouts)}
       filter={term&&!title.toLocaleLowerCase('ru').includes(term)?term:undefined}
       onChange={next=>{if(apply({[group]:next}))setResetBackup(null)}}/>
     </section>):<p className="stat-empty">Ничего не нашлось.</p>}
    </>}
    {message&&<p className="customize-error" role="alert">{message}</p>}
   </div>
   <footer className="customize-footer">
    {showLayouts&&(resetBackup
     ?<button type="button" className="quiet" onClick={()=>{if(apply(resetBackup))setResetBackup(null)}}><RotateCcw size={15}/> Отменить сброс</button>
     :<button type="button" className="quiet" onClick={reset} disabled={!!term}><RotateCcw size={15}/> Сбросить раздел</button>)}
    <div className="customize-footer-actions">
     {showLayouts&&<button type="button" className="secondary" onClick={()=>{setOpenedOn(null);onEditingChange(true)}}><MousePointer2 size={16}/> Править на экране</button>}
     <button type="button" className="secondary" onClick={()=>setOpenedOn(null)}>{tab==='stats'?'Закрыть':'Готово'}</button>
    </div>
   </footer>
  </dialog>}
 </ScreenCustomization.Provider>;
}
