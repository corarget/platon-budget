import {useEffect,useState} from 'react';
import {ArrowDown,ArrowUp,Eye,EyeOff,GripVertical,Plus,RotateCcw} from 'lucide-react';
import {
 adjacentMovable,canHide,canMoveItem,canResizeItem,defaultLayout,getLayout,isWidgetGroup,layoutEntries,layoutScreens,
 moveWidget,readLayouts,saveLayouts,subscribeLayouts,type CardSize,type Group,type LayoutScreen,
} from './personalization';
import {readAppearance,spacingScale} from './appearance';
import {isStatScreen,readStatLayouts,statIdFromWidget,subscribeStatCards,writeStatCards,type StatCard,type StatSource} from './stat-cards';
import StatDesigner from './StatDesigner';

const mainGroup:Partial<Record<LayoutScreen,Group>>={
 overview:'overview',hours:'hoursEntry',money:'moneyEntry',analytics:'analytics',planning:'planning',shopping:'shopping',navigation:'navigation',settings:'settings',
};
const names:Partial<Record<Group,string>>={moneyEntry:'Запись расходов',moneyReport:'Статистика расходов',hoursEntry:'Запись часов',hoursReport:'Статистика часов'};
const sizes:{id:CardSize;label:string}[]=[
 {id:'auto',label:'Авто'},{id:'quarter',label:'25%'},{id:'third',label:'33%'},{id:'half',label:'50%'},
 {id:'two-thirds',label:'67%'},{id:'three-quarters',label:'75%'},{id:'full',label:'100%'},
];
const fontSizes=Array.from({length:9},(_,index)=>index+12);
const paddingValues=[...spacingScale];
const heights=[
 {value:1,label:'Обычная'},{value:2,label:'Чуть выше'},{value:3,label:'Средняя'},
 {value:4,label:'Высокая'},{value:5,label:'Очень высокая'},
];

export default function ScreenLayoutSettings({source}:{source:StatSource}){
 const [screen,setScreen]=useState<LayoutScreen>('overview');
 const [group,setGroup]=useState<Group>('overview');
 const [layouts,setLayouts]=useState(readLayouts);
 const [cards,setCards]=useState(readStatLayouts);
 const [editor,setEditor]=useState<StatCard|null|undefined>();
 const [dragged,setDragged]=useState<string|null>(null);
 const [message,setMessage]=useState('');
 useEffect(()=>subscribeLayouts(()=>setLayouts(readLayouts())),[]);
 useEffect(()=>subscribeStatCards(()=>setCards(readStatLayouts())),[]);
 const selected=layoutScreens.find(item=>item.id===screen)!;
 const layout=getLayout(group,layouts);
 const entries=layoutEntries(group);
 const ordered=layout.order.filter(id=>entries.some(([key])=>key===id));
 const visible=ordered.filter(id=>!layout.hidden.includes(id));
 const hidden=ordered.filter(id=>layout.hidden.includes(id));
 const save=(next:ReturnType<typeof getLayout>)=>{
  if(!saveLayouts({...readLayouts(),[group]:next}))setMessage('Не удалось сохранить расположение.');
  else setMessage('Сохранено');
 };
 function selectScreen(id:LayoutScreen){setScreen(id);setGroup(mainGroup[id]??layoutScreens.find(item=>item.id===id)!.groups[0][0]);setEditor(undefined);setMessage('')}
 function toggle(id:string){
  if(layout.hidden.includes(id))save({...layout,hidden:layout.hidden.filter(item=>item!==id)});
  else if(canHide(group,id))save({...layout,hidden:[...layout.hidden,id]});
 }
 function reorder(id:string,target:string){if(canMoveItem(group,id)&&canMoveItem(group,target))save(moveWidget(group,layout,visible,id,target))}
 function size(id:string,value:CardSize){const values={...layout.sizes};if(value==='auto')delete values[id];else values[id]=value;save({...layout,sizes:values})}
 function appearance(id:string,field:'fontSizes'|'paddings'|'heights',value:number){
  const values={...layout[field]};
  if(value===(field==='fontSizes'?readAppearance().fontSize:field==='paddings'?readAppearance().spacing:1))delete values[id];
  else values[id]=value;
  save({...layout,[field]:values});
 }
 function saveCard(card:StatCard){
  if(!isStatScreen(screen))return;
  const existing=readStatLayouts()[screen]??[];
  if(writeStatCards(screen,existing.some(item=>item.id===card.id)?existing.map(item=>item.id===card.id?card:item):[...existing,card]))setEditor(undefined);
  else setMessage('Не удалось сохранить показатель.');
 }
 const render=(id:string,isHidden=false)=>{
  const title=entries.find(([key])=>key===id)?.[1]??id;
  const above=adjacentMovable(group,visible,id,'up');
  const below=adjacentMovable(group,visible,id,'down');
  const statId=statIdFromWidget(id);
  const statCard=isStatScreen(screen)?cards[screen]?.find(card=>card.id===statId):undefined;
  return <li key={id} className={'screen-layout-item'+(isHidden?' is-hidden':'')}
   draggable={!isHidden&&canMoveItem(group,id)}
   onDragStart={event=>{setDragged(id);event.dataTransfer.effectAllowed='move'}}
   onDragEnd={()=>setDragged(null)}
   onDragOver={event=>{if(dragged&&!isHidden&&dragged!==id)event.preventDefault()}}
   onDrop={event=>{event.preventDefault();if(dragged)reorder(dragged,id);setDragged(null)}}>
   <div className="screen-layout-row">
    <GripVertical size={18} aria-hidden="true" className="screen-layout-grip"/>
    <strong>{title}</strong>
    <div className="screen-layout-actions">
     {!isHidden&&canMoveItem(group,id)&&<>
      <button type="button" aria-label={'Выше: '+title} disabled={!above} onClick={()=>{if(above)reorder(id,above)}}><ArrowUp size={17}/></button>
      <button type="button" aria-label={'Ниже: '+title} disabled={!below} onClick={()=>{if(below)reorder(id,below)}}><ArrowDown size={17}/></button>
     </>}
     <button type="button" aria-label={(isHidden?'Показать: ':'Скрыть: ')+title} disabled={!isHidden&&!canHide(group,id)} onClick={()=>toggle(id)}>{isHidden?<Eye size={17}/>:<EyeOff size={17}/>}</button>
    </div>
   </div>
   {!isHidden&&<div className="screen-layout-options">
    {canResizeItem(group,id)&&<label>Ширина<select value={layout.sizes?.[id]??'auto'} onChange={event=>size(id,event.target.value as CardSize)}>{sizes.map(item=><option value={item.id} key={item.id}>{item.label}</option>)}</select></label>}
    {isWidgetGroup(group)&&<details><summary>Размер текста и отступы</summary><div className="screen-layout-detail">
     <label>Текст<select value={layout.fontSizes?.[id]??readAppearance().fontSize} onChange={event=>appearance(id,'fontSizes',Number(event.target.value))}>{fontSizes.map(value=><option key={value} value={value}>{value} px</option>)}</select></label>
     <label>Отступ<select value={layout.paddings?.[id]??readAppearance().spacing} onChange={event=>appearance(id,'paddings',Number(event.target.value))}>{paddingValues.map(value=><option key={value} value={value}>{value} px</option>)}</select></label>
     <label>Высота<select value={layout.heights?.[id]??1} onChange={event=>appearance(id,'heights',Number(event.target.value))}>{heights.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
    </div></details>}
    {statCard&&<button type="button" className="secondary mini" onClick={()=>setEditor(statCard)}>Показатель</button>}
   </div>}
  </li>;
 };

 return <section className="appearance-control-section screen-layout-settings" aria-label="Расположение экранов">
  <div className="appearance-section-heading"><div><h3>Экраны и карточки</h3><p>Выбери страницу и настрой карточки. На компьютере перетаскивай их мышью, на телефоне используй стрелки. Изменения видны сразу.</p></div></div>
  <label className="screen-layout-select">Страница<select value={screen} onChange={event=>selectScreen(event.target.value as LayoutScreen)}>
   {layoutScreens.filter(item=>item.id!=='settings').map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
   <option value="settings">Настройки</option>
  </select></label>
  {selected.groups.length>1&&<label className="screen-layout-select">Часть страницы<select value={group} onChange={event=>{setGroup(event.target.value as Group);setEditor(undefined)}}>
   {selected.groups.map(([id,label])=><option value={id} key={id}>{names[id]??label}</option>)}
  </select></label>}
  <div className="screen-layout-preview" aria-label="Предпросмотр порядка и ширины карточек">
   <strong>Порядок и ширина на компьютере</strong><div className="screen-layout-preview-grid">{visible.map(id=><div key={id} data-size={layout.sizes?.[id]??'auto'}>{entries.find(([key])=>key===id)?.[1]??id}</div>)}</div>
  </div>
  <ol className="screen-layout-list">{visible.map(id=>render(id))}</ol>
  {hidden.length>0&&<details className="screen-layout-hidden"><summary>Скрытые карточки ({hidden.length})</summary><ol className="screen-layout-list">{hidden.map(id=>render(id,true))}</ol></details>}
  <div className="screen-layout-footer">
   {isStatScreen(screen)&&group===screen&&<button className="secondary" type="button" onClick={()=>setEditor(null)}><Plus size={16}/> Добавить показатель</button>}
   <button className="quiet" type="button" onClick={()=>{save(defaultLayout(group));setEditor(undefined)}}><RotateCcw size={16}/> Сбросить эту часть</button>
  </div>
  {editor!==undefined&&<div className="screen-layout-designer"><h3>{editor?'Настроить показатель':'Добавить показатель'}</h3>
   <StatDesigner key={editor?.id??'new'} source={source} initial={editor??undefined} catalogEnabled={true} hidden={[]}
    onRestore={()=>{}} onSave={saveCard}/>
   <button type="button" className="quiet" onClick={()=>setEditor(undefined)}>Закрыть</button>
  </div>}
  {message&&<p className="hint" role="status">{message}</p>}
 </section>;
}
