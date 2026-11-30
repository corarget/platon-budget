import {useEffect,useRef,useState} from 'react';
import {Plus, RotateCcw, Trash2} from 'lucide-react';
import {budgetMonth, money, monthLabel, today, type Category, type Data} from './domain';
import {categoryColor} from './chart-utils';

type Draft = {id:number, original:string|null, name:string, limit:string, archived:boolean};
const categoryKey=(name:string)=>name.toLowerCase();

export function updateCategories(data:Data,key:string,drafts:Draft[]):Data {
 const names=new Set<string>();
 const renames=new Map<string,string>();
 const categories:Category[]=drafts.map(row=>{
  const name=row.name.trim(),nameKey=categoryKey(name);
  const limit=Number(row.limit);
  if(!name||name.length>50)throw Error('Заполни названия категорий.');
  if(names.has(nameKey))throw Error('Категория «'+name+'» уже есть в этом месяце.');
  if(!Number.isFinite(limit)||limit<0||limit>1e9||Number(limit.toFixed(2))!==limit)throw Error('Проверь лимит категории «'+name+'».');
  names.add(nameKey);
  if(row.original&&row.original!==name)renames.set(categoryKey(row.original),name);
  return {name,limit,...(row.archived?{archived:true}:{})};
 });
 const transactions=renames.size?data.transactions.map(row=>{
  const name=renames.get(categoryKey(row.category));
  return name&&row.date.startsWith(key)?{...row,category:name}:row;
 }):data.transactions;
 if(transactions.some(row=>row.date.startsWith(key)&&!names.has(categoryKey(row.category)))) {
  throw Error('Категорию с расходами можно перенести в архив.');
 }
 return {...data,transactions,months:{...data.months,[key]:{...budgetMonth(data.months,key),categories}}};
}

type SettingsProps={data:Data,save:(data:Data)=>Promise<boolean>,busy:boolean};

export default function BudgetLimits({data,save,busy}:SettingsProps) {
 const now=today().slice(0,7);
 const [month,setMonth]=useState(now);
 const [notice,setNotice]=useState('');
 const keys=[...new Set([...Object.keys(data.months),now,month])].sort().reverse();
 return <section className="panel settings-budget">
  <header className="settings-panel-heading">
   <h2>Категории и лимиты</h2>
   <label>Месяц<select value={month} disabled={busy} onChange={event=>{setMonth(event.target.value);setNotice('')}}>
    {keys.map(key=><option key={key} value={key}>{monthLabel(key)}</option>)}
   </select></label>
  </header>
  <LimitEditor key={month} data={data} save={save} busy={busy} month={month}/>
  <details className="settings-disclosure">
   <summary>Настроить другой месяц</summary>
   <form onSubmit={event=>{
    event.preventDefault();
    const key=String(new FormData(event.currentTarget).get('month'));
    if(!/^\d{4}-\d{2}$/.test(key)){setNotice('Выбери месяц.');return}
    setMonth(key);setNotice('');
   }}>
    <label>Месяц<input type="month" name="month" required/></label>
    <button className="secondary" disabled={busy}>Открыть месяц</button>
   </form>
  </details>
  {conflict&&<p className="salary-duplicate" role="alert">Категории изменились на другом устройстве. <button type="button" className="quiet" onClick={reload}>Загрузить актуальные категории</button></p>}
  {notice&&<p className="hint" role="status">{notice}</p>}
 </section>;
}

function LimitEditor({data,save,busy,month}:SettingsProps&{month:string}) {
 const config=budgetMonth(data.months,month);
 const [draft,setDraft]=useState<Draft[]|null>(null);
 const [notice,setNotice]=useState(''),[conflict,setConflict]=useState(false);
 const baseSignature=useRef(JSON.stringify(config.categories));
 useEffect(()=>{
  const remote=JSON.stringify(config.categories);
  if(remote===baseSignature.current)return;
  if(draft)setConflict(true);
  else{baseSignature.current=remote;setConflict(false)}
 },[config.categories,draft]);
 function reload(){baseSignature.current=JSON.stringify(config.categories);setDraft(null);setConflict(false);setNotice('')}
 const rows=draft||config.categories.map(({name,limit,archived},id)=>({id,original:name,name,limit:String(limit),archived:!!archived}));
 const used=new Set(data.transactions.filter(row=>row.date.startsWith(month)).map(row=>categoryKey(row.category)));
 const active=rows.filter(row=>!row.archived),archived=rows.filter(row=>row.archived);
 const nextId=()=>Math.max(-1,...rows.map(row=>row.id))+1;
 const update=(id:number,change:Partial<Draft>)=>{
  setDraft(rows.map(row=>row.id===id?{...row,...change}:row));
  setNotice('');
 };
 const remove=(row:Draft)=>{
  if(row.original&&used.has(categoryKey(row.original))) {
   update(row.id,{archived:true});
  } else {
   setDraft(rows.filter(item=>item.id!==row.id));setNotice('');
  }
 };

 return <form className="limit-editor" onSubmit={async event=>{
  event.preventDefault();
  if(conflict){setNotice('Категории изменились на другом устройстве. Сначала загрузи актуальные значения.');return}
  try {
   const next=updateCategories(data,month,rows);
   if(await save(next)){baseSignature.current=JSON.stringify(next.months[month].categories);setDraft(null);setConflict(false);setNotice('Категории сохранены.');}
  } catch(error){setNotice((error as Error).message);}
 }}>
  <fieldset disabled={busy}>
   <p className="hint">Лимит 0 означает «без лимита». Переименование обновит расходы за выбранный месяц.</p>
   <div className="limit-table">
    {active.length>0&&<div className="limit-row limit-labels" aria-hidden="true"><span>Категория</span><span>Лимит, BYN</span></div>}
    {active.map(row=>{
     const hasExpenses=!!row.original&&used.has(categoryKey(row.original));
     const label=(hasExpenses?'Архивировать':'Удалить')+' '+(row.name||'категорию');
     return <div className="limit-row" key={row.id}>
      <div className="limit-name"><i style={{background:categoryColor(row.name)}} aria-hidden="true"/><input required value={row.name} maxLength={50} aria-label={'Название категории '+(row.original||'новой')} onChange={event=>update(row.id,{name:event.target.value})}/></div>
      <input type="number" min="0" max="1000000000" step=".01" aria-label={'Лимит '+(row.name||'новой категории')+' в BYN'} value={row.limit} onChange={event=>update(row.id,{limit:event.target.value})}/>
      <button type="button" className="quiet limit-remove" aria-label={label} title={label} onClick={()=>remove(row)}><Trash2 size={18}/></button>
     </div>;
    })}
    {!active.length&&<p className="hint">Нет активных категорий. Добавь первую, чтобы записывать расходы.</p>}
   </div>
   <button type="button" className="secondary limit-add" disabled={rows.length>=100}
    onClick={()=>{setDraft([...rows,{id:nextId(),original:null,name:'',limit:'',archived:false}]);setNotice('')}}><Plus size={16}/> Добавить категорию</button>
   {archived.length>0&&<details className="settings-disclosure limit-archive">
    <summary>Архив · {archived.length}</summary>
    <p className="hint">Расходы остаются в истории. Эти категории скрыты при вводе.</p>
    {archived.map(row=><div className="fact" key={row.id}><span>{row.name}{Number(row.limit)>0&&' · '+money(Number(row.limit))+' BYN'}</span>
     <button type="button" className="quiet" aria-label={'Вернуть '+row.name} onClick={()=>update(row.id,{archived:false})}><RotateCcw size={15}/> Вернуть</button></div>)}
   </details>}
   <div className="settings-actions">
    <button className="primary" disabled={!draft||conflict}>Сохранить категории</button>
    {draft&&<button type="button" className="quiet" onClick={()=>{setDraft(null);setNotice('')}}>Отменить правки</button>}
   </div>
  </fieldset>
  {notice&&<p className="hint" role="status">{notice}</p>}
 </form>;
}
