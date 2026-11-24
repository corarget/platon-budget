import {useState} from 'react';
import {today,type Data} from './domain';
import {requestJSON} from './hour-outbox';
import QuickDate from './QuickDate';
import SalarySettings from './SalarySettings';
import BudgetLimits from './BudgetLimits';
import ApplePaySettings from './ApplePaySettings';
import AppearanceEditor from './AppearanceEditor';

export default function Preferences({data,save,busy,refreshBudget}:{
 data:Data;
 save:(next:Data)=>Promise<boolean>;
 busy:boolean;
 refreshBudget:()=>void;
}) {
 const [openingDate,setOpeningDate]=useState(data.cash?.openingDate||today());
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

 return <>
  <header className="page-heading"><h1>Настройки</h1></header>
  <AppearanceEditor/>
  <div className="settings-grid">
   <SalarySettings data={data} save={save} busy={busy}/>

   <BudgetLimits data={data} save={save} busy={busy}/>

   <ApplePaySettings refreshBudget={refreshBudget}/>

   <section className="panel settings-data">
    <h2>Данные</h2>
    <details className="settings-disclosure">
     <summary>Деньги до первой зарплаты</summary>
     <p className="hint">Укажи, если начинал учёт с денег, которые уже были на повседневные траты.</p>
     <form onSubmit={async event=>{
      event.preventDefault();
      const fields=new FormData(event.currentTarget);
      if(await save({...data,cash:{
       openingDate,openingBalance:Number(fields.get('balance')),incomes:data.cash?.incomes||[],
      }}))setConnection('Сумма до первой зарплаты сохранена.');
     }}>
      <div className="form-grid">
       <QuickDate label="Дата начала учёта" date={openingDate} onChange={setOpeningDate} max={today()}/>
       <label>Сумма, BYN<input name="balance" type="number" min="0" step=".01" defaultValue={data.cash?.openingBalance||0} required/></label>
      </div>
      <button className="secondary" disabled={busy}>Сохранить сумму</button>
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
       setConnection('Источник подключён. Обнови раздел «Время».');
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
 </>;
}
