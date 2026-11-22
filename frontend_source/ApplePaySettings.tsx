import {useEffect,useState,type FormEvent} from 'react';
import {money} from './domain';
import {requestJSON} from './hour-outbox';

type Pending = {id:string;merchant:string;purchased_at:string;amount:number;currency:string|null};
type Delivery = {received_at:string;status:'test'|'pending'|'posted'|'discarded'|'error';detail:string|null};
type Settings = {enabled:boolean;pending:Pending[];delivery?:Delivery|null};
const deliveryLabels:Record<Delivery['status'],string> = {
 test:'Тест связи пройден — покупка не импортирована',
 pending:'Покупка ждёт уточнения суммы',
 posted:'Покупка добавлена в расходы',
 discarded:'Покупка исключена из импорта',
 error:'Сервер получил запрос с ошибкой',
};
const displayDate = new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Minsk',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const endpoint = '/api/apple-pay/settings';

export default function ApplePaySettings({refreshBudget}:{refreshBudget:()=>void}) {
 const [state,setState]=useState<Settings|null>(null);
 const [key,setKey]=useState('');
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState('');
 const [message,setMessage]=useState('');
 const url=location.origin+'/api/apple-pay';

 async function load(){
  const {result}=await requestJSON(endpoint,{cache:'no-store'});
  setState(result as Settings);
 }
 useEffect(()=>{
  load().catch(error=>setMessage(error.message));
 },[]);

 async function update(action:'create'|'revoke'|'approve'|'discard',id?:string,amount?:string) {
  if(busy)return;
  setBusy(true);setNotice('');setMessage('');
  try{
   const {result}=await requestJSON(endpoint,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,amount}),
   });
   if(action==='create')setKey(result.key);
   if(action==='revoke')setKey('');
   if(action==='approve'){
    if(result.status!=='posted')setMessage('Покупка уже исключена из импорта.');
    else{setNotice('Расход добавлен.');refreshBudget();}
   }
   await load();
  }catch(error){setMessage(error instanceof Error?error.message:'Не удалось сохранить изменения.');}
  finally{setBusy(false);}
 }
 function approve(event:FormEvent<HTMLFormElement>,id:string){
  event.preventDefault();
  update('approve',id,String(new FormData(event.currentTarget).get('amount')||''));
 }

 return <section className="panel apple-pay-settings" id="apple-pay">
  <div className="panel-heading">
   <h2>Apple Pay</h2>
   <button type="button" className="quiet mini" disabled={busy}
    onClick={()=>load().catch(error=>setMessage(error.message))}>Обновить</button>
  </div>
  <p className="hint">Оплаты в BYN добавляются в расходы как «Apple Pay». Для остальных покупок укажи сумму списания в BYN.</p>
  {state?.enabled&&<div className="apple-pay-delivery" aria-live="polite">
   <b>{state.delivery?deliveryLabels[state.delivery.status]:'Запросов от команды пока нет'}</b>
   {state.delivery?<p className="hint">{displayDate.format(new Date(state.delivery.received_at))}{state.delivery.detail?' · '+state.delivery.detail:''}</p>:
    <p className="hint">Запусти «ApplePay-Budget» вручную на iPhone, затем нажми «Обновить» здесь.</p>}
  </div>}
  {state?.delivery?.status==='test'&&<p className="hint">Это только проверка соединения: расход не создаётся. Для импорта реальных покупок автоматизация должна отправлять данные транзакции без поля <code>test</code>.</p>}
  {state&&<div className="settings-actions">
   <button type="button" className="secondary" disabled={busy}
    onClick={()=>{if(!state.enabled||confirm('Заменить ключ? В «Командах» нужно будет обновить его.'))update('create');}}>
    {state.enabled?'Заменить ключ':'Создать ключ для «Команд»'}
   </button>
   {state.enabled&&<button type="button" className="quiet" disabled={busy}
    onClick={()=>{if(confirm('Отключить импорт новых покупок Apple Pay?'))update('revoke');}}>Отключить</button>}
  </div>}
  {key&&<div className="shortcut-key">
   <label>Значение заголовка Authorization<input readOnly value={'Bearer '+key} onFocus={event=>event.currentTarget.select()}/></label>
   <button type="button" className="secondary" onClick={async()=>{
    try{await navigator.clipboard.writeText('Bearer '+key);setNotice('Ключ скопирован.');}
    catch{setMessage('Выдели значение и скопируй его вручную.');}
   }}>Копировать</button>
  </div>}
  <details className="settings-disclosure">
   <summary>Как подключить «Команды»</summary>
   <ol className="shortcut-steps">
    <li>Создай автоматизацию «Транзакция» или «Wallet», выбери карты МТБанка и Приора и включи «Запускать немедленно».</li>
    <li>Добавь «Форматировать дату». Выбери текущую дату и формат ISO 8601 со временем.</li>
    <li>Добавь «Получить содержимое URL». Адрес: <code>{url}</code>. Метод: <code>POST</code>. В заголовке <code>Authorization</code> вставь значение, показанное после создания ключа.</li>
    <li>Тело запроса: JSON. Добавь <code>amount</code> (число из «Ввода команды → Сумма»), <code>merchant</code> (текст из «Ввода команды → Продавец»), <code>purchasedAt</code> (отформатированная дата) и <code>currency</code> (код фактической валюты, если доступен).</li>
   </ol>
   <p className="hint">Если команда получает только сумму, оставь поле <code>currency</code> пустым. Укажи <code>BYN</code> вручную, только если все оплаты этой автоматизации в BYN.</p>
   <p className="hint">Если собираешь команду вручную, для проверки отправь JSON <code>{'{"test":true}'}</code>. После проверки убери поле <code>test</code>, чтобы покупки сохранялись.</p>
  </details>
  {!!state?.pending.length&&<div className="apple-pay-pending">
   <h3>Уточнить сумму в BYN</h3>
   {state.pending.map(item=><form className="apple-pay-row" key={item.id} onSubmit={event=>approve(event,item.id)}>
    <div><b>{item.merchant}</b><p className="hint">{money(item.amount)} {item.currency||'· валюта не указана'} · {displayDate.format(new Date(item.purchased_at))}</p></div>
    <label>Списано в BYN<input name="amount" inputMode="decimal" required defaultValue={item.currency==='BYN'?item.amount:''}/></label>
    <button className="secondary" type="submit" disabled={busy}>Добавить</button>
    <button className="quiet" type="button" disabled={busy}
      onClick={()=>{if(confirm('Убрать покупку из очереди?'))update('discard',item.id);}}>Убрать</button>
   </form>)}
  </div>}
  {notice&&<p className="hint" role="status">{notice}</p>}
  {message&&<p className="hint" role="alert">{message}</p>}
 </section>;
}
