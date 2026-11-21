import {useEffect,useState,type CSSProperties} from 'react';
import {Check,Eye,Monitor,Moon,Palette,RotateCcw,SlidersHorizontal,Sun,X} from 'lucide-react';
import {
 defaultLayout,getLayout,layoutGroups,layoutScreens,readLayouts,saveLayouts,subscribeLayouts,
 type Group,
} from './personalization';
import {accents,readAppearance,saveAppearance,type Appearance,type ThemeMode} from './appearance';

type Props={page:string;editing:boolean;onEditingChange:(value:boolean)=>void};
type Panel='hidden'|'appearance'|null;

const modes:{id:ThemeMode;label:string;Icon:typeof Sun}[]=[
 {id:'light',label:'Светлая',Icon:Sun},
 {id:'dark',label:'Тёмная',Icon:Moon},
 {id:'system',label:'Системная',Icon:Monitor},
];

export default function InlineCustomizer({page,editing,onEditingChange}:Props){
 const [panel,setPanel]=useState<Panel>(null);
 const [appearance,setAppearance]=useState(readAppearance);
 const [message,setMessage]=useState('');
 const [,refresh]=useState(0);
 useEffect(()=>subscribeLayouts(()=>refresh(value=>value+1)),[]);
 useEffect(()=>{
  setPanel(null);
  setMessage('');
 },[page]);

 const screen=layoutScreens.find(item=>item.id===page);
 if(!screen)return null;
 const groups:[Group,string][]=[['navigation','Главное меню'],...screen.groups.map(([group,title])=>[group,title] as [Group,string])];
 const hidden=groups.flatMap(([group,title])=>{
  const layout=getLayout(group);
  return layout.hidden.map(id=>({group,id,groupTitle:title,label:layoutGroups[group].find(([key])=>key===id)?.[1]??id}));
 });

 function restore(group:Group,id:string){
  const layout=getLayout(group);
  setMessage(saveLayouts({...readLayouts(),[group]:{...layout,hidden:layout.hidden.filter(item=>item!==id)}})?'':'Не удалось сохранить настройки экрана.');
 }
 function resetScreen(){
  if(!window.confirm('Сбросить расположение и видимость блоков этого экрана?'))return;
  const next=readLayouts();
  for(const [group] of screen.groups)next[group]=defaultLayout(group);
  if(saveLayouts(next))setPanel(null);
  else setMessage('Не удалось сохранить настройки экрана.');
 }
 function updateAppearance(next:Appearance){
  setAppearance(next);
  setMessage(saveAppearance(next)?'':'Не удалось сохранить оформление в этом браузере.');
 }
 function choice<K extends keyof Appearance>(key:K,options:readonly Appearance[K][] ,labels:readonly string[]){
  return <div className="inline-appearance-row">
   <span>{({corners:'Скругление',textSize:'Размер текста',font:'Шрифт',motion:'Анимация',navigation:'Навигация'} as Record<string,string>)[String(key)]}</span>
   <div className="inline-segments">
    {options.map((value,index)=><button type="button" key={String(value)} aria-pressed={appearance[key]===value}
     onClick={()=>updateAppearance({...appearance,[key]:value})}>{labels[index]}</button>)}
   </div>
  </div>;
 }

 return <section className={'inline-customizer'+(editing?' is-editing':'')} aria-label="Настройка текущего экрана">
  <div className="inline-customizer-topline">
   <div className="inline-customizer-caption">
    <span className="inline-customizer-dot"/>
    <span>{editing?'Редактирование экрана':'Персонализация'}</span>
   </div>
   {!editing
    ?<button type="button" className="inline-edit-launch" onClick={()=>onEditingChange(true)}>
      <SlidersHorizontal size={16}/> Настроить экран
     </button>
    :<div className="inline-customizer-actions">
      <button type="button" className={panel==='hidden'?'is-active':''} onClick={()=>setPanel(panel==='hidden'?null:'hidden')}>
       <Eye size={15}/> Скрыто <span>{hidden.length}</span>
      </button>
      <button type="button" className={panel==='appearance'?'is-active':''} onClick={()=>setPanel(panel==='appearance'?null:'appearance')}>
       <Palette size={15}/> Вид
      </button>
      <button type="button" className="inline-reset" onClick={resetScreen}><RotateCcw size={14}/> Сбросить</button>
      <button type="button" className="inline-done" onClick={()=>{setPanel(null);onEditingChange(false)}}><Check size={15}/> Готово</button>
     </div>}
  </div>
  {editing&&<p className="inline-customizer-hint">Нажми на карточку или показатель, чтобы открыть варианты замены и расположения.</p>}
  {editing&&panel==='hidden'&&<div className="inline-customizer-panel">
   <div className="inline-customizer-panel-heading"><strong>Скрытые элементы</strong><button type="button" aria-label="Закрыть" onClick={()=>setPanel(null)}><X size={16}/></button></div>
   {hidden.length
    ?<div className="inline-hidden-list">{hidden.map(item=><div className="inline-hidden-item" key={item.group+':'+item.id}>
      <span><small>{item.groupTitle}</small><b>{item.label}</b></span>
      <button type="button" onClick={()=>restore(item.group,item.id)}><Eye size={14}/> Показать</button>
     </div>)}</div>
    :<p className="inline-customizer-empty">Здесь появятся блоки, которые ты скроешь.</p>}
  </div>}
  {editing&&panel==='appearance'&&<div className="inline-customizer-panel">
   <div className="inline-customizer-panel-heading"><strong>Внешний вид</strong><button type="button" aria-label="Закрыть" onClick={()=>setPanel(null)}><X size={16}/></button></div>
   <div className="inline-appearance-row">
    <span>Тема</span><div className="inline-segments">
     {modes.map(({id,label,Icon})=><button type="button" key={id} aria-pressed={appearance.mode===id} onClick={()=>updateAppearance({...appearance,mode:id})}><Icon size={14}/>{label}</button>)}
     <button type="button" aria-pressed={appearance.mode==='dark'&&appearance.accent==='rose'} onClick={()=>updateAppearance({...appearance,mode:'dark',accent:'rose'})}>Сливовая</button>
    </div>
   </div>
   <div className="inline-appearance-row">
    <span>Акцентный цвет</span><div className="inline-swatches">
     {accents.map(({id,title,color})=><button type="button" key={id} title={title} aria-label={title} aria-pressed={appearance.accent===id}
      style={{'--swatch':color} as CSSProperties} onClick={()=>updateAppearance({...appearance,accent:id})}/>)}
     <label className="inline-custom-swatch" title="Свой цвет"><input type="color" aria-label="Свой акцентный цвет" value={appearance.custom}
      onChange={event=>updateAppearance({...appearance,accent:'custom',custom:event.target.value})}/></label>
    </div>
   </div>
   <div className="inline-appearance-row">
    <span>Плотность</span><div className="inline-segments">
     {(['compact','comfortable','spacious'] as const).map((id,index)=><button type="button" key={id} aria-pressed={appearance.density===id}
      onClick={()=>updateAppearance({...appearance,density:id})}>{['Компактно','Обычно','Свободно'][index]}</button>)}
    </div>
   </div>
   <div className="inline-appearance-row">
    <span>Ширина контента</span><div className="inline-segments">
     {(['narrow','standard','wide'] as const).map((id,index)=><button type="button" key={id} aria-pressed={appearance.width===id}
      onClick={()=>updateAppearance({...appearance,width:id})}>{['Уже','Стандарт','Шире'][index]}</button>)}
    </div>
   </div>
   {choice('corners',['square','soft','rounded'],['Острые','Мягкие','Круглые'])}
   {choice('textSize',['normal','large'],['Обычный','Крупнее'])}
   {choice('font',['system','serif','mono'],['Системный','С засечками','Моно'])}
   {choice('motion',['full','reduced'],['Полная','Сниженная'])}
   {choice('navigation',['full','compact'],['Полная','Компактная'])}
  </div>}
  {message&&<p className="inline-customizer-message" role="status">{message}</p>}
 </section>;
}
