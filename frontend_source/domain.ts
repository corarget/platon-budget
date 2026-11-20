export type Category={name:string,limit:number,archived?:boolean};
export type Month={salary:number,categories:Category[],payStart?:number,payEnd?:number};
export type Tx={id:string,date:string,amount:number,category:string,note:string};
export type Income={id:string,month:string,date:string,amount:number,countInBalance?:boolean};
export type Cash={openingDate:string,openingBalance:number,incomes:Income[]};
export type FinancePlan={reserve:number,bills:number,payDate?:string};
export type Data={months:Record<string,Month>,transactions:Tx[],cash?:Cash|null,finance?:FinancePlan};
export function budgetMonth(months:Data['months'],key:string):Month {
 if(months[key])return months[key];
 const previous=Object.keys(months).filter(month=>month<key).sort().at(-1);
 const template=previous?months[previous]:undefined;
 return template?{...template,categories:template.categories.filter(item=>!item.archived)}:{salary:0,categories:[]};
}
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Minsk'}).format(new Date());
export const money=(value:number)=>new Intl.NumberFormat('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
export const monthLabel=(key:string)=>new Date(key+'-02T12:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'}).replace(' г.','');
export const cents=(n:number)=>Math.round(n*100);
export const sum=(rows:{amount:number}[])=>rows.reduce((s,r)=>s+cents(r.amount),0)/100;
export function shiftDate(date:string,days:number):string {
 const base=new Date(date+'T12:00:00Z');
 base.setUTCDate(base.getUTCDate()+days);
 return base.toISOString().slice(0,10);
}
export function calendarWeekStart(date:string):string {
 const weekday=new Date(date+'T12:00:00Z').getUTCDay();
 return shiftDate(date,-((weekday+6)%7));
}
export function cashLedger(data:Data,date:string) {
 const cash=data.cash;
 const setAside=new Map<string,number>();
 if(!cash||date<cash.openingDate)return {balance:null,saved:0,setAside};
 const expenses=data.transactions.filter(row=>row.date>=cash.openingDate&&row.date<=date)
  .sort((a,b)=>a.date.localeCompare(b.date));
 const deposits=cash.incomes.filter(item=>item.countInBalance!==false&&item.date>=cash.openingDate&&item.date<=date)
  .sort((a,b)=>a.date.localeCompare(b.date));
 let index=0,balance=cents(cash.openingBalance),saved=0,lastDeposit='';
 for(const item of deposits){
  while(index<expenses.length&&expenses[index].date<item.date)balance-=cents(expenses[index++].amount);
  if(item.date===lastDeposit){balance+=cents(item.amount);continue}
  const carry=Math.max(0,balance);
  setAside.set(item.id,carry/100);
  saved+=carry;
  balance=cents(item.amount);
  lastDeposit=item.date;
 }
 while(index<expenses.length)balance-=cents(expenses[index++].amount);
 return {balance:balance/100,saved:saved/100,setAside};
}
export function cashAt(data:Data,date:string):number|null {
 return cashLedger(data,date).balance;
}
export function salaryHorizon(data:Data,date:string):{date:string,days:number,overdue:boolean} {
 const key=date.slice(0,7),month=data.months[key];
 const received=data.cash?.incomes.some(i=>i.month===key&&i.date<=date);
 const base=new Date(key+'-01T12:00:00Z');if(received)base.setUTCMonth(base.getUTCMonth()+1);
 const next=base.toISOString().slice(0,7),end=data.months[next]?.payEnd||month?.payEnd||15;
 const target=next+'-'+String(Math.min(end,new Date(base.getUTCFullYear(),base.getUTCMonth()+1,0).getDate())).padStart(2,'0');
 return {date:target,days:Math.max(1,Math.round((Date.parse(target+'T12:00Z')-Date.parse(date+'T12:00Z'))/86400000)+1),overdue:target<date};
}
export function parseAmount(value:string):number|null {const clean=value.trim().replace(/\s/g,'').replace(',','.');if(!/^\d+(?:\.\d{1,2})?$/.test(clean))return null;const n=Number(clean);return Number.isFinite(n)&&n>0&&n<=1e9?n:null;}
export function readPreference<T>(key:string,fallback:T):T{try{const s=localStorage.getItem('platon.'+key);return s===null?fallback:JSON.parse(s)}catch{return fallback}}
export function setPreference(key:string,value:unknown){try{localStorage.setItem('platon.'+key,JSON.stringify(value))}catch{}}

export function groupByDay<T extends {date:string}>(rows:readonly T[]) {
 const days=new Map<string,T[]>();
 for(const row of rows) {
  const day=days.get(row.date);
  if(day) day.push(row);
  else days.set(row.date,[row]);
 }
 return [...days.entries()];
}
