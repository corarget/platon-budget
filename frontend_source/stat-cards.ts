import {currencyLabel,money,shiftDate,sum,today,type Data} from './domain';
import {financeOverview} from './finance';
import {newTransactionId} from './ids';
import type {HoursOverview} from './Overview';

export const periods={
 today:'Сегодня',week:'Последние 7 дней',rolling:'Последние 30 дней',
 month:'Этот месяц',previousMonth:'Прошлый месяц',workWeek:'С начала недели',
} as const;
type Period=keyof typeof periods;
type Topic='expenses'|'budget'|'work';
export const topics:Record<Topic,string>={expenses:'Расходы',budget:'Бюджет',work:'Работа'};
const expensePeriods=['week','rolling','month','previousMonth','today'] as const;
type MetricDefinition={title:string;description:string;topic:Topic;periods:readonly Period[];chart?:boolean;filter?:boolean;comparison?:boolean};

export const catalog={
 spending:{title:'Сумма расходов',description:'Сколько потрачено за выбранные даты.',topic:'expenses',periods:expensePeriods,chart:true,filter:true,comparison:true},
 count:{title:'Количество расходов',description:'Сколько записей попало в выбранный период.',topic:'expenses',periods:expensePeriods,chart:true,filter:true,comparison:true},
 average:{title:'Средний чек',description:'Сумма расходов, разделённая на количество записей.',topic:'expenses',periods:expensePeriods,filter:true,comparison:true},
 perDay:{title:'В среднем за день',description:'Сумма расходов, разделённая на число календарных дней.',topic:'expenses',periods:expensePeriods,filter:true,comparison:true},
 income:{title:'Поступления',description:'Фактически полученные деньги по записям о поступлениях.',topic:'budget',periods:expensePeriods,chart:true,comparison:true},
 balance:{title:'Баланс по учёту',description:'Остаток по начальному балансу, поступлениям и расходам на сегодня.',topic:'budget',periods:[]},
 allowance:{title:'Безопасно доступно сегодня',description:'Дневной лимит с учётом расходов до зарплаты и резерва.',topic:'budget',periods:[]},
 untilPay:{title:'Доступно до зарплаты',description:'Сколько остаётся до следующей выплаты после обязательных расходов и резерва.',topic:'budget',periods:[]},
 hours:{title:'Рабочие часы',description:'Длительность записей из журнала рабочего времени.',topic:'work',periods:['month','workWeek','today','previousMonth']},
} as const satisfies Record<string,MetricDefinition>;
export type Metric=keyof typeof catalog;

export type StatScreen='overview'|'analytics';
export type StatCard={
 id:string; metric:Metric; period:Period; view:'number'|'chart'; compare:boolean;
 category:string; title:string; width:'half'|'full';
};
export type StatSource={budget:Data|null;hours:HoursOverview|null};
type StatLayouts=Partial<Record<StatScreen,StatCard[]>>;
const storageKey='platon.statCards.v1';
const changeEvent='platon-stat-cards-change';
const dayMs=86400000;

export function isStatScreen(page:string):page is StatScreen {
 return page==='overview'||page==='analytics';
}
export const statWidgetId=(id:string)=>'stat:'+id;
export const statIdFromWidget=(id:string)=>id.startsWith('stat:')?id.slice(5):undefined;
export const statTitle=(card:StatCard)=>card.title.trim()||catalog[card.metric].title;

export function metricInfo(metric:Metric):MetricDefinition {
 return catalog[metric];
}
export function newStatCard(metric:Metric):StatCard {
 return {id:newTransactionId(),metric,period:metricInfo(metric).periods[0]??'today',view:'number',compare:false,category:'',title:'',width:'half'};
}
function readCard(value:unknown):StatCard|null {
 if(!value||typeof value!=='object')return null;
 const item=value as Partial<StatCard>;
 if(typeof item.id!=='string'||typeof item.metric!=='string'||!Object.hasOwn(catalog,item.metric))return null;
 const info=metricInfo(item.metric);
 const fallback=info.periods[0]??'today';
 return {
  id:item.id,metric:item.metric,period:item.period&&info.periods.includes(item.period)?item.period:fallback,
  view:info.chart&&item.view==='chart'?'chart':'number',
  compare:!!info.comparison&&item.compare===true,
  category:info.filter&&typeof item.category==='string'?item.category:'',
  title:typeof item.title==='string'?item.title.trim().slice(0,64):'',
  width:item.width==='full'?'full':'half',
 };
}

export function readStatLayouts():StatLayouts {
 try {
  const data=JSON.parse(localStorage.getItem(storageKey)??'{}');
  const result:StatLayouts={};
  for(const page of ['overview','analytics'] as const){
   const cards:unknown[]=Array.isArray(data?.[page])?data[page]:[];
   const unique=new Map<string,StatCard>();
   for(const entry of cards){
    const card=readCard(entry);
    if(card)unique.set(card.id,card);
   }
   result[page]=[...unique.values()];
  }
  return result;
 }catch{return {}}
}

export function writeStatCards(page:StatScreen,cards:StatCard[]):boolean {
 try {
  localStorage.setItem(storageKey,JSON.stringify({...readStatLayouts(),[page]:cards}));
 }catch{return false}
 window.dispatchEvent(new Event(changeEvent));
 return true;
}
export function subscribeStatCards(refresh:()=>void) {
 const onStorage=(event:StorageEvent)=>{if(event.key===storageKey||event.key===null)refresh()};
 window.addEventListener(changeEvent,refresh);
 window.addEventListener('storage',onStorage);
 return ()=>{
  window.removeEventListener(changeEvent,refresh);
  window.removeEventListener('storage',onStorage);
 };
}

function dayCount(from:string,to:string) {
 return Math.round((Date.parse(to)-Date.parse(from))/dayMs)+1;
}

export function dateRange(period:Period,now:string):[string,string] {
 const monthStart=now.slice(0,7)+'-01';
 if(period==='previousMonth'){
  const last=shiftDate(monthStart,-1);
  return [last.slice(0,7)+'-01',last];
 }
 const weekday=new Date(now+'T00:00:00Z').getUTCDay();
 const offset=period==='week'?6:period==='rolling'?29:period==='workWeek'?(weekday+6)%7:0;
 return [period==='month'?monthStart:shiftDate(now,-offset),now];
}

const dateFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short',timeZone:'UTC'});
export function shortDate(value:string) {
 return dateFormat.format(new Date(value+'T00:00:00Z'));
}

type Point={date:string;value:number};
export type StatSnapshot={value:number|null;previous:number|null;points:Point[];range:string};
function aggregate(metric:Metric,values:{amount:number}[],days:number):number|null {
 if(metric==='count')return values.length;
 if(metric==='average')return values.length?sum(values)/values.length:null;
 return sum(values)/(metric==='perDay'?days:1);
}

export function snapshot(card:StatCard,{budget,hours}:StatSource,now=today()):StatSnapshot {
 const [from,to]=dateRange(card.period,now);
 const info=metricInfo(card.metric);
 const range=info.periods.length?(from===to?shortDate(to):shortDate(from)+' – '+shortDate(to)):'На '+shortDate(now);
 const result:StatSnapshot={value:null,previous:null,points:[],range};
 if(card.metric==='hours'){
  if(hours)result.value=card.period==='today'?hours.todayMinutes:card.period==='workWeek'?hours.weekMinutes:card.period==='previousMonth'?hours.previousMonthMinutes:hours.monthMinutes;
  return result;
 }
 if(!budget)return result;
 if(card.metric==='balance'||card.metric==='allowance'||card.metric==='untilPay'){
  const finance=financeOverview(budget,now);
  result.value=card.metric==='balance'?finance.balance:card.metric==='allowance'?finance.safeToday:finance.available;
  return result;
 }
 const source=card.metric==='income'?(budget.cash?.incomes??[]):budget.transactions.filter(row=>!card.category||row.category===card.category);
 const days=dayCount(from,to);
 const values=(start:string,end:string)=>source.filter(row=>row.date>=start&&row.date<=end);
 const current=values(from,to);
 result.value=aggregate(card.metric,current,days);
 if(card.compare&&info.comparison){
  const previousTo=shiftDate(from,-1);
  result.previous=aggregate(card.metric,values(shiftDate(previousTo,1-days),previousTo),days);
 }
 if(card.view==='chart'&&info.chart){
  const byDate=new Map<string,{amount:number}[]>();
  for(const row of current){
   if(!byDate.has(row.date))byDate.set(row.date,[]);
   byDate.get(row.date)!.push(row);
  }
  result.points=Array.from({length:days},(_,i)=>{
   const date=shiftDate(from,i);
   return {date,value:aggregate(card.metric,byDate.get(date)??[],1)??0};
  });
 }
 return result;
}

export function formatStat(metric:Metric,value:number):string {
 if(metric==='hours'){
  const minutes=Math.round(value);
  return Math.floor(minutes/60)+' ч '+String(minutes%60).padStart(2,'0')+' мин';
 }
 return metric==='count'?new Intl.NumberFormat('ru-RU').format(value):money(value)+' '+currencyLabel();
}
