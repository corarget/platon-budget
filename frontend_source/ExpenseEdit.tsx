import {useState} from 'react';
import {parseAmount, type Data, type Tx} from './domain';
import {normalizeExpenseAmount} from './expense-amount';

export default function ExpenseEdit({row, months, save, close}: {
 row: Tx;
 months: Data['months'];
 save: (change: Tx, original: Tx) => boolean;
 close: () => void;
}) {
 const [amount, setAmount] = useState(row.amount.toFixed(2).replace('.', ','));
 const [date, setDate] = useState(row.date);
 const [category, setCategory] = useState(row.category);
 const [note, setNote] = useState(row.note || '');
 const [error, setError] = useState('');
 const categories = months[date.slice(0, 7)]?.categories.map(item => item.name) ?? [];
 return <form className="record-editor expense-editor" aria-label="Редактирование расхода" onSubmit={event => {
  event.preventDefault();
  const value = parseAmount(normalizeExpenseAmount(amount));
  if (!value) return setError('Введи сумму больше нуля.');
  if (!months[date.slice(0, 7)]) return setError('Сначала создай этот месяц в настройках.');
  if (!categories.includes(category) && category !== row.category) return setError('Выбери категорию.');
  if (save({...row, amount: value, date, category, note}, row)) close();
 }}>
  <div className="form-grid">
   <label>Сумма, BYN<input inputMode="numeric" value={amount} onChange={event => setAmount(event.target.value)} onBlur={event => setAmount(normalizeExpenseAmount(event.currentTarget.value))} required/></label>
   <label>Дата<input type="date" value={date} onChange={event => setDate(event.target.value)} required/></label>
  </div>
  <label>Категория<select value={category} onChange={event => setCategory(event.target.value)}>
   {[...new Set([...categories, category])].map(name => <option key={name}>{name}</option>)}
  </select></label>
  <label>Примечание<input value={note} onChange={event => setNote(event.target.value)} maxLength={200}/></label>
  {error && <p className="hint" role="alert">{error}</p>}
  <div className="record-editor-actions">
   <button className="primary">Сохранить изменения</button>
   <button className="quiet" type="button" onClick={close}>Отменить</button>
  </div>
 </form>;
}
