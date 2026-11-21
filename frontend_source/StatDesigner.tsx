import {useState,type ReactNode} from 'react';
import type {LayoutTarget} from './LayoutItems';
import type {Group} from './personalization';
import {ArrowLeft,BarChart3,ChevronDown,ChevronRight,Clock3,LayoutGrid,Plus,Search,Wallet} from 'lucide-react';
import {
 catalog,formatStat,metricInfo,newStatCard,periods,shortDate,snapshot,statTitle,topics,
 type Metric,type StatCard,type StatSource,
} from './stat-cards';

type HiddenWidget={group:Group;id:string;title:string;section:string};
type TopicFilter='all'|keyof typeof topics;
const topicOrder:(keyof typeof topics)[]=['expenses','budget','work'];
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
     style={{height:max?Math.max(2,100*point.value/max)+'%':'2px'}}/> )}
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
 const [topicFilter,setTopicFilter]=useState<TopicFilter>('all');
 const info=draft?metricInfo(draft.metric):null;
 const term=query.trim().toLocaleLowerCase('ru');
 const matchingMetrics=(Object.keys(catalog) as Metric[]).filter(metric=>{
  const item=metricInfo(metric);
  return (topicFilter==='all'||item.topic===topicFilter)&&
   [item.title,item.description,topics[item.topic]].some(value=>value.toLocaleLowerCase('ru').includes(term));
 });
 const groupedMetrics=topicOrder.map(topic=>({
  topic,items:matchingMetrics.filter(metric=>metricInfo(metric).topic===topic),
 })).filter(group=>group.items.length>0);
 const hiddenMatches=hidden.filter(item=>(item.title+' '+item.section).toLocaleLowerCase('ru').includes(term));

 if(!draft||!info)return <div className="widget-gallery">
  <div className="widget-step-intro">
   <span>ШАГ 1 · ВЫБОР</span><h3>Что добавить на экран?</h3>
   <p>Выбери показатель. Его можно будет настроить и сразу увидеть результат.</p>
  </div>
  {catalogEnabled&&<div className="widget-gallery-controls">
   <div className="widget-topic-filter" role="group" aria-label="Категория показателей">
    <button type="button" aria-pressed={topicFilter==='all'} onClick={()=>setTopicFilter('all')}>Все</button>
    {topicOrder.map(topic=><button type="button" key={topic} aria-pressed={topicFilter===topic}
     onClick={()=>setTopicFilter(topic)}>{topics[topic]}</button>)}
   </div>
   <label className="stat-search"><Search size={17} aria-hidden="true"/>
    <input type="search" aria-label="Поиск показателя" placeholder="Найти показатель…" value={query} onChange={event=>setQuery(event.target.value)}/>
   </label>
  </div>}
  {catalogEnabled&&groupedMetrics.map(group=><section className="widget-category" key={group.topic}>
   {topicFilter==='all'&&<h4>{topics[group.topic]}</h4>}
   <ul className="stat-list">
    {group.items.map(metric=>{
     const entry=metricInfo(metric),Icon=icons[entry.topic];
     return <li key={metric}><button className="stat-list-button" type="button" onClick={()=>setDraft(newStatCard(metric))}>
      <span className="stat-tile-icon"><Icon size={18} aria-hidden="true"/></span>
      <span>{entry.title}<small>{entry.description}</small></span><span className="stat-list-add">Выбрать <ChevronRight size={15}/></span>
     </button></li>;
    })}
   </ul>
  </section>)}
  {hiddenMatches.length>0&&<details className="widget-hidden-details">
   <summary><span><strong>Скрытые блоки</strong><small>{hiddenMatches.length} можно вернуть на экран</small></span><ChevronDown size={17}/></summary>
   <ul className="stat-list">{hiddenMatches.map(item=><li key={item.group+':'+item.id}>
    <button className="stat-list-button" type="button" aria-label={'Вернуть «'+item.title+'»'} onClick={()=>onRestore(item.group,item.id)}>
     <span className="stat-tile-icon"><LayoutGrid size={17} aria-hidden="true"/></span>
     <span>{item.title}<small>{item.section}</small></span><span className="stat-list-add">Вернуть <Plus size={15}/></span>
    </button>
   </li>)}</ul>
  </details>}
  {(!catalogEnabled||matchingMetrics.length===0)&&hiddenMatches.length===0&&<p className="stat-empty">
   {term?'Ничего не нашлось. Попробуй другой запрос.':'На этом экране пока нечего добавлять.'}
  </p>}
 </div>;

 const categories=[...new Set([
  ...(source.budget?.transactions??[]).map(row=>row.category),
  ...Object.values(source.budget?.months??{}).flatMap(month=>month.categories.filter(category=>!category.archived).map(category=>category.name)),
 ].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru'));

 return <form className="widget-preview" onSubmit={event=>{event.preventDefault();onSave({...draft,title:draft.title.trim()})}}>
  {!initial&&<button type="button" className="quiet widget-back" onClick={()=>setDraft(null)}><ArrowLeft size={17} aria-hidden="true"/> Назад к показателям</button>}
  <div className="widget-step-intro">
   <span>ШАГ 2 · НАСТРОЙКА</span><h3>Настрой карточку</h3>
   <p>Поменяй параметры ниже. Предпросмотр обновляется сразу.</p>
  </div>
  <div className="widget-preview-surface">
   <span className="widget-preview-label">ПРЕДПРОСМОТР</span>
   <StatTile card={draft} source={source}/>
  </div>
  <section className="widget-option-section">
   <h4>Основные параметры</h4>
   <div className="widget-variants">
    {!!info.periods.length&&<label>Период<select value={draft.period} onChange={event=>setDraft({...draft,period:event.target.value as StatCard['period']})}>
     {info.periods.map(id=><option key={id} value={id}>{periods[id]}</option>)}
    </select></label>}
    {info.chart&&<div className="widget-view-field"><span>Отображение</span>
     <div className="widget-view-options">
      <button type="button" aria-pressed={draft.view==='number'} onClick={()=>setDraft({...draft,view:'number'})}>Только число</button>
      <button type="button" aria-pressed={draft.view==='chart'} onClick={()=>setDraft({...draft,view:'chart'})}>Число и график</button>
     </div>
    </div>}
   </div>
  </section>
  <details className="widget-extra-options">
   <summary><span><strong>Дополнительные параметры</strong><small>Категория, название и ширина карточки</small></span><ChevronDown size={17}/></summary>
   <div className="stat-inspector-fields">
    {info.filter&&<label>Категория<select value={draft.category} onChange={event=>setDraft({...draft,category:event.target.value})}>
     <option value="">Все категории</option>
     {draft.category&&!categories.includes(draft.category)&&<option>{draft.category}</option>}
     {categories.map(category=><option key={category}>{category}</option>)}
    </select></label>}
    <label>Ширина на компьютере<select value={draft.width} onChange={event=>setDraft({...draft,width:event.target.value as StatCard['width']})}>
     <option value="half">Половина строки</option><option value="full">Вся строка</option>
    </select></label>
    <label className="stat-title-field">Название карточки<input value={draft.title} placeholder={info.title} maxLength={64}
     onChange={event=>setDraft({...draft,title:event.target.value})}/></label>
   </div>
   {info.comparison&&<label className="stat-compare-toggle">
    <span>Сравнить с предыдущим периодом<small>Покажет изменение относительно такого же периода</small></span>
    <input type="checkbox" role="switch" checked={draft.compare} onChange={event=>setDraft({...draft,compare:event.target.checked})}/>
   </label>}
  </details>
  <button type="submit" className="primary widget-save">{initial?'Сохранить изменения':'Добавить на экран'}</button>
 </form>;
}
