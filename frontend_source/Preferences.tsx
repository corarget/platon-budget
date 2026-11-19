import {useState} from 'react';
import {categoryColor} from './chart-utils';
import {monthLabel,today,type Data} from './domain';
import {requestJSON} from './hour-outbox';
import SalarySettings from './SalarySettings';

export default function Preferences({data,save,busy}:{
 data:Data;
 save:(next:Data)=>Promise<boolean>;
 busy:boolean;
}) {
 const keys=Object.keys(data.months).sort().reverse();
 const current=today().slice(0,7);
 const [month,setMonth]=useState(data.months[current]?current:keys[0]);
 const [notice,setNotice]=useState('');
 const [connection,setConnection]=useState('');
 const [connecting,setConnecting]=useState(false);
 const selected=data.months[month]?month:keys[0];
 const config=data.months[selected];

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
  <div className="settings-grid">
   <SalarySettings data={data} save={save} busy={busy}/>

   <section className="panel settings-budget">
    <header className="settings-panel-heading">
     <h2>Бюджет по месяцам</h2>
     <label>Месяц<select value={selected} onChange={event=>{setMonth(event.target.value);setNotice('')}}>
      {keys.map(key=><option key={key} value={key}>{monthLabel(key)}</option>)}
     </select></label>
    </header>
    <form key={selected} onSubmit={async event=>{
     event.preventDefault();
     const fields=new FormData(event.currentTarget);
     const name=String(fields.get('category')||'').trim();
     const categories=config.categories.map((item,index)=>({...item,limit:Number(fields.get('limit'+index))}));
     if(name&&categories.some(item=>item.name.toLowerCase()===name.toLowerCase())){
      setNotice('Категория с таким названием уже есть.');
      return;
     }
     if(name)categories.push({name,limit:0});
     const payStart=Number(fields.get('start')),payEnd=Number(fields.get('end'));
     if(payStart>payEnd){setNotice('Первый день выплаты должен быть раньше последнего.');return}
     setNotice('');
     if(await save({...data,months:{...data.months,[selected]:{...config,salary:Number(fields.get('salary')),payStart,payEnd,categories}}})){
      setNotice('Бюджет на '+monthLabel(selected)+' сохранён.');
     }
    }}>
     <fieldset disabled={busy}>
      <div className="settings-plan">
       <label>Плановая зарплата, BYN<input name="salary" type="number" min="0" step=".01" defaultValue={config.salary} required/></label>
       <details className="settings-disclosure" onInvalid={event=>{event.currentTarget.open=true}}>
        <summary>Окно выплаты</summary>
        <div className="form-grid">
         <label>С числа<input name="start" type="number" min="1" max="28" defaultValue={config.payStart||5} required/></label>
         <label>По число<input name="end" type="number" min="1" max="28" defaultValue={config.payEnd||15} required/></label>
        </div>
       </details>
      </div>
      <h3>Лимиты по категориям</h3>
      <div className="settings-limits">
       {config.categories.map((item,index)=><label key={item.name}>
        <span><i style={{background:categoryColor(item.name)}}/>{item.name}</span>
        <input name={'limit'+index} type="number" min="0" step=".01" defaultValue={item.limit}
         aria-label={item.name+', лимит в BYN'} required/>
       </label>)}
      </div>
      <label className="settings-new-category">Новая категория<input name="category" maxLength={50}/></label>
      <button type="submit" className="primary">Сохранить бюджет</button>
     </fieldset>
    </form>
    <details className="settings-disclosure">
     <summary>Добавить месяц</summary>
     <form onSubmit={async event=>{
      event.preventDefault();
      const value=String(new FormData(event.currentTarget).get('month'));
      if(data.months[value]){setNotice('Этот месяц уже есть.');return}
      if(await save({...data,months:{...data.months,[value]:{...config,categories:config.categories.map(item=>({...item}))}}})){
       setMonth(value);
       setNotice('Месяц добавлен.');
      }
     }}>
      <label>Месяц<input name="month" type="month" required/></label>
      <button className="secondary" disabled={busy}>Добавить с текущими лимитами</button>
     </form>
    </details>
    {notice&&<p className="hint" role="status">{notice}</p>}
   </section>

   <section className="panel settings-data">
    <h2>Данные</h2>
    <details className="settings-disclosure">
     <summary>Деньги до первой зарплаты</summary>
     <p className="hint">Укажи, если начинал учёт с денег, которые уже были на повседневные траты.</p>
     <form onSubmit={async event=>{
      event.preventDefault();
      const fields=new FormData(event.currentTarget);
      if(await save({...data,cash:{
       openingDate:String(fields.get('date')),openingBalance:Number(fields.get('balance')),incomes:data.cash?.incomes||[],
      }}))setConnection('Сумма до первой зарплаты сохранена.');
     }}>
      <div className="form-grid">
       <label className="hours-date">Дата начала учёта<input name="date" type="date" max={today()} defaultValue={data.cash?.openingDate||today()} required/></label>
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
    <button type="button" className="secondary settings-export" onClick={download}>Скачать копию бюджета</button>
    {connection&&<p className="hint" role="status">{connection}</p>}
   </section>
  </div>
 </>;
}
