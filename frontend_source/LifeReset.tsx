import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react';
import {Activity,Check,ChevronRight,Clock3,Plus,RefreshCw,Target,Trash2,X} from 'lucide-react';
import {requestJSON} from './hour-outbox';
import {today} from './domain';
import './life-reset.css';

type Category='main'|'progress'|'personal';
type Cadence='daily'|'weekly';
type Area={id:string,name:string,score:number|null,baseline:number|null,baselineDate:string,note:string,updatedAt:string|null};
type Quest={id:string,title:string,description:string,category:Category,cadence:Cadence,areaId:string|null,active:boolean,createdAt:string};
type DayEntry={date:string,completedQuestIds:string[],reflection:string,updatedAt:string};
type LifeData={version:1,areas:Area[],quests:Quest[],days:DayEntry[]};
type AreaDraft={id:string,score:string,note:string};
type QuestDraft={id?:string,title:string,description:string,category:Category,cadence:Cadence,areaId:string};

const categoryMeta:Record<Category,{title:string,subtitle:string}> = {
 main:{title:'Главный шаг',subtitle:'Действие, которое двигает к желаемой жизни'},
 progress:{title:'Шаг идентичности',subtitle:'Поступок человека, которым ты становишься'},
 personal:{title:'Выход из автопилота',subtitle:'Небольшой эксперимент или прерывание привычного сценария'},
};
const categoryOrder:Category[]=['main','progress','personal'];
const scoreOptions=Array.from({length:11},(_,index)=>index);
const makeId=()=>globalThis.crypto?.randomUUID?.()||'lr-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);
const mondayOf=(date:string)=>{
 const value=new Date(date+'T12:00:00Z');
 const day=(value.getUTCDay()+6)%7;
 value.setUTCDate(value.getUTCDate()-day);
 return value.toISOString().slice(0,10);
};
const formatDate=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
const blankQuest=(category:Category='main'):QuestDraft=>({title:'',description:'',category,cadence:'daily',areaId:''});
const withDay=(data:LifeData,date:string,change:(day:DayEntry)=>DayEntry):LifeData=>{
 const current=data.days.find(day=>day.date===date)||{date,completedQuestIds:[],reflection:'',updatedAt:date};
 const next=change(current);
 return {...data,days:[...data.days.filter(day=>day.date!==date),next].sort((a,b)=>a.date.localeCompare(b.date))};
};

export default function LifeReset({active}:{active:boolean}){
 const [data,setData]=useState<LifeData|null>(null);
 const [loading,setLoading]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [status,setStatus]=useState('');
 const [areaDraft,setAreaDraft]=useState<AreaDraft|null>(null);
 const [questDraft,setQuestDraft]=useState<QuestDraft|null>(null);
 const [reflection,setReflection]=useState('');
 const revision=useRef(0);
 const dataRef=useRef<LifeData|null>(null);
 const saving=useRef(false);
 const date=today();
 const weekStart=mondayOf(date);

 async function load(){
  setLoading(true);setError('');
  try{
   const {result}=await requestJSON('/api/life-reset',{cache:'no-store'});
   dataRef.current=result.data;setData(result.data);revision.current=result.revision;
   setReflection(result.data.days.find((day:DayEntry)=>day.date===date)?.reflection||'');
  }catch(e:any){setError(e.message||'Не удалось загрузить Life Reset.')}
  finally{setLoading(false)}
 }
 useEffect(()=>{if(active&&!dataRef.current)void load()},[active]);

 async function save(next:LifeData){
  if(saving.current)return false;
  saving.current=true;setBusy(true);setError('');setStatus('');
  try{
   const {result}=await requestJSON('/api/life-reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:revision.current,data:next})},20000);
   revision.current=result.revision;dataRef.current=next;setData(next);setStatus('Сохранено');
   return true;
  }catch(e:any){setError(e.message||'Не удалось сохранить. Данные остались в форме.');return false}
  finally{saving.current=false;setBusy(false)}
 }

 const currentDay=data?.days.find(day=>day.date===date);
 const completedToday=useMemo(()=>new Set(currentDay?.completedQuestIds||[]),[currentDay]);
 const activeQuests=data?.quests.filter(quest=>quest.active)||[];
 const dailyQuests=activeQuests.filter(quest=>quest.cadence==='daily');
 const weeklyQuests=activeQuests.filter(quest=>quest.cadence==='weekly');
 const completedWeek=useMemo(()=>{
  const ids=new Set<string>();
  for(const day of data?.days||[])if(day.date>=weekStart&&day.date<=date)for(const id of day.completedQuestIds)ids.add(id);
  return ids;
 },[data,weekStart,date]);
 const ratedAreas=data?.areas.filter(area=>area.score!==null)||[];
 const averageScore=ratedAreas.length?Math.round(ratedAreas.reduce((sum,area)=>sum+(area.score||0),0)/ratedAreas.length*10)/10:null;
 const dailyDone=dailyQuests.filter(quest=>completedToday.has(quest.id)).length;
 const weeklyDone=weeklyQuests.filter(quest=>completedWeek.has(quest.id)).length;

 async function toggleQuest(quest:Quest){
  if(!data||busy)return;
  let next:LifeData;
  if(quest.cadence==='daily'){
   next=withDay(data,date,day=>({...day,completedQuestIds:day.completedQuestIds.includes(quest.id)?day.completedQuestIds.filter(id=>id!==quest.id):[...day.completedQuestIds,quest.id],updatedAt:date}));
  }else{
   const wasDone=completedWeek.has(quest.id);
   if(wasDone){
    next={...data,days:data.days.filter(day=>day.date<weekStart||day.date>date).concat(data.days.filter(day=>day.date>=weekStart&&day.date<=date).map(day=>({...day,completedQuestIds:day.completedQuestIds.filter(id=>id!==quest.id)})))};
   }else{
    next=withDay(data,date,day=>({...day,completedQuestIds:[...day.completedQuestIds,quest.id],updatedAt:date}));
   }
  }
  await save(next);
 }

 function openArea(area:Area){
  setAreaDraft({id:area.id,score:area.score===null?'':String(area.score),note:area.note||''});
 }
 async function saveArea(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!data||!areaDraft)return;
  const score=areaDraft.score===''?null:Number(areaDraft.score);
  if(score!==null&&(!Number.isInteger(score)||score<0||score>10))return;
  const next={...data,areas:data.areas.map(area=>area.id===areaDraft.id?{...area,score,note:areaDraft.note,updatedAt:score===null?null:date}:area)};
  if(await save(next))setAreaDraft(null);
 }
 function openQuest(category:Category,quest?:Quest,cadence:Cadence='daily'){
  setQuestDraft(quest?{id:quest.id,title:quest.title,description:quest.description,category:quest.category,cadence:quest.cadence,areaId:quest.areaId||''}:{...blankQuest(category),cadence});
 }
 async function saveQuest(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!data||!questDraft||!questDraft.title.trim())return;
  const existing=questDraft.id?data.quests.find(quest=>quest.id===questDraft.id):undefined;
  const quest:Quest={id:questDraft.id||makeId(),title:questDraft.title.trim(),description:questDraft.description.trim(),category:questDraft.category,cadence:questDraft.cadence,areaId:questDraft.areaId||null,active:existing?.active??true,createdAt:existing?.createdAt||date};
  const next={...data,quests:existing?data.quests.map(item=>item.id===quest.id?quest:item):[...data.quests,quest]};
  if(await save(next))setQuestDraft(null);
 }
 async function deleteQuest(quest:Quest){
  if(!data||busy||!window.confirm('Удалить этот квест? История выполнения останется.'))return;
  await save({...data,quests:data.quests.filter(item=>item.id!==quest.id)});
 }
 async function saveReflection(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!data)return;
  const next=withDay(data,date,day=>({...day,reflection,updatedAt:date}));
  await save(next);
 }

 if(loading&&!data)return <section className="life-reset"><div className="panel"><div className="lr-skeleton"/><div className="lr-skeleton short"/><div className="lr-skeleton"/></div></section>;
 if(!data)return <section className="life-reset"><header className="page-heading"><div><span className="kicker">PERSONAL OPERATING SYSTEM</span><h1>Life Reset</h1></div></header><section className="panel"><h2>Не удалось открыть дашборд</h2><p className="hint">{error||'Проверь соединение и попробуй ещё раз.'}</p><button className="primary" type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={16}/> Повторить</button></section></section>;

 return <section className="life-reset">
  <header className="page-heading lr-heading">
   <div><span className="kicker">PERSONAL OPERATING SYSTEM</span><h1>Life Reset</h1><p className="hint">Направление → действие → обратная связь → корректировка</p></div>
   <div className="lr-heading-actions"><span className="lr-sync">{busy?'Сохранение…':status||'Данные синхронизированы'}</span><button className="secondary" type="button" aria-label="Обновить Life Reset" onClick={()=>void load()} disabled={busy||loading}><RefreshCw size={16}/></button></div>
  </header>
  {error&&<div className="notice danger" role="alert"><span>{error}</span><button className="quiet" type="button" onClick={()=>setError('')} aria-label="Закрыть">×</button></div>}
  <div className="lr-metrics">
   <article className="panel lr-metric"><span>Оценено сфер</span><strong>{ratedAreas.length}<small> / {data.areas.length}</small></strong><p>Текущие оценки</p></article>
   <article className="panel lr-metric"><span>Квесты на сегодня</span><strong>{dailyDone}<small> / {dailyQuests.length}</small></strong><p>{dailyQuests.length?'Выполнено сегодня':'Добавь первый шаг'}</p></article>
   <article className="panel lr-metric"><span>Квесты за неделю</span><strong>{weeklyDone}<small> / {weeklyQuests.length}</small></strong><p>{weeklyQuests.length?'Есть отметки за эту неделю':'Недельные ориентиры'}</p></article>
   <article className="panel lr-metric"><span>Средняя оценка</span><strong>{averageScore===null?'—':averageScore}<small>{averageScore===null?'':' / 10'}</small></strong><p>{averageScore===null?'Пока нет новых оценок':'По оценённым сферам'}</p></article>
  </div>

  <div className="lr-layout">
   <div className="lr-primary-column">
    <section className="panel lr-quests">
     <div className="lr-section-head"><div><span className="kicker">FOCUS</span><h2>Квесты</h2><p className="hint">Не больше трёх направлений внимания. Важнее регулярность, а не количество отметок.</p></div><span className="lr-date"><Clock3 size={14}/>{formatDate(date)}</span></div>
     <div className="lr-category-list">
      {categoryOrder.map(category=>{
       const quests=dailyQuests.filter(quest=>quest.category===category);
       const meta=categoryMeta[category];
       return <section className="lr-category" key={category}>
        <div className="lr-category-head"><div><h3>{meta.title}</h3><p>{meta.subtitle}</p></div><button className="quiet" type="button" onClick={()=>openQuest(category)} disabled={busy}><Plus size={15}/> Добавить</button></div>
        {quests.length?quests.map(quest=>{
         const done=completedToday.has(quest.id);
         return <article className={'lr-quest '+(done?'is-done':'')} key={quest.id}>
          <button className="lr-check" type="button" aria-label={done?'Отметить невыполненным':'Отметить выполненным'} aria-pressed={done} onClick={()=>void toggleQuest(quest)} disabled={busy}>{done?<Check size={16}/>:null}</button>
          <div className="lr-quest-copy"><strong>{quest.title}</strong>{quest.description&&<p>{quest.description}</p>}{quest.areaId&&<small>{data.areas.find(area=>area.id===quest.areaId)?.name||''}</small>}</div>
          <button className="lr-icon-action" type="button" aria-label="Редактировать квест" onClick={()=>openQuest(category,quest)} disabled={busy}><ChevronRight size={17}/></button>
         </article>;
        }):<div className="lr-empty-quest"><span>Пока нет квеста в этом направлении</span><button type="button" onClick={()=>openQuest(category)} disabled={busy}>Создать</button></div>}
       </section>;
      })}
     </div>
     <div className="lr-weekly">
      <div className="lr-category-head"><div><h3>Недельные ориентиры</h3><p>Задачи, которые достаточно выполнить один раз за неделю</p></div><button className="quiet" type="button" onClick={()=>openQuest('main',undefined,'weekly')} disabled={busy}><Plus size={15}/> Добавить</button></div>
      {weeklyQuests.length?weeklyQuests.map(quest=>{
       const done=completedWeek.has(quest.id);
       return <article className={'lr-quest '+(done?'is-done':'')} key={quest.id}>
        <button className="lr-check" type="button" aria-label={done?'Снять отметку за неделю':'Отметить выполненным за неделю'} aria-pressed={done} onClick={()=>void toggleQuest(quest)} disabled={busy}>{done?<Check size={16}/>:null}</button>
        <div className="lr-quest-copy"><strong>{quest.title}</strong>{quest.description&&<p>{quest.description}</p>}</div>
        <button className="lr-icon-action" type="button" aria-label="Редактировать квест" onClick={()=>openQuest(quest.category,quest)} disabled={busy}><ChevronRight size={17}/></button>
       </article>;
      }):<p className="lr-muted-empty">Недельных задач пока нет.</p>}
     </div>
    </section>

    <section className="panel lr-reflection">
     <div className="lr-section-head"><div><span className="kicker">BREAK THE AUTOPILOT</span><h2>Короткая рефлексия</h2></div><Activity size={20}/></div>
     <p className="lr-question">Что я сейчас избегаю, занимаясь тем, чем занимаюсь?</p>
     <form onSubmit={saveReflection}>
      <textarea value={reflection} onChange={event=>setReflection(event.target.value)} rows={3} maxLength={2000} placeholder="Зафиксируй мысль, наблюдение или решение…"/>
      <div className="lr-form-footer"><span>{reflection.length}/2000</span><button className="primary" type="submit" disabled={busy}>{busy?'Сохранение…':'Сохранить заметку'}</button></div>
     </form>
     {currentDay?.reflection&&<p className="lr-saved-date">Последняя запись за сегодня</p>}
    </section>
   </div>

   <div className="lr-secondary-column">
    <section className="panel lr-areas">
     <div className="lr-section-head"><div><span className="kicker">LIFE AUDIT</span><h2>Сферы жизни</h2><p className="hint">Оценивай текущее состояние, не смешивая его с прошлым.</p></div><Target size={20}/></div>
     <div className="lr-area-list">
      {data.areas.map(area=>{
       const delta=area.score!==null&&area.baseline!==null?area.score-area.baseline:null;
       return <article className="lr-area" key={area.id}>
        <div className="lr-area-top"><div><strong>{area.name}</strong><small>База · {area.baseline}/10 · {formatDate(area.baselineDate)}</small></div><b>{area.score===null?'—':area.score}<small>/10</small></b></div>
        <div className="lr-area-bottom"><span>{area.score===null?'Нет новой оценки':area.updatedAt?'Обновлено '+formatDate(area.updatedAt):'Не обновлялось'}</span><span className={delta===null?'':delta>0?'lr-positive':delta<0?'lr-negative':''}>{delta===null?'':delta>0?'+'+delta:delta}</span><button className="quiet" type="button" onClick={()=>openArea(area)} disabled={busy}>{area.score===null?'Оценить':'Изменить'}</button></div>
        {area.note&&<p className="lr-area-note">{area.note}</p>}
       </article>;
      })}
     </div>
     <p className="lr-baseline-note">Исходные значения — аудит от 29 ноября 2026 года. Новые оценки сохраняются отдельно.</p>
    </section>

    <section className="panel lr-principle">
     <span className="kicker">SYSTEM LOOP</span>
     <h2>Не просто ставить цели</h2>
     <ol><li><b>Задать направление</b><span>Какую жизнь ты строишь?</span></li><li><b>Действовать</b><span>Один конкретный шаг сегодня.</span></li><li><b>Сверить реальность</b><span>Что сработало, а что нет?</span></li><li><b>Скорректировать курс</b><span>Изменить подход, а не бросить цель.</span></li></ol>
     <p>Это цикл обратной связи, а не список обещаний самому себе.</p>
    </section>
   </div>
  </div>

  {areaDraft&&<div className="lr-overlay"><form className="lr-modal" role="dialog" aria-modal="true" aria-labelledby="lr-area-title" onSubmit={saveArea}>
   <div className="lr-modal-head"><div><span className="kicker">LIFE AUDIT</span><h2 id="lr-area-title">{data.areas.find(area=>area.id===areaDraft.id)?.name}</h2></div><button className="lr-icon-action" type="button" onClick={()=>setAreaDraft(null)} aria-label="Закрыть"><X size={18}/></button></div>
   <label>Текущая оценка<select value={areaDraft.score} onChange={event=>setAreaDraft({...areaDraft,score:event.target.value})}><option value="">Пока не оценивать</option>{scoreOptions.map(score=><option key={score} value={score}>{score} / 10</option>)}</select></label>
   <label>Комментарий<textarea rows={3} maxLength={500} value={areaDraft.note} onChange={event=>setAreaDraft({...areaDraft,note:event.target.value})} placeholder="Что повлияло на эту оценку?"/></label>
   <p className="lr-modal-hint">Сравнение будет идти с исходной оценкой от 29 ноября, а не с выдуманной нормой.</p>
   <div className="lr-modal-actions"><button className="secondary" type="button" onClick={()=>setAreaDraft(null)}>Отмена</button><button className="primary" type="submit" disabled={busy}>Сохранить оценку</button></div>
  </form></div>}

  {questDraft&&<div className="lr-overlay"><form className="lr-modal" role="dialog" aria-modal="true" aria-labelledby="lr-quest-title" onSubmit={saveQuest}>
   <div className="lr-modal-head"><div><span className="kicker">FOCUS</span><h2 id="lr-quest-title">{questDraft.id?'Редактировать квест':'Новый квест'}</h2></div><button className="lr-icon-action" type="button" onClick={()=>setQuestDraft(null)} aria-label="Закрыть"><X size={18}/></button></div>
   <label>Что нужно сделать<input autoFocus maxLength={120} required value={questDraft.title} onChange={event=>setQuestDraft({...questDraft,title:event.target.value})} placeholder="Одно конкретное действие"/></label>
   <label>Пояснение<textarea rows={2} maxLength={500} value={questDraft.description} onChange={event=>setQuestDraft({...questDraft,description:event.target.value})} placeholder="Зачем это важно и как понять, что готово?"/></label>
   <div className="lr-form-grid"><label>Направление<select value={questDraft.category} onChange={event=>setQuestDraft({...questDraft,category:event.target.value as Category})}>{categoryOrder.map(category=><option key={category} value={category}>{categoryMeta[category].title}</option>)}</select></label><label>Периодичность<select value={questDraft.cadence} onChange={event=>setQuestDraft({...questDraft,cadence:event.target.value as Cadence})}><option value="daily">Ежедневный</option><option value="weekly">Недельный</option></select></label></div>
   <label>Связанная сфера<select value={questDraft.areaId} onChange={event=>setQuestDraft({...questDraft,areaId:event.target.value})}><option value="">Без привязки</option>{data.areas.map(area=><option key={area.id} value={area.id}>{area.name}</option>)}</select></label>
   <div className="lr-modal-actions"><button className="secondary" type="button" onClick={()=>setQuestDraft(null)}>Отмена</button><div>{questDraft.id&&<button className="quiet lr-delete" type="button" onClick={()=>{const quest=data.quests.find(item=>item.id===questDraft.id);if(quest)void deleteQuest(quest);setQuestDraft(null)}} disabled={busy}><Trash2 size={15}/> Удалить</button>}<button className="primary" type="submit" disabled={busy||!questDraft.title.trim()}>Сохранить</button></div></div>
  </form></div>}
 </section>;
}
