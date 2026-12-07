import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react';
import BrandMark from './BrandMark';
import {Clock3,Settings2,ShoppingCart,Target,Wallet} from 'lucide-react';
import {type Data,type Tx,readPreference,setPreference} from './domain';
import {requestJSON} from './hour-outbox';
import {type ExpenseJob,expenseJobs,persistExpenses,syncExpense} from './expense-outbox';
import {notify} from './notifications';

const FreshHours=lazy(()=>import('./FreshHours'));
const Money=lazy(()=>import('./MoneyPage'));
const ShoppingPage=lazy(()=>import('./ShoppingPage'));
const Preferences=lazy(()=>import('./Preferences'));
const ProgressDashboard=lazy(()=>import('./ProgressDashboard'));
function routePage(){
 if(location.pathname==='/shopping'||location.pathname==='/shopping/')return 'shopping';
 return location.hash==='#progress'?'progress':location.hash==='#money'?'money':['#settings','#settings-budget'].includes(location.hash)?'settings':'hours';
}
let startupReadySent=false;
function StartupReady(){
 useEffect(()=>{
  if(startupReadySent)return;
  startupReadySent=true;
  window.dispatchEvent(new Event('platon:startup-ready'));
 },[]);
 return null;
}
function PageFallback({title}:{title:string}){
 return <section className="route-placeholder" aria-busy="true"><header className="page-heading"><h1>{title}</h1></header><div className="panel"><div className="skeleton-line short"/><div className="skeleton-line large"/><div className="skeleton-line"/></div></section>;
}
export default function FreshApp(){
 const [cached]=useState<any>(()=>readPreference('budgetSnapshot',null)),[page,setPage]=useState(routePage),[visited,setVisited]=useState<Record<'hours'|'money'|'shopping'|'settings'|'progress',boolean>>(()=>({hours:page==='hours',money:page==='money',shopping:page==='shopping',settings:page==='settings',progress:page==='progress'})),[data,setData]=useState<Data|null>(cached?.data||null),[busy,setBusy]=useState(false),[budgetLoading,setBudgetLoading]=useState(!cached?.data),[stamp,setStamp]=useState(cached?.stamp||''),[jobs,setJobs]=useState<ExpenseJob[]>(expenseJobs),[notice,setNotice]=useState<{message:string,type:'success'|'error'|'info',onAction?:()=>void,actionLabel?:string}|null>(null);
 const currentPage=useRef(page),scrollPositions=useRef<Record<string,number>>({});
 const dataRef=useRef<Data|null>(data);
 const switchPage=(next:ReturnType<typeof routePage>)=>{
  if(next===currentPage.current)return;
  scrollPositions.current[currentPage.current]=window.scrollY;
  currentPage.current=next;
  setVisited(previous=>({...previous,[next]:true}));
  setPage(next);
 };
 useLayoutEffect(()=>{
  const previous=history.scrollRestoration;
  history.scrollRestoration='manual';
  return()=>{history.scrollRestoration=previous};
 },[]);
 useLayoutEffect(()=>{window.scrollTo({top:scrollPositions.current[page]||0,left:0,behavior:'instant'})},[page]);
 const setError=(message:string)=>{if(message)notify(message,'error')};
 useEffect(()=>{let timer:number|undefined;const show=(event:Event)=>{const detail=(event as CustomEvent<{message:string,type:'success'|'error'|'info',onAction?:()=>void,actionLabel?:string}>).detail;if(!detail?.message)return;setNotice(detail);if(timer)window.clearTimeout(timer);timer=window.setTimeout(()=>setNotice(null),detail.onAction?12000:6500)};window.addEventListener('platon:notify',show);return()=>{window.removeEventListener('platon:notify',show);if(timer)window.clearTimeout(timer)}},[]);
 const revision=useRef(cached?.revision||0),gate=useRef(false),readGate=useRef(false),epoch=useRef(0),jobsRef=useRef(jobs);
 const updateJobs=(fn:(rows:ExpenseJob[])=>ExpenseJob[])=>{const next=fn(jobsRef.current);persistExpenses(next);jobsRef.current=next;setJobs(next)};
 const adoptBudget=(r:{data:Data,revision:number})=>{const stamp=new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Minsk'});if(!dataRef.current||revision.current!==r.revision){dataRef.current=r.data;setData(r.data)}revision.current=r.revision;setStamp(stamp);setPreference('budgetSnapshot',{...r,stamp})};
 async function load(){if(gate.current||readGate.current)return;readGate.current=true;if(!dataRef.current)setBudgetLoading(true);const v=epoch.current;try{const {result:r,response}=await requestJSON('/budget.ashx',{cache:'no-store'});if(v!==epoch.current)return;if(response.headers.get('X-Platon-Offline'))throw Error('Нет сети. Показаны последние данные бюджета.');adoptBudget(r)}catch(e:any){if(v===epoch.current&&!dataRef.current)setError(e.message)}finally{readGate.current=false;setBudgetLoading(false)}}
 useEffect(()=>{persistExpenses(jobsRef.current);const nav=()=>switchPage(routePage()),saveError=(e:Event)=>setError((e as CustomEvent<string>).detail),focus=()=>{if(!document.hidden)load()},timer=setInterval(focus,30000);window.addEventListener('popstate',nav);window.addEventListener('hashchange',nav);window.addEventListener('platon-save-error',saveError);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);return()=>{clearInterval(timer);window.removeEventListener('popstate',nav);window.removeEventListener('hashchange',nav);window.removeEventListener('platon-save-error',saveError);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)}},[]);
 useEffect(()=>{load()},[]);
 useEffect(()=>{if(gate.current)return;const job=jobs.find(j=>j.status==='queued');if(!job)return;gate.current=true;epoch.current++;setBusy(true);updateJobs(rows=>rows.map(j=>j.id===job.id?{...j,status:'sending',error:undefined}:j));(async()=>{try{adoptBudget(await syncExpense(job));updateJobs(rows=>rows.filter(j=>j.id!==job.id))}catch(e:any){updateJobs(rows=>rows.map(j=>j.id===job.id?{...j,status:'failed',error:e.message}:j));setError((job.income?'Поступление':'Расход')+' не подтверждён. Запись сохранена в разделе «Деньги» — можно повторить отправку.')}finally{gate.current=false;setBusy(false);setBudgetLoading(false)}})()},[jobs,busy]);
 const addExpense=(entry:Tx,original:Tx|null)=>{const next=[...jobsRef.current,{id:entry.id,entry,original,status:'queued' as const}];if(next.some((j,i)=>next.findIndex(x=>x.id===j.id)!==i))return false;if(!persistExpenses(next)){setError('Не удалось сохранить расход в браузере. Форма оставлена для повтора.');return false}jobsRef.current=next;setJobs(next);return true};
 async function save(next:Data){if(gate.current)return false;gate.current=true;epoch.current++;setBusy(true);setError('');try{const {result:r}=await requestJSON('/budget.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:next,revision:revision.current})},30000);if(r.revision!==revision.current+1)throw Error('Сохранение не подтверждено');adoptBudget({data:r.data||next,revision:r.revision});return true}catch(e:any){setError(e.message);return false}finally{gate.current=false;setBusy(false)}}
 function navigate(section:'hours'|'money'|'settings'|'shopping'|'progress'){
  const url=section==='shopping'?'/shopping':section==='hours'?'/#hours':`/#${section}`;
  if(section===currentPage.current)return;
  if(location.pathname+location.hash!==url)history.pushState({},'',url);
  switchPage(section);
 }
 return <div className={page==='settings'?'fresh-app':'fresh-app has-local-nav'}><header className="app-rail">
  <a className="wordmark" href="/#hours" aria-label="Platon, рабочее время" onClick={e=>{e.preventDefault();navigate('hours')}}><BrandMark className="wordmark__mark"/><span className="wordmark__label">platon<span>.</span></span></a>
  <nav aria-label="Разделы трекера">
   <a href="/#hours" onClick={e=>{e.preventDefault();navigate('hours')}} className={page==='hours'?'active':''} aria-current={page==='hours'?'page':undefined}><Clock3 size={20}/><span>Время</span></a>
   <a href="/#money" onClick={e=>{e.preventDefault();navigate('money')}} className={page==='money'?'active':''} aria-current={page==='money'?'page':undefined}><Wallet size={20}/><span>Деньги</span></a>
   <a href="/#progress" onClick={e=>{e.preventDefault();navigate('progress')}} className={page==='progress'?'active':''} aria-current={page==='progress'?'page':undefined}><Target size={20}/><span>Прогресс</span></a>
   <a href="/shopping" onClick={e=>{e.preventDefault();navigate('shopping')}} className={page==='shopping'?'active':''} aria-current={page==='shopping'?'page':undefined}><ShoppingCart size={20}/><span>Покупки</span></a>
   <a href="/#settings" onClick={e=>{e.preventDefault();navigate('settings')}} className={page==='settings'?'active':''} aria-current={page==='settings'?'page':undefined}><Settings2 size={20}/><span>Настройки</span></a>
  </nav>
 </header><main>
  {notice&&<div className={'global-notice '+notice.type} role={notice.type==='error'?'alert':'status'}><span>{notice.message}</span>{notice.onAction&&<button type="button" className="secondary mini" onClick={()=>{const action=notice.onAction;setNotice(null);action()}}>{notice.actionLabel||'Повторить'}</button>}<button type="button" className="quiet" aria-label="Закрыть уведомление" onClick={()=>setNotice(null)}>×</button></div>}
  {visited.hours&&<div className="route-view" hidden={page!=='hours'}><StartupReady/><Suspense fallback={<PageFallback title="Рабочее время"/>}><FreshHours budget={data} active={page==='hours'} reopen={0}/></Suspense></div>}
  {visited.money&&<div className="route-view" hidden={page!=='money'}><StartupReady/>{data?<Suspense fallback={<PageFallback title="Расходы"/>}><Money data={data} active={page==='money'} reopen={0} save={save} busy={busy} addExpense={addExpense} jobs={jobs} retry={id=>updateJobs(rows=>rows.map(j=>j.id===id?{...j,status:'queued',error:undefined}:j))} stamp={stamp} loading={budgetLoading} refresh={load}/></Suspense>:<><header className="page-heading"><h1>Расходы</h1></header>{budgetLoading?<div className="route-placeholder" aria-busy="true"><div className="panel"><div className="skeleton-line short"/><div className="skeleton-line large"/><div className="skeleton-line"/></div><div className="panel"><div className="skeleton-line short"/><div className="skeleton-line"/><div className="skeleton-line"/></div></div>:<section className="panel"><p>Не удалось загрузить бюджет.</p><button className="secondary" onClick={load}>Повторить</button></section>}</>}</div>}
  {visited.progress&&<div className="route-view" hidden={page!=='progress'}><StartupReady/><Suspense fallback={<PageFallback title="Мой прогресс"/>}><ProgressDashboard/></Suspense></div>}
  {visited.shopping&&<div className="route-view" hidden={page!=='shopping'}><StartupReady/><Suspense fallback={<PageFallback title="Покупки"/>}><ShoppingPage active={page==='shopping'}/></Suspense></div>}
  {visited.settings&&(
   <div className="route-view" hidden={page!=='settings'}><StartupReady/>
    {data?(
     <Suspense fallback={<PageFallback title="Настройки"/>}>
      <Preferences data={data} save={save} busy={busy} />
     </Suspense>
    ):(
     <>
      <header className="page-heading"><h1>Настройки</h1></header>
      <section className="panel settings-state" role={budgetLoading?'status':'alert'} aria-busy={budgetLoading}>
       <h2>{budgetLoading?'Настройки приложения':'Не удалось загрузить настройки'}</h2>
       {budgetLoading?<div aria-label="Загрузка настроек"><div className="skeleton-line short"/><div className="skeleton-line"/><div className="skeleton-line"/></div>:<p className="hint">Проверь соединение и попробуй загрузить данные ещё раз.</p>}
       {!budgetLoading&&<button type="button" className="secondary" onClick={load}>Повторить загрузку</button>}
      </section>
     </>
    )}
   </div>
  )}
 </main></div>
}
