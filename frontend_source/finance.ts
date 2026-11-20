import {cents,shiftDate,sum,type Data,type Tx} from './domain';
import {expenseWindow} from './expense-window';
import {payCycle} from './paycycle';

const dayMillis=86400000;
const daysBetween=(from:string,to:string)=>
 Math.round((Date.parse(to+'T12:00Z')-Date.parse(from+'T12:00Z'))/dayMillis);

function monthBefore(date:string) {
 return shiftDate(date.slice(0,7)+'-01',-1).slice(0,7);
}

function monthEnd(date:string) {
 return shiftDate(shiftDate(date.slice(0,7)+'-01',32).slice(0,7)+'-01',-1);
}
function nextMonth(month:string) {
 return shiftDate(month+'-01',32).slice(0,7);
}
function recurringDate(month:string,day:number) {
 const last=Number(monthEnd(month+'-01').slice(-2));
 return month+'-'+String(Math.min(last,Math.max(1,day))).padStart(2,'0');
}
export function upcomingRecurring(data:Data,date:string,payDate:string) {
 const result:{item:NonNullable<Data['recurring']>[number],due:string}[]=[];
 for(const item of data.recurring||[]) {
  if(!item.active)continue;
  let month=date.slice(0,7);
  for(let index=0;index<3;index++) {
   const due=recurringDate(month,item.day);
   const paid=(item.paidMonths||[]).includes(month);
   if(!paid&&due<=payDate&&(due>=date||month===date.slice(0,7))) {
    result.push({item,due:due<date?date:due});
   }
   month=nextMonth(month);
  }
 }
 return result.sort((a,b)=>a.due.localeCompare(b.due));
}

export function expenseOverview(data:Data,date:string) {
 const month=date.slice(0,7), start=month+'-01', previous=monthBefore(date);
 const previousEnd=previous+'-'+String(Math.min(Number(date.slice(-2)),Number(monthEnd(previous+'-01').slice(-2)))).padStart(2,'0');
 const rows=data.transactions.filter(row=>row.date>=start&&row.date<=date);
 const current=sum(rows),week=expenseWindow(data,date);
 const trackedFrom=data.transactions.reduce((first,row)=>!first||row.date<first?row.date:first,data.cash?.openingDate??'');
 const historyStart=trackedFrom&&trackedFrom>start?trackedFrom:start;
 const elapsed=trackedFrom&&historyStart<=date?daysBetween(historyStart,date)+1:0;
 const daily=elapsed?current/elapsed:null;
 const priorMonth=trackedFrom&&trackedFrom<=previous+'-01'
  ?sum(data.transactions.filter(row=>row.date>=previous+'-01'&&row.date<=previousEnd)):null;

 const referenceStart=shiftDate(date,-35),referenceEnd=shiftDate(date,-8);
 const completedWeek=data.transactions.filter(row=>row.date>=shiftDate(date,-7)&&row.date<date);
 const baseline=data.transactions.filter(row=>row.date>=referenceStart&&row.date<=referenceEnd);
 const unusual=trackedFrom&&trackedFrom<=referenceStart
  ?[...new Set(completedWeek.map(row=>row.category))].map(category=>{
   const actual=sum(completedWeek.filter(row=>row.category===category));
   const expected=sum(baseline.filter(row=>row.category===category))/4;
   return {category,actual,expected,delta:actual-expected};
  }).filter(item=>item.expected>0&&item.delta>=Math.max(10,item.expected*.3)).sort((a,b)=>b.delta-a.delta)[0]
  :undefined;
 return {rows,current,week,daily,priorMonth,unusual,averageCheck:rows.length?current/rows.length:null,
  monthForecast:elapsed>=7&&daily!==null?current+daily*daysBetween(date,monthEnd(date)):null};
}

export function financeOverview(data:Data,date:string) {
 const month=date.slice(0,7);
 const incomes=data.cash?.incomes??[];
 const cycle=payCycle(data,date);
 const override=data.finance?.payDate;
 const paidAfterOverrideMonth=override&&incomes.some(income=>income.date<=date&&income.date.slice(0,7)>=override.slice(0,7));
 const payDate=override&&!paidAfterOverrideMonth?override:cycle.target;
 const overdue=payDate<date;
 const days=Math.max(1,daysBetween(date,payDate));
 const todaySpent=sum(data.transactions.filter(row=>row.date===date));
 const balance=cycle.balance;
 const reserve=data.finance?.reserve??0;
 const recurringItems=upcomingRecurring(data,date,payDate);
 const recurringDue=sum(recurringItems.map(row=>({amount:row.item.amount})));
 const bills=(data.finance?.bills??0)+recurringDue;
 const available=balance===null?null:(cents(balance)-cents(reserve)-cents(bills))/100;
 const safeToday=available===null||overdue?null:Math.max(0,Math.floor((cents(available)+cents(todaySpent))/days)-cents(todaySpent))/100;
 const recentStart=shiftDate(date,-7);
 const hasHistory=(data.cash?.openingDate ?? '9999-12-31')<=recentStart||data.transactions.some(row=>row.date<=recentStart);
 const dailyHistory=sum(data.transactions.filter(row=>row.date>=recentStart&&row.date<date))/7;
 const expectedSpending=dailyHistory*(days-1)+Math.max(0,dailyHistory-todaySpent);
 const paceForecast=available===null||overdue||!hasHistory?null:(cents(available)-cents(expectedSpending))/100;
 return {balance,bills,reserve,recurringDue,recurringItems,available,safeToday,payDate,overdue,days,paceForecast,
  income:sum(incomes.filter(row=>row.date.startsWith(month)&&row.date<=date))};
}

export type ExpenseFilter={query:string,category:string,from:string,to:string,min:string,max:string};
export const emptyFilter:ExpenseFilter={query:'',category:'',from:'',to:'',min:'',max:''};

export function filterExpenses(rows:Tx[],filter:ExpenseFilter) {
 const query=filter.query.trim().toLocaleLowerCase('ru-RU');
 const minimum=filter.min===''?0:Number(filter.min);
 const maximum=filter.max===''?Infinity:Number(filter.max);
 return rows.filter(row=>
  (!filter.from||row.date>=filter.from)&&(!filter.to||row.date<=filter.to)&&
  (!filter.category||row.category===filter.category)&&row.amount>=minimum&&row.amount<=maximum&&
  (!query||[row.category,row.note??'',row.date].some(value=>value.toLocaleLowerCase('ru-RU').includes(query)))
 );
}
