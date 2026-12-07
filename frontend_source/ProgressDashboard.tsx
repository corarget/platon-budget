import {useCallback,useEffect,useRef,useState} from 'react';
import {CalendarDays,Target} from 'lucide-react';
import {readPreference,setPreference,shiftDate,today} from './domain';
import {requestJSON} from './hour-outbox';
import './progress.css';

type QuestKind='main'|'operations'|'personal';
type Quest={id:string,kind:QuestKind,title:string,done:boolean};
type DayLog={quests:Quest[],checkins:{avoidance:string,result:string,waste:string},review:string};
type Direction={antiVision:string,vision:string,identity:string,yearGoal:string,constraints:string[]};
type Campaign={title:string,outcome:string,startDate:string,endDate:string,nextStep:string,progress:number};
type LifeArea={id:string,name:string,score:number|null,baseline:number,baselineDate:string,note:string,updatedAt:string|null};
type LifeState={schemaVersion:1,areas:LifeArea[],direction:Direction,campaign:Campaign,daily:Record<string,DayLog>};
type LifeCache={revision:number,data:LifeState,pending:boolean};
type DirectionDraft={antiVision:string,vision:string,identity:string,yearGoal:string,constraintsText:string};
type SaveState='loading'|'saved'|'saving'|'offline'|'conflict';

const kindLabels:Record<QuestKind,string>={main:'Главная',operations:'Операционная',personal:'Личная'};
function emptyDay():DayLog{
 return {quests:[
  {id:'main',kind:'main',title:'Выбрать один сценарий для демо агента',done:false},
  {id:'operations',kind:'operations',title:'Закрыть одну давно висящую задачу',done:false},
  {id:'personal',kind:'personal',title:'Выделить 20 минут на личный план',done:false},
 ],checkins:{avoidance:'',result:'',waste:''},review:''};
}
function baselineAreas():LifeArea[]{
 return [
  ['time','Свобода времени',7],['physical','Физическое состояние',8],
  ['psychological','Психологическое состояние',3],['finances','Финансы',3],
  ['career','Карьера',4],['relationships','Отношения',6],
  ['discipline','Дисциплина',4],['satisfaction','Удовлетворённость жизнью',3],
 ].map(([id,name,baseline])=>({id:String(id),name:String(name),score:null,baseline:Number(baseline),baselineDate:'2026-11-29',note:'',updatedAt:null}));
}
function emptyLifeState(date=today()):LifeState{
 const end=shiftDate(date,30);
 return {schemaVersion:1,areas:baselineAreas(),direction:{antiVision:'',vision:'',identity:'',yearGoal:'',constraints:[]},campaign:{
  title:'AI-агент поддержки Playfood',
  outcome:'Рабочая демоверсия: определяет серьёзность обращения, решает — ответить самостоятельно или эскалировать, объясняет своё решение.',
  startDate:date,endDate:end,nextStep:'Выбрать один тип обращения для первого сценария',progress:0
 },daily:{[date]:emptyDay()}};
}
function normalizeLifeState(value:any):LifeState{
 const fallback=emptyLifeState();
 return {
  ...fallback,...value,
  areas:Array.isArray(value?.areas)?value.areas:fallback.areas,
  direction:{...fallback.direction,...value?.direction},
  campaign:{...fallback.campaign,...value?.campaign},
  daily:value?.daily&&typeof value.daily==='object'?value.daily:fallback.daily,
 };
}
function dateLabel(value:string){
 return new Date(value+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'});
}
function dayLabel(value:string){
 return new Date(value+'T12:00:00Z').toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',timeZone:'UTC'});
}
function statusLabel(status:SaveState,loading:boolean){
 if(status==='loading'||loading)return 'Синхронизация…';
 if(status==='saved')return 'Сохранено';
 if(status==='saving')return 'Сохранение…';
 if(status==='offline')return 'Черновик сохранён на устройстве';
 return 'Данные изменились на другом устройстве';
}
export default function ProgressDashboard(){
 const [cache]=useState<LifeCache|null>(()=>readPreference('lifeState',null));
 const [state,setState]=useState<LifeState>(()=>normalizeLifeState(cache?.data||emptyLifeState()));
 const stateRef=useRef(state);
 const revisionRef=useRef(cache?.revision||0);
 const pending=useRef<LifeState|null>(cache?.pending?normalizeLifeState(cache.data):null);
 const saving=useRef(false);
 const conflict=useRef(false);
 const timer=useRef<number|null>(null);
 const [loading,setLoading]=useState(true);
 const [saveState,setSaveState]=useState<SaveState>('loading');
 const [campaignDraft,setCampaignDraft]=useState<Campaign|null>(null);
 const [directionDraft,setDirectionDraft]=useState<DirectionDraft|null>(null);
 const [areaDraft,setAreaDraft]=useState<LifeArea|null>(null);
 const date=today();

 const flush=useCallback(async()=>{
  if(saving.current||!pending.current||conflict.current)return;
  const snapshot=pending.current;
  pending.current=null;
  saving.current=true;
  try{
   const {result}=await requestJSON('/life.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:revisionRef.current,data:snapshot})},30000);
   if(result.revision!==revisionRef.current+1)throw Error('Сохранение не подтверждено');
   revisionRef.current=result.revision;
   conflict.current=false;
   const hasPending=Boolean(pending.current);
   setPreference('lifeState',{revision:revisionRef.current,data:stateRef.current,pending:hasPending});
   setSaveState(hasPending?'saving':'saved');
  }catch(error:any){
   if(!pending.current)pending.current=snapshot;
   setPreference('lifeState',{revision:revisionRef.current,data:stateRef.current,pending:true});
   if(error?.status===409){conflict.current=true;setSaveState('conflict')}
   else setSaveState('offline');
  }finally{
   saving.current=false;
   if(pending.current&&!conflict.current){
    if(timer.current!==null)window.clearTimeout(timer.current);
    timer.current=window.setTimeout(()=>void flush(),500);
   }
  }
 },[]);

 function commit(transform:(current:LifeState)=>LifeState){
  const next=transform(stateRef.current);
  stateRef.current=next;
  setState(next);
  pending.current=next;
  setPreference('lifeState',{revision:revisionRef.current,data:next,pending:true});
  if(!conflict.current)setSaveState('saving');
  if(timer.current!==null)window.clearTimeout(timer.current);
  if(!conflict.current)timer.current=window.setTimeout(()=>void flush(),650);
 }
 function updateDay(transform:(current:DayLog)=>DayLog){
  commit(current=>({...current,daily:{...current.daily,[date]:transform(current.daily[date]||emptyDay())}}));
 }
 async function reloadRemote(){
  try{
   const {result}=await requestJSON('/life.ashx',{cache:'no-store'});
   revisionRef.current=result.revision;
   const normalized=normalizeLifeState(result.data);
   stateRef.current=normalized;
   setState(normalized);
   pending.current=null;
   conflict.current=false;
   setPreference('lifeState',{revision:result.revision,data:normalized,pending:false});
   setSaveState('saved');
  }catch{setSaveState('offline')}
 }
 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    const {result}=await requestJSON('/life.ashx',{cache:'no-store'});
    if(!active)return;
    if(pending.current){
     if(revisionRef.current===result.revision){setSaveState('saving');void flush()}
     else{conflict.current=true;setSaveState('conflict')}
    }else{
     revisionRef.current=result.revision;
     const normalized=normalizeLifeState(result.data);
     stateRef.current=normalized;
     setState(normalized);
     setPreference('lifeState',{revision:result.revision,data:normalized,pending:false});
     setSaveState('saved');
    }
   }catch{if(active)setSaveState('offline')}
   finally{if(active)setLoading(false)}
  })();
  const retry=()=>{if(pending.current&&!conflict.current)void flush()};
  const visible=()=>{if(!document.hidden)retry()};
  window.addEventListener('online',retry);
  document.addEventListener('visibilitychange',visible);
  return()=>{
   active=false;
   window.removeEventListener('online',retry);
   document.removeEventListener('visibilitychange',visible);
   if(timer.current!==null)window.clearTimeout(timer.current);
  };
 },[flush]);

 const day=state.daily[date]||emptyDay();
 const completed=day.quests.filter(quest=>quest.done).length;
 const total=day.quests.length;
 const completion=total?Math.round(completed/total*100):0;
 const daysLeft=Math.max(0,Math.ceil((Date.parse(state.campaign.endDate+'T12:00:00Z')-Date.parse(date+'T12:00:00Z'))/86400000));
 const week=Array.from({length:7},(_,index)=>{
  const key=shiftDate(date,index-6),entry=state.daily[key];
  return {key,done:entry?entry.quests.filter(quest=>quest.done).length:0,total:entry?entry.quests.length:0};
 });
 const activeDays=week.filter(item=>item.total>0);
 const average=activeDays.length?Math.round(activeDays.reduce((sum,item)=>sum+item.done/item.total,0)/activeDays.length*100):0;
 const openCampaign=()=>setCampaignDraft({...state.campaign});
 const openDirection=()=>setDirectionDraft({...state.direction,constraintsText:state.direction.constraints.join('\n')});
 const openArea=(area:LifeArea)=>setAreaDraft({...area});
 function saveArea(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!areaDraft)return;
  const updated={...areaDraft,updatedAt:areaDraft.score===null?null:date};
  commit(current=>({...current,areas:current.areas.map(area=>area.id===updated.id?updated:area)}));
  setAreaDraft(null);
 }

 return <section className="progress-dashboard">
  <header className="page-heading progress-page-heading">
   <div><span className="progress-eyebrow">ЛИЧНАЯ СИСТЕМА</span><h1>Мой прогресс</h1><p>Не больше планов. Больше завершённых результатов.</p></div>
   <div className={'progress-save-state '+saveState} role="status"><i/>{statusLabel(saveState,loading)}
    {saveState==='offline'&&<button type="button" className="quiet" onClick={()=>void flush()}>Повторить</button>}
    {saveState==='conflict'&&<button type="button" className="quiet" onClick={()=>void reloadRemote()}>Загрузить актуальные</button>}
   </div>
  </header>

  <div className="progress-top-grid">
   <article className="progress-card progress-campaign-card">
    <div className="progress-card-head"><span className="progress-eyebrow">ГЛАВНАЯ КАМПАНИЯ · 30 ДНЕЙ</span><button type="button" className="secondary mini" onClick={openCampaign}>Изменить</button></div>
    <h2>{state.campaign.title}</h2>
    <p className="progress-description">{state.campaign.outcome}</p>
    <div className="progress-campaign-stats">
     <div><strong>{state.campaign.progress}%</strong><span>готово</span></div>
     <div><strong>{daysLeft}</strong><span>дней осталось</span></div>
     <div><strong>{dateLabel(state.campaign.endDate)}</strong><span>дедлайн</span></div>
    </div>
    <label className="progress-range-label">Общий прогресс
     <input className="progress-range" type="range" min="0" max="100" step="5" value={state.campaign.progress} onChange={event=>commit(current=>({...current,campaign:{...current.campaign,progress:Number(event.target.value)}}))}/>
    </label>
    <div className="progress-next-step"><span>Следующий шаг</span><b>{state.campaign.nextStep||'Добавь следующий конкретный шаг'}</b></div>
   </article>

   <article className="progress-card progress-today-card">
    <div className="progress-card-head"><span className="progress-eyebrow">СЕГОДНЯ · {dateLabel(date)}</span><CalendarDays size={18}/></div>
    <div className="progress-ring" style={{'--progress':completion+'%'} as React.CSSProperties}><span>{completion}%</span></div>
    <strong className="progress-today-count">{completed} из {total}</strong>
    <span className="progress-today-caption">ежедневных квестов выполнено</span>
    <div className="progress-today-note">{completed===total?'Все три направления закрыты.':completed===0?'Начни с одного небольшого результата.':'Продолжай — осталось '+(total-completed)+'.'}</div>
   </article>
  </div>

  <section className="progress-card">
   <div className="progress-card-head"><div><h2>Квесты на сегодня</h2><p className="progress-muted">Три результата вместо бесконечного списка задач.</p></div><span className="progress-counter">{completed}/{total}</span></div>
   <div className="progress-quest-list">
    {day.quests.map(quest=><div className={'progress-quest-row '+(quest.done?'is-done':'')} key={quest.id}>
     <input type="checkbox" checked={quest.done} aria-label={'Выполнено: '+quest.title} onChange={event=>updateDay(current=>({...current,quests:current.quests.map(item=>item.id===quest.id?{...item,done:event.target.checked}:item)}))}/>
     <div className="progress-quest-copy"><span className={'progress-quest-kind kind-'+quest.kind}>{kindLabels[quest.kind]||'Дополнительная'}</span><input aria-label={'Задача: '+kindLabels[quest.kind]} value={quest.title} placeholder="Сформулируй конкретный результат" onChange={event=>updateDay(current=>({...current,quests:current.quests.map(item=>item.id===quest.id?{...item,title:event.target.value}:item)}))}/></div>
    </div>)}
   </div>
  </section>

  <div className="progress-lower-grid">
   <section className="progress-card">
    <div className="progress-card-head"><div><h2>План на горизонте</h2><p className="progress-muted">Связь ежедневных действий с долгосрочной целью.</p></div><button type="button" className="secondary mini" onClick={openDirection}>Настроить</button></div>
    <div className="progress-goal-block"><span>ЦЕЛЬ НА ГОД</span><p>{state.direction.yearGoal||'Пока не определена — сформулируй один измеримый результат.'}</p></div>
    <div className="progress-goal-block"><span>ПРОЕКТ НА 30 ДНЕЙ</span><p>{state.campaign.outcome}</p></div>
   </section>

   <section className="progress-card">
    <div className="progress-card-head"><div><h2>Сверка с собой</h2><p className="progress-muted">Короткие ответы помогают замечать автопилот.</p></div><Target size={18}/></div>
    <div className="progress-checkins">
     <label><span>12:00 · Что я сейчас избегаю делать?</span><textarea rows={2} value={day.checkins.avoidance} onChange={event=>updateDay(current=>({...current,checkins:{...current.checkins,avoidance:event.target.value}}))}/></label>
     <label><span>17:00 · Какой реальный результат я сегодня получил?</span><textarea rows={2} value={day.checkins.result} onChange={event=>updateDay(current=>({...current,checkins:{...current.checkins,result:event.target.value}}))}/></label>
     <label><span>21:00 · На что я потратил время зря?</span><textarea rows={2} value={day.checkins.waste} onChange={event=>updateDay(current=>({...current,checkins:{...current.checkins,waste:event.target.value}}))}/></label>
     <label><span>Вечером · Что понял и что изменю завтра?</span><textarea rows={2} value={day.review} onChange={event=>updateDay(current=>({...current,review:event.target.value}))}/></label>
    </div>
   </section>
  </div>

  <section className="progress-card">
   <div className="progress-card-head"><div><h2>Последние 7 дней</h2><p className="progress-muted">Доля выполненных квестов по дням.</p></div><div className="progress-week-average">{average}% <span>среднее</span></div></div>
   <div className="progress-week">
    {week.map(item=><div className="progress-week-day" key={item.key} aria-label={dayLabel(item.key)+': '+item.done+' из '+item.total}>
     <div className="progress-week-track"><i style={{height:(item.total?item.done/item.total*100:0)+'%'}}/></div>
     <b>{item.done}/{item.total}</b><span>{dayLabel(item.key)}</span>
    </div>)}
   </div>
  </section>

  <section className="progress-card progress-life-areas">
   <div className="progress-card-head"><div><h2>Сферы жизни</h2><p className="progress-muted">Текущая оценка отдельно от исходного аудита 29 ноября 2026 года.</p></div><Target size={18}/></div>
   <div className="progress-area-grid">
    {state.areas.map(area=>{
     const delta=area.score===null?null:area.score-area.baseline;
     return <article className="progress-area-card" key={area.id}>
      <div className="progress-area-top"><div><b>{area.name}</b><span>База {area.baseline}/10</span></div><strong>{area.score===null?'—':area.score}<small>/10</small></strong></div>
      <div className="progress-area-bottom"><span>{area.updatedAt?'Обновлено '+dateLabel(area.updatedAt):'Нет новой оценки'}</span><span className={delta===null?'':delta>0?'positive':delta<0?'negative':''}>{delta===null?'':delta>0?'+'+delta:delta}</span><button type="button" className="quiet" onClick={()=>openArea(area)}>{area.score===null?'Оценить':'Изменить'}</button></div>
      {area.note&&<p className="progress-area-note">{area.note}</p>}
     </article>;
    })}
   </div>
   <p className="progress-area-footnote">Исходные значения сохранены как база сравнения. Они не считаются текущим состоянием.</p>
  </section>

  <section className="progress-card progress-direction-card">
   <div className="progress-card-head"><div><h2>Направление и ограничения</h2><p className="progress-muted">Зачем ты это делаешь и чем не готов жертвовать.</p></div><button type="button" className="secondary mini" onClick={openDirection}>Изменить</button></div>
   <div className="progress-direction-grid">
    <div><span>ANTI-VISION</span><p>{state.direction.antiVision||'Какую жизнь ты не хочешь получить?'}</p></div>
    <div><span>VISION · 3 ГОДА</span><p>{state.direction.vision||'Как выглядит желаемый обычный день?'}</p></div>
    <div><span>ИДЕНТИЧНОСТЬ</span><p>{state.direction.identity||'Я человек, который…'}</p></div>
    <div><span>ОГРАНИЧЕНИЯ</span><p>{state.direction.constraints.length?state.direction.constraints.join(' · '):'Что нельзя приносить в жертву ради результата?'}</p></div>
   </div>
  </section>

  {areaDraft&&<div className="progress-modal-backdrop"><form className="progress-modal" role="dialog" aria-modal="true" aria-labelledby="progress-area-title" onSubmit={saveArea}>
   <div className="progress-card-head"><h2 id="progress-area-title">{areaDraft.name}</h2><button type="button" className="quiet" aria-label="Закрыть" onClick={()=>setAreaDraft(null)}>×</button></div>
   <label>Текущая оценка<select value={areaDraft.score===null?'':String(areaDraft.score)} onChange={event=>setAreaDraft({...areaDraft,score:event.target.value===''?null:Number(event.target.value)})}><option value="">Пока не оценивать</option>{Array.from({length:11},(_,score)=><option key={score} value={score}>{score} / 10</option>)}</select></label>
   <label>Комментарий<textarea rows={3} maxLength={500} value={areaDraft.note} onChange={event=>setAreaDraft({...areaDraft,note:event.target.value})} placeholder="Что повлияло на эту оценку?"/></label>
   <p className="progress-muted">Сравнение идёт с исходной оценкой от 29 ноября, а не с условной нормой.</p>
   <div className="progress-modal-actions"><button type="button" className="secondary" onClick={()=>setAreaDraft(null)}>Отмена</button><button type="submit" className="primary">Сохранить</button></div>
  </form></div>}

  {campaignDraft&&<div className="progress-modal-backdrop"><form className="progress-modal" onSubmit={event=>{event.preventDefault();commit(current=>({...current,campaign:campaignDraft}));setCampaignDraft(null)}}>
   <div className="progress-card-head"><h2>Главная кампания</h2><button type="button" className="quiet" aria-label="Закрыть" onClick={()=>setCampaignDraft(null)}>×</button></div>
   <label>Название<input required maxLength={120} value={campaignDraft.title} onChange={event=>setCampaignDraft({...campaignDraft,title:event.target.value})}/></label>
   <label>Результат через 30 дней<textarea required rows={3} maxLength={1200} value={campaignDraft.outcome} onChange={event=>setCampaignDraft({...campaignDraft,outcome:event.target.value})}/></label>
   <div className="progress-modal-two"><label>Начало<input required type="date" value={campaignDraft.startDate} onChange={event=>setCampaignDraft({...campaignDraft,startDate:event.target.value})}/></label><label>Дедлайн<input required type="date" min={campaignDraft.startDate} value={campaignDraft.endDate} onChange={event=>setCampaignDraft({...campaignDraft,endDate:event.target.value})}/></label></div>
   <label>Следующий конкретный шаг<input maxLength={300} value={campaignDraft.nextStep} onChange={event=>setCampaignDraft({...campaignDraft,nextStep:event.target.value})}/></label>
   <label>Прогресс, %<input type="number" min="0" max="100" step="5" value={campaignDraft.progress} onChange={event=>setCampaignDraft({...campaignDraft,progress:Number(event.target.value)})}/></label>
   <div className="progress-modal-actions"><button type="button" className="secondary" onClick={()=>setCampaignDraft(null)}>Отмена</button><button type="submit" className="primary">Сохранить</button></div>
  </form></div>}

  {directionDraft&&<div className="progress-modal-backdrop"><form className="progress-modal" onSubmit={event=>{event.preventDefault();commit(current=>({...current,direction:{antiVision:directionDraft.antiVision,vision:directionDraft.vision,identity:directionDraft.identity,yearGoal:directionDraft.yearGoal,constraints:directionDraft.constraintsText.split('\n').map(item=>item.trim()).filter(Boolean)}}));setDirectionDraft(null)}}>
   <div className="progress-card-head"><h2>Твоё направление</h2><button type="button" className="quiet" aria-label="Закрыть" onClick={()=>setDirectionDraft(null)}>×</button></div>
   <label>Цель на год<textarea rows={2} maxLength={1200} value={directionDraft.yearGoal} onChange={event=>setDirectionDraft({...directionDraft,yearGoal:event.target.value})} placeholder="Один измеримый результат через год"/></label>
   <label>Anti-Vision · жизнь, которую не хочешь<textarea rows={3} maxLength={2000} value={directionDraft.antiVision} onChange={event=>setDirectionDraft({...directionDraft,antiVision:event.target.value})}/></label>
   <label>Vision · желаемая жизнь через три года<textarea rows={3} maxLength={2000} value={directionDraft.vision} onChange={event=>setDirectionDraft({...directionDraft,vision:event.target.value})}/></label>
   <label>Новая идентичность · «Я человек, который…»<textarea rows={2} maxLength={800} value={directionDraft.identity} onChange={event=>setDirectionDraft({...directionDraft,identity:event.target.value})}/></label>
   <label>Ограничения · по одному на строку<textarea rows={3} maxLength={1500} value={directionDraft.constraintsText} onChange={event=>setDirectionDraft({...directionDraft,constraintsText:event.target.value})} placeholder="Например: не жертвовать сном ради проектов"/></label>
   <div className="progress-modal-actions"><button type="button" className="secondary" onClick={()=>setDirectionDraft(null)}>Отмена</button><button type="submit" className="primary">Сохранить</button></div>
  </form></div>}
 </section>;
}
