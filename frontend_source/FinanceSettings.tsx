import type {ReactNode} from 'react';
import type {LayoutTarget} from './LayoutItems';
import {useState,type FormEvent} from 'react';
import {type Data} from './domain';

export default function FinanceSettings({data,save,busy,layoutTarget,widgetControls}:{
 data:Data;
 save:(next:Data)=>Promise<boolean>;
 busy:boolean;
 layoutTarget?:LayoutTarget;widgetControls?:ReactNode;
}) {
 const [message,setMessage]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const values=new FormData(event.currentTarget);
  const payDate=String(values.get('payDate')??'');
  setMessage('');
  if(await save({...data,finance:{reserve:Number(values.get('reserve')),bills:Number(values.get('bills')),...(payDate?{payDate}:{})}})) {
   setMessage('План сохранён.');
  }
 }
 return <section {...layoutTarget} className={'panel finance-settings'+(widgetControls?' has-widget-controls':'')}>{widgetControls}
  <h2>План до зарплаты</h2>
  <p className="hint">Укажи ещё не оплаченные расходы. Когда запишешь платёж в журнал, уменьши эту сумму.</p>
  <form onSubmit={submit}>
   <div className="form-grid">
    <label>Обязательные платежи, BYN<input name="bills" type="number" min="0" max="1000000000" step=".01" defaultValue={data.finance?.bills??0} required/></label>
    <label>Резерв, BYN<input name="reserve" type="number" min="0" max="1000000000" step=".01" defaultValue={data.finance?.reserve??0} required/></label>
   </div>
   <label>Ожидаемая дата выплаты<input name="payDate" type="date" defaultValue={data.finance?.payDate??''}/></label>
   <p className="hint">Без точной даты используется последний день настроенного окна выплат.</p>
   <button className="secondary" disabled={busy}>Сохранить план</button>
   {message&&<p className="hint" role="status">{message}</p>}
  </form>
 </section>;
}
