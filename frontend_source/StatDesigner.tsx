import {useState} from 'react';
import {ArrowDown,ArrowLeft,ArrowUp,BarChart3,ChevronRight,Clock3,Plus,Search,Settings2,Trash2,Wallet} from 'lucide-react';
import {
 catalog,formatStat,metricInfo,newStatCard,periods,shortDate,snapshot,topics,
 type Metric,type StatCard,type StatSource,
} from './stat-cards';

type Filter='all'|keyof typeof topics;
const groups=['all','expenses','budget','work'] as const;
const icons={expenses:BarChart3,budget:Wallet,work:Clock3};
const titleOf=(card:StatCard)=>card.title.trim()||metricInfo(card.metric).title;

export function StatTile({card,source,edit}:{card:StatCard;source:StatSource;edit?:()=>void}){
 const data=snapshot(card,source);
 const info=metricInfo(card.metric);
 const Icon=icons[info.topic];
 const max=Math.max(0,...data.points.map(point=>point.value));
 const difference=data.value!==null&&data.previous!==null&&data.previous!==0
  ?Math.round((data.value-data.previous)/Math.abs(data.previous)*100):null;
 return <article className="stat-tile" data-width={card.width}>
  <header className="stat-tile-heading">
   <span className="stat-tile-icon"><Icon size={18} aria-hidden="true"/></span>
   <h3>{titleOf(card)}</h3>
   {edit&&<button className="quiet stat-tile-edit" type="button" onClick={edit}
    aria-label={'Настроить показатель «'+titleOf(card)+'»'}><Settings2 size={16} aria-hidden="true"/> Изменить</button>}
  </header>
  <div className="stat-amount">{data.value===null?'Нет данных':formatStat(card.metric,data.value)}</div>
  <p className="stat-range">{data.range}{card.category?' · '+card.category:''}</p>
  {card.compare&&<p className="stat-comparison">
   {data.previous===null?'Нет данных за предыдущий период':<>
    {difference!==null&&<strong>{difference>0?'+':''}{difference}%</strong>}
    <span>Предыдущий период · {formatStat(card.metric,data.previous)}</span>
   </>}
  </p>}
  {!!data.points.length&&<figure className="stat-figure" aria-label={'По дням · '+data.range}>
   <div className="stat-bars">
    {data.points.map(point=><span key={point.date}
     title={shortDate(point.date)+' · '+formatStat(card.metric,point.value)}
     style={{height:max?Math.max(2,100*point.value/max)+'%':'2px'}}/>)}
   </div>
   <figcaption><span>{shortDate(data.points[0].date)}</span><span>{data.points.length>1&&shortDate(data.points.at(-1)!.date)}</span></figcaption>
  </figure>}
 </article>;
}

export function SavedStats({cards,source,edit}:{cards:StatCard[];source:StatSource;edit:(id?:string)=>void}){
 if(!cards.length)return null;
 return <section className="saved-stats" aria-label="Мои показатели">
  <div className="saved-stats-heading">
   <h2>Мои показатели</h2>
   <button className="secondary" type="button" onClick={()=>edit()}><Plus size={16} aria-hidden="true"/> Добавить показатель</button>
  </div>
  <div className="saved-stats-grid">{cards.map(card=><StatTile key={card.id} card={card} source={source} edit={()=>edit(card.id)}/>)}</div>
 </section>;
}

export default function StatDesigner({cards,source,initialId,screen,onChange}:{
 cards:StatCard[];source:StatSource;initialId?:string;screen:string;onChange:(cards:StatCard[])=>boolean;
}){
 const initial=cards.find(card=>card.id===initialId);
 const [mode,setMode]=useState<'catalog'|'saved'>(initial?'saved':'catalog');
 const [draft,setDraft]=useState<StatCard|null>(initial??null);
 const [query,setQuery]=useState('');
 const [filter,setFilter]=useState<Filter>('all');
 const [message,setMessage]=useState('');
 const [removed,setRemoved]=useState<{card:StatCard;index:number}|null>(null);
 const info=draft?metricInfo(draft.metric):null;
 const editing=draft?cards.some(card=>card.id===draft.id):false;
 const term=query.trim().toLocaleLowerCase('ru');
 const matches=(Object.keys(catalog) as Metric[]).filter(metric=>{
  const item=metricInfo(metric);
  return (filter==='all'||item.topic===filter)&&[item.title,item.description,topics[item.topic]].some(value=>value.toLocaleLowerCase('ru').includes(term));
 });
 const categories=[...new Set([
  ...(source.budget?.transactions??[]).map(row=>row.category),
  ...Object.values(source.budget?.months??{}).flatMap(month=>month.categories.filter(category=>!category.archived).map(category=>category.name)),
 ].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));

 function start(card:StatCard){
  setDraft(card);
  setMessage('');
 }
 function switchMode(next:typeof mode){
  setMode(next);
  setDraft(null);
  setMessage('');
 }
 function save(){
  if(!draft)return;
  const card={...draft,title:draft.title.trim()};
  const next=editing?cards.map(item=>item.id===card.id?card:item):[...cards,card];
  if(!onChange(next))return;
  setRemoved(null);
  setMode('saved');
  setDraft(null);
  setMessage(editing?'Показатель сохранён.':'Показатель добавлен на экран «'+screen+'».');
 }
 function remove(){
  if(!draft)return;
  const index=cards.findIndex(card=>card.id===draft.id);
  if(index<0||!onChange(cards.filter(card=>card.id!==draft.id)))return;
  setRemoved({card:cards[index],index});
  setDraft(null);
  setMessage('Показатель убран с экрана.');
 }
 function undoRemove(){
  if(!removed)return;
  const next=[...cards];
  next.splice(removed.index,0,removed.card);
  if(onChange(next)){setRemoved(null);setMessage('Показатель возвращён.')}
 }
 function move(index:number,offset:number){
  if(index+offset<0||index+offset>=cards.length)return;
  const next=[...cards];
  [next[index],next[index+offset]]=[next[index+offset],next[index]];
  onChange(next);
 }

 return <>
  <div className="stat-mode" role="group" aria-label="Показатели">
   <button type="button" aria-pressed={mode==='catalog'} onClick={()=>switchMode('catalog')}><Plus size={16} aria-hidden="true"/> Добавить показатель</button>
   <button type="button" aria-pressed={mode==='saved'} onClick={()=>switchMode('saved')}>На экране <span>{cards.length}</span></button>
  </div>
  {(message||removed)&&<div className="stat-status">
   <p role="status">{message}</p>{removed&&<button type="button" className="quiet" onClick={undoRemove}>Вернуть показатель</button>}
  </div>}
  <div className="stat-studio" data-editing={Boolean(draft)||undefined}>
   <section className="stat-library" aria-label={mode==='catalog'?'Каталог показателей':'Показатели на экране'}>
    {mode==='catalog'?<>
     <label className="stat-search"><Search size={17} aria-hidden="true"/><input type="search" aria-label="Поиск показателей"
      placeholder="Найти показатель…" value={query} onChange={event=>setQuery(event.target.value)}/></label>
     <div className="stat-filters" role="group" aria-label="Категория показателей">{groups.map(id=><button key={id} type="button"
      aria-pressed={id===filter} onClick={()=>setFilter(id)}>{id==='all'?'Все':topics[id]}</button>)}</div>
     {matches.length?<ul className="stat-list">
      {matches.map(metric=>{
       const item=metricInfo(metric),Icon=icons[item.topic];
       return <li key={metric}><button className="stat-list-button" type="button"
        aria-pressed={draft?.metric===metric} onClick={()=>start(newStatCard(metric))}>
        <span className="stat-tile-icon"><Icon size={17} aria-hidden="true"/></span>
        <span>{item.title}<small>{item.description}</small></span><ChevronRight size={16} aria-hidden="true"/>
       </button></li>;
      })}
     </ul>:<p className="stat-empty">Ничего не нашлось. Попробуй другое слово или категорию.</p>}
    </>:cards.length?<ul className="stat-list">
     {cards.map((card,index)=><li className="stat-saved-row" key={card.id}>
      <button className="stat-list-button" type="button" aria-pressed={draft?.id===card.id} onClick={()=>start(card)}>
       <span>{titleOf(card)}<small>{metricInfo(card.metric).periods.length?periods[card.period]:'На сегодня'}{card.category?' · '+card.category:''}</small></span>
       <ChevronRight size={16} aria-hidden="true"/>
      </button>
      <div className="widget-order">
       <button type="button" disabled={index===0} aria-label={titleOf(card)+' выше'} onClick={()=>move(index,-1)}><ArrowUp size={16}/></button>
       <button type="button" disabled={index===cards.length-1} aria-label={titleOf(card)+' ниже'} onClick={()=>move(index,1)}><ArrowDown size={16}/></button>
      </div>
     </li>)}
    </ul>:<p className="stat-empty">Здесь появятся показатели, которые ты добавишь на этот экран.</p>}
   </section>
   <section className="stat-inspector" aria-label="Настройки и предпросмотр">
    {draft&&info?<form onSubmit={event=>{event.preventDefault();save()}}>
     <button type="button" className="quiet stat-back" onClick={()=>setDraft(null)}><ArrowLeft size={16}/> К списку</button>
     <h3>Предпросмотр</h3>
     <StatTile card={draft} source={source}/>
     <div className="stat-inspector-fields">
      {!!info.periods.length&&<label>Период<select value={draft.period} onChange={event=>setDraft({...draft,period:event.target.value as StatCard['period']})}>
       {info.periods.map(id=><option key={id} value={id}>{periods[id]}</option>)}
      </select></label>}
      {info.chart&&<label>Отображение<select value={draft.view} onChange={event=>setDraft({...draft,view:event.target.value as StatCard['view']})}>
       <option value="number">Число</option><option value="chart">Число и график по дням</option>
      </select></label>}
      {info.filter&&<label>Категория<select value={draft.category} onChange={event=>setDraft({...draft,category:event.target.value})}>
       <option value="">Все категории</option>
       {draft.category&&!categories.includes(draft.category)&&<option>{draft.category}</option>}
       {categories.map(category=><option key={category}>{category}</option>)}
      </select></label>}
      <label>Ширина на компьютере<select value={draft.width} onChange={event=>setDraft({...draft,width:event.target.value as StatCard['width']})}>
       <option value="half">Половина строки</option><option value="full">Вся строка</option>
      </select></label>
      <label className="stat-title-field">Название <input value={draft.title} placeholder={info.title} maxLength={64}
       onChange={event=>setDraft({...draft,title:event.target.value})}/></label>
     </div>
     {info.comparison&&<label className="stat-compare-toggle">
      <span>Сравнить с предыдущим периодом<small>Такое же число дней перед выбранными датами</small></span>
      <input type="checkbox" role="switch" checked={draft.compare} onChange={event=>setDraft({...draft,compare:event.target.checked})}/>
     </label>}
     <div className="stat-form-actions">
      <button type="submit" className="primary">{editing?'Сохранить':'Добавить на экран'}</button>
      <button type="button" className="secondary" onClick={()=>setDraft(null)}>Отмена</button>
      {editing&&<button className="quiet stat-remove" type="button" onClick={remove}><Trash2 size={16}/> Убрать с экрана</button>}
     </div>
    </form>:<div className="stat-awaiting"><BarChart3 size={28} aria-hidden="true"/><h3>Выбери показатель</h3><p>Здесь появятся его настройки и превью на твоих данных.</p></div>}
   </section>
  </div>
 </>;
}
