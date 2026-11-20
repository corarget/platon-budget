import {budgetMonth,Data,Tx,Income} from './domain';
import {recordSalary} from './paycycle';
import {requestJSON} from './hour-outbox';
export type ExpenseJob={id:string,entry:Tx,original:Tx|null,income?:Income,originalIncome?:Income|null,status:'queued'|'sending'|'failed',error?:string};
export function expenseJobs():ExpenseJob[]{try{const jobs=JSON.parse(localStorage.getItem('platon.expenseOutbox')||'[]');return Array.isArray(jobs)?jobs.filter(j=>j?.id&&j.entry?.id===j.id&&typeof j.entry?.amount==='number'&&['queued','sending','failed'].includes(j.status)).map(j=>j.status==='sending'?{...j,status:'failed',error:'Отправка прервалась. Сохранение не подтверждено — можно повторить.'}:j):[]}catch{return []}}
export function persistExpenses(jobs:ExpenseJob[]):boolean{try{localStorage.setItem('platon.expenseOutbox',JSON.stringify(jobs));return true}catch{return false}}
const equal=(a:Tx,b:Tx)=>a.id===b.id&&a.date===b.date&&a.amount===b.amount&&a.category===b.category&&(a.note||'')===(b.note||'');
export function applyExpense(data:Data,job:ExpenseJob):Data{
 if(job.income){const next=recordSalary(data,job.income),old=data.cash?.incomes.find(i=>i.date.slice(0,7)===job.income!.date.slice(0,7)),saved=next.cash!.incomes.find(i=>i.date.slice(0,7)===job.income!.date.slice(0,7));if(old&&saved&&old.id===saved.id&&old.date===saved.date&&old.amount===saved.amount&&old.countInBalance===saved.countInBalance&&old.month===saved.month&&data.months[saved.month])return data;if(job.originalIncome!==undefined){const original=job.originalIncome,same=original&&old&&original.id===old.id&&original.date===old.date&&original.amount===old.amount&&(original.countInBalance!==false)===(old.countInBalance!==false);if(original?!same:!!old)throw Error('Поступление уже изменено на другом устройстве. Обнови бюджет перед подтверждением зарплаты.')}return next}
 const existing=data.transactions.find(t=>t.id===job.id);
 if(existing&&equal(existing,job.entry))return data;
 if(job.original){if(!existing||!equal(existing,job.original))throw Error('Расход уже изменён или удалён на другом устройстве. Обнови данные перед редактированием.');}
 else if(existing)throw Error('Запись с этим идентификатором уже существует.');
 const key=job.entry.date.slice(0,7),month=budgetMonth(data.months,key);
 const category=month.categories.find(item=>item.name.toLowerCase()===job.entry.category.toLowerCase());
 const sameCategory=job.original?.date.slice(0,7)===key&&job.original.category===job.entry.category;
 if(!category||(category.archived&&!sameCategory))throw Error('Категория больше недоступна. Обнови список категорий.');
 const months=data.months[key]?data.months:{...data.months,[key]:month};
 const cash=data.cash&&data.cash.openingDate>job.entry.date&&data.cash.openingBalance===0
  ?{...data.cash,openingDate:job.entry.date}:data.cash;
 if(cash&&job.entry.date<cash.openingDate)throw Error('Дата расхода раньше даты начала учёта.');
 return {...data,months,cash,transactions:existing?data.transactions.map(t=>t.id===job.id?job.entry:t):[...data.transactions,job.entry]};
}
export async function syncExpense(job:ExpenseJob):Promise<{data:Data,revision:number}>{
 const deadline=Date.now()+40000,remaining=(max:number)=>{const n=deadline-Date.now();if(n<=0)throw Error('Сервер не ответил вовремя. Расход сохранён для повтора.');return Math.min(n,max)};
 for(let attempt=0;attempt<2;attempt++){
  const {result:current,response}=await requestJSON('./budget.ashx',{cache:'no-store'},remaining(12000));
  if(response.headers.get('X-Platon-Offline'))throw Error('Нет сети. Расход сохранён для повтора.');
  const next=applyExpense(current.data,job);if(next===current.data)return current;
  try{const {result:r}=await requestJSON('./budget.ashx',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:next,revision:current.revision})},remaining(20000));if(r.revision!==current.revision+1)throw Error('Сохранение расхода не подтверждено');return {data:r.data||next,revision:r.revision}}catch(e:any){if(e.status!==409||attempt===1)throw e}
 }
 throw Error('Не удалось сохранить расход');
}
