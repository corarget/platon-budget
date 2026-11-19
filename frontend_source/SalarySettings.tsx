import {useState} from 'react';
import {cashLedger,money,monthLabel,parseAmount,today,type Data} from './domain';
import {newTransactionId} from './ids';
import {recordSalary,workedMonthForPayDate} from './paycycle';

export default function SalarySettings({data,save,busy}:{
 data:Data;
 save:(data:Data)=>Promise<boolean>;
 busy:boolean;
}) {
 const receipts=data.cash?.incomes||[];
 const todayKey=today(),current=receipts.find(item=>item.date.startsWith(todayKey.slice(0,7)));
 const [date,setDate]=useState(current?.date||'');
 const [amount,setAmount]=useState(current?String(current.amount):'');
 const [message,setMessage]=useState('');
 const {saved,setAside}=cashLedger(data,todayKey);
 const existing=receipts.find(item=>item.date.slice(0,7)===date.slice(0,7));
 const workedMonth=date?workedMonthForPayDate(date):'';
 const planned=workedMonth?data.months[workedMonth]?.salary:undefined;
 function changeDate(value:string,fromHistory=false) {
  setDate(value);
  setMessage('');
  if(!fromHistory&&value.slice(0,7)===date.slice(0,7))return;
  const saved=receipts.find(item=>item.date.slice(0,7)===value.slice(0,7));
  const plannedAmount=value?data.months[workedMonthForPayDate(value)]?.salary:undefined;
  setAmount(saved?String(saved.amount):plannedAmount?String(plannedAmount):'');
 }

 return <section className="panel salary-settings">
  <h2>Зарплата</h2>
  <p className="hint">Запиши фактическую выплату, чтобы начать новый период.</p>
  <form onSubmit={async event=>{
   event.preventDefault();
   const value=parseAmount(amount);
   if(!date||date>today()||!value){setMessage('Проверь дату поступления и сумму.');return}
   try{
    const next=recordSalary(data,{
     id:existing?.id||newTransactionId(),
     date,month:date.slice(0,7),amount:value,
     countInBalance:existing?.countInBalance!==false,
    });
    if(await save(next))setMessage('Зарплата сохранена.');
   }catch(error){setMessage((error as Error).message)}
  }}>
   <fieldset disabled={busy}>
    <div className="form-grid">
     <label className="hours-date">Дата поступления<input type="date" required min={data.cash?.openingDate} max={todayKey} value={date} onChange={e=>changeDate(e.target.value)}/></label>
     <label>Сумма, BYN<input inputMode="decimal" required value={amount} onChange={e=>{setAmount(e.target.value);setMessage('')}}/></label>
    </div>
    {planned!==undefined&&planned>0&&<p className="hint">План за {monthLabel(workedMonth)} · {money(planned)} BYN</p>}
    {((date===data.cash?.openingDate&&(data.cash?.openingBalance||0)>0)||existing?.countInBalance===false)&&<p className="hint">Эта сумма уже учтена в балансе.</p>}
    <button className="primary">Сохранить выплату</button>
    {message&&<p className="hint" role="status">{message}</p>}
   </fieldset>
  </form>
  {receipts.length>0&&<details className="salary-history">
   <summary>История поступлений</summary>
   <p className="hint">Отложено всего · {money(saved)} BYN</p>
   <div className="salary-history-scroll"><table className="salary-receipts">
    <thead><tr><th scope="col">Дата</th><th scope="col">Зарплата, BYN</th><th scope="col">Отложено, BYN</th><th scope="col">Действия</th></tr></thead>
    <tbody>{[...receipts].sort((a,b)=>b.date.localeCompare(a.date)).map(item=><tr key={item.id}>
     <td>{new Date(item.date+'T12:00').toLocaleDateString('ru-RU')}</td>
     <td>{money(item.amount)}{item.countInBalance===false&&<small>Уже учтено</small>}</td>
     <td>{money(setAside.get(item.id)||0)}</td>
     <td>
      <button className="quiet" type="button" disabled={busy} onClick={()=>changeDate(item.date,true)}>Изменить</button>
      <button className="quiet" type="button" disabled={busy} onClick={async()=>{
       if(!confirm('Удалить это поступление?')||!data.cash)return;
       if(await save({...data,cash:{...data.cash,incomes:receipts.filter(receipt=>receipt.id!==item.id)}})){
        if(existing?.id===item.id){setDate('');setAmount('')}
        setMessage('Поступление удалено.');
       }
      }}>Удалить</button>
     </td>
    </tr>)}</tbody>
   </table></div>
  </details>}
 </section>;
}
