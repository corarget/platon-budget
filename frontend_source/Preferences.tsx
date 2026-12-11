import SwipePages from './SwipePages';
import {useEffect,useRef,useState} from 'react';
import {parseAmount,today,type Data} from './domain';
import {requestJSON} from './hour-outbox';
import QuickDate from './QuickDate';
import SalarySettings from './SalarySettings';
import BudgetLimits from './BudgetLimits';
import AppearanceEditor from './AppearanceEditor';

export default function Preferences({data,save,busy}:{
 data:Data;
 save:(next:Data)=>Promise<boolean>;
 busy:boolean;
}) {
 const [section,setSection]=useState<'budget'|'appearance'|'data'>(location.hash==='#settings-budget'?'budget':'appearance');
 useEffect(()=>{
  const openBudget=()=>{if(location.hash==='#settings-budget')setSection('budget')};
  window.addEventListener('hashchange',openBudget);
  return()=>window.removeEventListener('hashchange',openBudget);
 },[]);
 const [openingDate,setOpeningDate]=useState(data.cash?.openingDate||today());
 const [openingBalance,setOpeningBalance]=useState(String(data.cash?.openingBalance||0));
 const [openingDirty,setOpeningDirty]=useState(false),[openingConflict,setOpeningConflict]=useState(false);
 const openingBase=useRef({date:data.cash?.openingDate||today(),balance:data.cash?.openingBalance||0});
 useEffect(()=>{
  const remote={date:data.cash?.openingDate||today(),balance:data.cash?.openingBalance||0};
  if(remote.date===openingBase.current.date&&remote.balance===openingBase.current.balance)return;
  if(openingDirty)setOpeningConflict(true);
  else{openingBase.current=remote;setOpeningDate(remote.date);setOpeningBalance(String(remote.balance));setOpeningConflict(false)}
 },[data.cash?.openingDate,data.cash?.openingBalance,openingDirty]);
 function reloadOpening(){
  const remote={date:data.cash?.openingDate||today(),balance:data.cash?.openingBalance||0};
  openingBase.current=remote;setOpeningDate(remote.date);setOpeningBalance(String(remote.balance));setOpeningDirty(false);setOpeningConflict(false);
 }
 const [connection,setConnection]=useState('');
 const [connecting,setConnecting]=useState(false);

 function download() {
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');
  link.href=url;
  link.download='platon-'+today()+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }

 return <SwipePages onStep={step=>{
  const pages=["budget","appearance","data"] as const;
  const next=pages[pages.findIndex(item=>item===section)+step];
  if(next){setSection(next);window.scrollTo(0,0)}
 }}>
  <header className="page-heading"><h1>Настройки</h1></header>
  <div className="local-nav" role="group" aria-label="Разделы настроек">
   {([['budget','Бюджет'],['appearance','Оформление'],['data','Данные']] as const).map(([id,label])=>(
    <button type="button" key={id} className={section===id?'selected':undefined}
     aria-pressed={section===id} aria-controls={'preferences-'+id} onClick={()=>setSection(id)}>{label}</button>
   ))}
  </div>
  <div id="preferences-budget" hidden={section!=='budget'}>
   <PeriodLimit data={data} busy={busy} save={save}/>
   <div className="settings-grid">
    <SalarySettings data={data} save={save} busy={busy}/>
    <BudgetLimits data={data} save={save} busy={busy}/>
   </div>
  </div>
  <div id="preferences-appearance" className="figma-settings-grid" hidden={section!=='appearance'}>
   <AppearanceEditor/>
   <section className="panel figma-settings-links"><h2>Учёт и данные</h2><button type="button" onClick={()=>setSection('budget')}>Период зарплаты и лимит <span>›</span></button><button type="button" onClick={()=>{setSection('budget');requestAnimationFrame(()=>document.querySelector('.settings-budget')?.scrollIntoView({block:'start'}))}}>Категории расходов <span>›</span></button><button type="button" onClick={()=>setSection('data')}>Устройства и синхронизация <span>›</span></button></section>
  </div>
  <div id="preferences-data" hidden={section!=='data'}>
   <section className="panel settings-data">
    <h2>Данные</h2>
    <details className="settings-disclosure">
     <summary>Деньги до первой зарплаты</summary>
     <p className="hint">Укажи, если начинал учёт с денег, которые уже были на повседневные траты.</p>
     <form onSubmit={async event=>{
      event.preventDefault();
      if(openingConflict){setConnection('Данные изменились на другом устройстве. Сначала загрузи актуальные значения.');return}
      const balance=Number(openingBalance);
      if(!Number.isFinite(balance)||balance<0){setConnection('Проверь начальную сумму.');return}
      if(await save({...data,cash:{openingDate,openingBalance:balance,incomes:data.cash?.incomes||[]}})){
       openingBase.current={date:openingDate,balance};setOpeningDirty(false);setOpeningConflict(false);setConnection('Сумма до первой зарплаты сохранена.');
      }
     }}>
      <div className="form-grid">
       <QuickDate label="Дата начала учёта" date={openingDate} onChange={value=>{setOpeningDate(value);setOpeningDirty(value!==openingBase.current.date||Number(openingBalance)!==openingBase.current.balance)}} max={today()}/>
       <label>Сумма, BYN<input name="balance" type="number" min="0" step=".01" value={openingBalance} onChange={event=>{setOpeningBalance(event.target.value);setOpeningDirty(openingDate!==openingBase.current.date||Number(event.target.value)!==openingBase.current.balance)}} required/></label>
      </div>
      <button className="secondary" disabled={busy||openingConflict}>Сохранить сумму</button>
      {openingConflict&&<p className="salary-duplicate" role="alert">Начальный баланс изменился на другом устройстве. <button type="button" className="quiet" onClick={reloadOpening}>Загрузить актуальные значения</button></p>}
     </form>
    </details>
    <details className="settings-disclosure">
     <summary>Подключение учёта часов</summary>
     <form onSubmit={async event=>{
      event.preventDefault();
      const url=String(new FormData(event.currentTarget).get('url')).trim();
      setConnecting(true);
      setConnection('');
      try{
       await requestJSON('./hours.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url})},30000);
       setConnection('Источник подключён. Обнови раздел «Часы».');
      }catch(error){setConnection((error as Error).message)}
      finally{setConnecting(false)}
     }}>
      <label>Адрес Google Apps Script<input name="url" type="url" required placeholder="https://script.google.com/macros/s/…/exec"/></label>
      <button className="secondary" disabled={connecting}>Подключить таблицу</button>
     </form>
    </details>
    <div className="settings-actions">
     <a href="/devices" className="secondary">Подключить телефон</a>
     <button type="button" className="secondary" onClick={download}>Скачать копию бюджета</button>
    </div>
    {connection&&<p className="hint" role="status">{connection}</p>}
   </section>
  </div>
 </SwipePages>;
}

function PeriodLimit({data,busy,save}:{data:Data;busy:boolean;save:(next:Data)=>Promise<boolean>}){
 const current=data.periodLimit??null;
 const formatted=current==null?'':String(current).replace('.',',');
 const [draft,setDraft]=useState<{value:string;base:number|null}|null>(null);
 const [message,setMessage]=useState('');
 const value=draft?.value??formatted;
 const conflict=draft!==null&&draft.base!==current;
 return <section className="panel">
  <h2>Общий лимит</h2>
  <form onSubmit={async event=>{
   event.preventDefault();
   const limit=value.trim()?parseAmount(value):null;
   if(conflict)return;
   if(value.trim()&&limit===null){setMessage('Введи сумму больше нуля с точностью до копеек.');return}
   setMessage('');
   if(await save({...data,periodLimit:limit})){setDraft(null);setMessage('Лимит сохранён.')}

  }}>
   <label>Лимит от зарплаты до зарплаты, BYN
    <input inputMode="decimal" value={value} onChange={event=>{setDraft({value:event.target.value,base:draft?draft.base:current});setMessage('')}}/>
   </label>
   <p className="hint">Оставь поле пустым, чтобы снять лимит.</p>
   {message&&<p role="status">{message}</p>}
   {conflict&&<p role="alert">Лимит изменился на другом устройстве. <button type="button" className="quiet" onClick={()=>setDraft(null)}>Загрузить актуальный лимит</button></p>}
   <button type="submit" className="secondary" disabled={busy||conflict}>Сохранить лимит</button>
  </form>
 </section>;
}
