import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {Check,MousePointer2,RotateCcw,SlidersHorizontal,X} from 'lucide-react';
import {
 defaultLayout,getLayout,layoutScreens,readLayouts,saveLayouts,subscribeLayouts,
 type Group,type Layout,
} from './personalization';
import AppearanceSettings from './AppearanceSettings';
import WidgetList from './LayoutSettings';

type Tab='blocks'|'metrics'|'navigation'|'appearance';
type Props={page:string;editing:boolean;onEditingChange:(value:boolean)=>void;children:ReactNode};
const ScreenCustomization=createContext<{editing:boolean;activate:()=>void}|null>(null);
const tabLabels:Record<Tab,string>={blocks:'Блоки',metrics:'Показатели',navigation:'Меню',appearance:'Оформление'};

export function CustomizeScreenButton(){
 const customizer=useContext(ScreenCustomization);
 if(!customizer)return null;
 const Icon=customizer.editing?Check:SlidersHorizontal;
 return <button type="button" className={'customize-launch '+(customizer.editing?'primary':'secondary')}
  aria-haspopup={customizer.editing?undefined:'dialog'} onClick={customizer.activate}>
  <Icon size={17} aria-hidden="true"/>{customizer.editing?'Готово':'Настроить'}
 </button>;
}

export default function InlineCustomizer({page,editing,onEditingChange,children}:Props){
 const [open,setOpen]=useState(false);
 const [tab,setTab]=useState<Tab>('blocks');
 const [layouts,setLayouts]=useState(readLayouts);
 const [resetBackup,setResetBackup]=useState<Partial<Record<Group,Layout>>|null>(null);
 const [message,setMessage]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const openControl=useRef<HTMLElement|null>(null);

 useEffect(()=>subscribeLayouts(()=>setLayouts(readLayouts())),[]);
 useEffect(()=>{setOpen(false)},[page]);
 useEffect(()=>{
  const sheet=dialog.current;
  if(!open||!sheet)return;
  sheet.showModal();
  return ()=>{sheet.close();openControl.current?.focus()};
 },[open]);

 const screen=layoutScreens.find(item=>item.id===page);
 if(!screen)return children;
 const groups=screen.groups as readonly (readonly [Group,string])[];
 const selected=tab==='navigation'?[['navigation','Разделы']] as const:tab==='metrics'?groups.slice(1):groups.slice(0,1);
 const tabs:Tab[]=groups.length>1?['blocks','metrics','navigation','appearance']:['blocks','navigation','appearance'];

 function activate(){
  if(editing){onEditingChange(false);return}
  openControl.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  setTab('blocks');
  setResetBackup(null);
  setMessage('');
  setOpen(true);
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
  for(const [group] of selected){
   previous[group]=getLayout(group,current);
   next[group]=defaultLayout(group);
  }
  if(apply(next))setResetBackup(previous);
 }

 return <ScreenCustomization.Provider value={{editing,activate}}>
  {children}
  {open&&<dialog ref={dialog} className="customize-dialog" aria-labelledby="customize-title"
   onCancel={event=>{event.preventDefault();setOpen(false)}}
   onClick={event=>{
    if(event.target!==event.currentTarget)return;
    const {left,top,right,bottom}=event.currentTarget.getBoundingClientRect();
    if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)setOpen(false);
   }}>
   <header className="customize-heading">
    <div><h2 id="customize-title">Настроить экран</h2><p>{screen.label}</p></div>
    <button type="button" className="quiet customize-close" autoFocus aria-label="Закрыть" onClick={()=>setOpen(false)}><X size={21}/></button>
   </header>
   <div className="customize-tabs" role="group" aria-label="Раздел настройки">
    {tabs.map(item=><button type="button" key={item} aria-pressed={item===tab} onClick={()=>{setTab(item);setResetBackup(null);setMessage('')}}>{tabLabels[item]}</button>)}
   </div>
   <div className="customize-content">
    {tab==='appearance'?<AppearanceSettings embedded/>:<>
     <p className="customize-description">{tab==='metrics'?'Выбери показатели внутри карточек.': 'Выбери, что показывать. Порядок можно менять стрелками или перетаскиванием.'}</p>
     {selected.map(([group,title])=>tab==='metrics'
      ?<details className="customize-group" key={group}><summary>{title}</summary>
        <WidgetList group={group} layout={getLayout(group,layouts)} onChange={next=>{if(apply({[group]:next}))setResetBackup(null)}}/>
       </details>
      :<WidgetList key={group} group={group} layout={getLayout(group,layouts)} onChange={next=>{if(apply({[group]:next}))setResetBackup(null)}}/>)}
    </>}
    {message&&<p className="customize-error" role="alert">{message}</p>}
   </div>
   <footer className="customize-footer">
    {tab!=='appearance'&&(resetBackup
     ?<button type="button" className="quiet" onClick={()=>{if(apply(resetBackup))setResetBackup(null)}}><RotateCcw size={15}/> Вернуть настройки</button>
     :<button type="button" className="quiet" onClick={reset}><RotateCcw size={15}/> Сбросить</button>)}
    <div className="customize-footer-actions">
     {tab!=='appearance'&&<button type="button" className="secondary" onClick={()=>{setOpen(false);onEditingChange(true)}}><MousePointer2 size={16}/> Править на экране</button>}
     <button type="button" className="primary" onClick={()=>setOpen(false)}>Готово</button>
    </div>
   </footer>
  </dialog>}
 </ScreenCustomization.Provider>;
}
