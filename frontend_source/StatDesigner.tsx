import {useState,type ReactNode} from 'react';
import type {LayoutTarget} from './LayoutItems';
import type {Group} from './personalization';
import {ArrowLeft,BarChart3,ChevronRight,Clock3,LayoutGrid,Plus,Search,Wallet} from 'lucide-react';
import {
 catalog,formatStat,metricInfo,newStatCard,periods,shortDate,snapshot,statTitle,topics,
 type Metric,type StatCard,type StatSource,
} from './stat-cards';

type HiddenWidget={group:Group;id:string;title:string;section:string};
const icons={expenses:BarChart3,budget:Wallet,work:Clock3};

export function StatTile({card,source,layoutTarget,widgetControls}:{card:StatCard;source:StatSource;layoutTarget?:LayoutTarget;widgetControls?:ReactNode}){
 const data=snapshot(card,source);
 const info=metricInfo(card.metric);
 const Icon=icons[info.topic];
 const max=Math.max(0,...data.points.map(point=>point.value));
 const difference=data.value!==null&&data.previous!==null&&data.previous!==0
  ?Math.round((data.value-data.previous)/Math.abs(data.previous)*100):null;
 return <article {...layoutTarget} className={'stat-tile'+(widgetControls?' has-widget-controls':'')} data-width={card.width}>
  {widgetControls}
  <header className="stat-tile-heading">
   <span className="stat-tile-icon"><Icon size={18} aria-hidden="true"/></span>
   <h3>{statTitle(card)}</h3>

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

export default function StatDesigner({source,initial,catalogEnabled,hidden,onRestore,onSave}:{
 source:StatSource;initial?:StatCard;catalogEnabled:boolean;hidden:HiddenWidget[];
 onRestore:(group:Group,id:string)=>void;onSave:(card:StatCard)=>void;
}){
 const [draft,setDraft]=useState<StatCard|null>(initial??null);
 const [query,setQuery]=useState('');
 const info=draft?metricInfo(draft.metric):null;
 const term=query.trim().toLocaleLowerCase('ru');
 const matches=(Object.keys(catalog) as Metric[]).filter(metric=>{
  const item=metricInfo(metric);
  return [item.title,item.description,topics[item.topic]].some(value=>value.toLocaleLowerCase('ru').includes(term));
 });
 const hiddenMatches=hidden.filter(item=>(item.title+' '+item.section).toLocaleLowerCase('ru').includes(term));

 if(!draft||!info)return <div className="widget-gallery">
  {(catalogEnabled||hidden.length>0)&&<label className="stat-search"><Search size={17} aria-hidden="true"/>
   <input type="search" aria-label="Поиск виджета" placeholder="Найти виджет…" value={query} onChange={event=>setQuery(event.target.value)}/>
  </label>}
  {catalogEnabled&&matches.length>0&&<ul className="stat-list">
   {matches.map(metric=>{
    const entry=metricInfo(metric),Icon=icons[entry.topic];
    return <li key={metric}><button className="stat-list-button" type="button" onClick={()=>setDraft(newStatCard(metric))}>
     <span className="stat-tile-icon"><Icon size={18} aria-hidden="true"/></span>
     <span>{entry.title}<small>{entry.description}</small></span><ChevronRight size={16} aria-hidden="true"/>
    </button></li>;
   })}
  </ul>}
  {hiddenMatches.length>0&&<section className="widget-hidden">
   <h3>Убрано с экрана</h3>
   <ul className="stat-list">{hiddenMatches.map(item=><li key={item.group+':'+item.id}>
    <button className="stat-list-button" type="button" aria-label={'Вернуть «'+item.title+'»'} onClick={()=>onRestore(item.group,item.id)}>
     <span className="stat-tile-icon"><LayoutGrid size={17} aria-hidden="true"/></span>
     <span>{item.title}<small>{item.section}</small></span><Plus size={17} aria-hidden="true"/>
    </button>
   </li>)}</ul>
  </section>}
  {(!catalogEnabled||matches.length===0)&&hiddenMatches.length===0&&<p className="stat-empty">
   {term?'Ничего не нашлось.':'Все виджеты этого экрана уже на месте.'}
  </p>}
 </div>;

 const categories=[...new Set([
  ...(source.budget?.transactions??[]).map(row=>row.category),
  ...Object.values(source.budget?.months??{}).flatMap(month=>month.categories.filter(category=>!category.archived).map(category=>category.name)),
 ].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));

 return <form className="widget-preview" onSubmit={event=>{event.preventDefault();onSave({...draft,title:draft.title.trim()})}}>
  {!initial&&<button type="button" className="quiet widget-back" onClick={()=>setDraft(null)}><ArrowLeft size={17} aria-hidden="true"/> Галерея</button>}
  <StatTile card={draft} source={source}/>
  <div className="widget-variants">
   {!!info.periods.length&&<label>Период<select value={draft.period} onChange={event=>setDraft({...draft,period:event.target.value as StatCard['period']})}>
    {info.periods.map(id=><option key={id} value={id}>{periods[id]}</option>)}
   </select></label>}
   {info.chart&&<label>Вид<select value={draft.view} onChange={event=>setDraft({...draft,view:event.target.value as StatCard['view']})}>
    <option value="number">Число</option><option value="chart">Число и график</option>
   </select></label>}
  </div>
  <details className="widget-extra-options">
   <summary>Дополнительные настройки</summary>
   <div className="stat-inspector-fields">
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
    <span>Сравнить с предыдущим периодом<small>Столько же дней перед выбранными датами</small></span>
    <input type="checkbox" role="switch" checked={draft.compare} onChange={event=>setDraft({...draft,compare:event.target.checked})}/>
   </label>}
  </details>
  <button type="submit" className="primary widget-save">{initial?'Сохранить виджет':'Добавить виджет'}</button>
 </form>;
}
