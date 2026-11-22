import {LayoutItems} from './LayoutItems';
import {useMemo,useState,type ReactNode} from 'react';
import {dayLabel} from './DayCalendar';
import {groupByDay,money,currencyLabel,sum,today,type Tx} from './domain';
import {emptyFilter,filterExpenses,type ExpenseFilter} from './finance';

const pageSize=60;

function exportExpenses(rows:Tx[]) {
 const cell=(value:string)=>{
  const safe=/^\s*[=+\-@]/.test(value)?"'"+value:value;
  return '"'+safe.replaceAll('"','""')+'"';
 };
 const csv=['Дата;Категория;Примечание;Сумма (BYN)',...rows.map(row=>[
  cell(row.date),cell(row.category),cell(row.note??''),row.amount.toFixed(2).replace('.',','),
 ].join(';'))].join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;
 link.download='expenses-'+today()+'.csv';
 link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function ExpenseHistory({transactions,initialFilter,renderExpense,closeEditor}:{
 transactions:Tx[];
 initialFilter:ExpenseFilter;
 renderExpense:(row:Tx,history:boolean)=>ReactNode;
 closeEditor:()=>void;
}) {
 const [filter,setFilter]=useState(initialFilter);
 const [limit,setLimit]=useState(pageSize);
 const categories=useMemo(()=>[...new Set(transactions.map(row=>row.category))].sort((a,b)=>a.localeCompare(b,'ru')),[transactions]);
 const results=useMemo(()=>filterExpenses(transactions,filter).reverse().sort((a,b)=>b.date.localeCompare(a.date)),[transactions,filter]);
 const total=useMemo(()=>sum(results),[results]);
 function apply(next:ExpenseFilter) {
  setFilter(next);
  setLimit(pageSize);
  closeEditor();
 }
 return <section className="panel journal-panel finance-journal">
  <div className="panel-heading journal-header">
   <div><h2>Журнал расходов</h2><p className="hint layout-inline-facts" role="status"><LayoutItems group="moneyHistory" items={{count:<span>{results.length} записей</span>,total:<span>{money(total)} {currencyLabel()}</span>}}/></p></div>
   <div className="history-filters">
    <label>Поиск<input type="search" placeholder="Категория, примечание или дата" value={filter.query}
     onChange={e=>apply({...filter,query:e.target.value})}/></label>
    <label>Категория<select value={filter.category} onChange={e=>apply({...filter,category:e.target.value})}>
     <option value="">Все категории</option>
     {categories.map(category=><option key={category}>{category}</option>)}
    </select></label>
    <div className="history-pair">
     <label>С даты<input type="date" value={filter.from} onChange={e=>apply({...filter,from:e.target.value})}/></label>
     <label>По дату<input type="date" value={filter.to} onChange={e=>apply({...filter,to:e.target.value})}/></label>
    </div>
    <div className="history-pair">
     <label>От, BYN<input type="number" min="0" step=".01" value={filter.min} onChange={e=>apply({...filter,min:e.target.value})}/></label>
     <label>До, BYN<input type="number" min="0" step=".01" value={filter.max} onChange={e=>apply({...filter,max:e.target.value})}/></label>
    </div>
    <div className="history-actions">
     <button type="button" className="secondary mini" onClick={()=>apply(emptyFilter)}>Сбросить</button>
     <button type="button" className="quiet" disabled={!results.length} onClick={()=>exportExpenses(results)}>Скачать CSV</button>
    </div>
   </div>
  </div>
  <div className="journal-days">{groupByDay(results.slice(0,limit)).map(([day,items])=>
   <section className="journal-day" key={day}>
    <header><h3>{dayLabel(day)} {day.slice(0,4)}</h3><LayoutItems group="moneyHistory" items={{dayTotal:<b>{money(sum(results.filter(row=>row.date===day)))} {currencyLabel()}</b>}}/></header>
    <div className="record-list">{items.map(item=>renderExpense(item,true))}</div>
   </section>)}
   {results.length>limit&&<button type="button" className="secondary" onClick={()=>setLimit(value=>value+pageSize)}>Показать ещё</button>}
   {!results.length&&<p className="empty">По этим условиям расходов нет.</p>}
  </div>
 </section>;
}
