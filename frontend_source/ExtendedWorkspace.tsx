import {CustomizeScreenButton,useBoardWidgets} from './InlineCustomizer';
import {LayoutItems,type LayoutTarget} from './LayoutItems';
import {hasVisibleItems,readChoice,visibleItems} from './personalization';
import {useMemo,useState,type FormEvent} from 'react';
import {CalendarRange,CheckCircle2,Plus,Repeat,Target,Trash2,Wallet} from 'lucide-react';
import {budgetMonth,currencyLabel,money,shiftDate,sum,today,type Data,type RecurringExpense,type Tx} from './domain';
import {expenseOverview,financeOverview} from './finance';
import {dayLabel} from './DayCalendar';
import {formatHours} from './HoursActivity';
import type {HoursOverview} from './Overview';
import {newTransactionId} from './ids';

type Save=(next:Data)=>Promise<boolean>;
type AddExpense=(entry:Tx,original:Tx|null)=>boolean;
function daysBetween(from:string,to:string){return Math.max(0,Math.round((Date.parse(to+'T12:00:00Z')-Date.parse(from+'T12:00:00Z'))/86400000))}
function Metric({label,value,layoutTarget}:{label:string,value:string,layoutTarget?:LayoutTarget}){return <div className="extended-metric" {...layoutTarget}><span>{label}</span><strong>{value}</strong></div>}
function Progress({value,layoutTarget}:{value:number,layoutTarget?:LayoutTarget}){return <progress {...layoutTarget} className="extended-progress" max={100} value={Math.max(0,Math.min(100,value))}/>}
function audit(data:Data,action:string,details:string,before?:unknown,after?:unknown):Data {
 const item={id:newTransactionId(),at:new Date().toISOString(),entity:'planning',action,details,before,after};
 return {...data,changeLog:[...(data.changeLog||[]),item].slice(-300)};
}
export default function ExtendedWorkspace({page,data,hours,save,busy,addExpense}:{page:'planning'|'analytics',data:Data,hours:HoursOverview|null,save:Save,busy:boolean,addExpense:AddExpense}){
 return page==='planning'?<Planning data={data} save={save} busy={busy}/>:<Analytics data={data} hours={hours}/>;
}
function Analytics({data,hours}:{data:Data,hours:HoursOverview|null}){
 const widgets=useBoardWidgets('analytics');
 const now=today(),[preset,setPreset]=useState<'week'|'month'|'previous'|'custom'>(()=>readChoice('analyticsPeriod',['week','month','previous'],'month')),[from,setFrom]=useState(now.slice(0,7)+'-01'),[to,setTo]=useState(now),[selected,setSelected]=useState<string|null>(null);
 const start=preset==='week'?shiftDate(now,-6):preset==='previous'?shiftDate(now.slice(0,7)+'-01',-1).slice(0,7)+'-01':preset==='custom'?from:now.slice(0,7)+'-01';
 const end=preset==='previous'?shiftDate(now.slice(0,7)+'-01',-1):preset==='custom'?to:now;
 const a=start<=end?start:end,b=end>=start?end:start;
 const rows=useMemo(()=>data.transactions.filter(row=>row.date>=a&&row.date<=b),[data.transactions,a,b]);
 const total=sum(rows),days=daysBetween(a,b)+1,previousEnd=shiftDate(a,-1),previousStart=shiftDate(previousEnd,-(days-1));
 const previous=sum(data.transactions.filter(row=>row.date>=previousStart&&row.date<=previousEnd));
 const categories=[...new Set(rows.map(row=>row.category))].map(name=>({name,amount:sum(rows.filter(row=>row.category===name))})).sort((x,y)=>y.amount-x.amount);
 const daily=Array.from({length:Math.min(days,62)},(_,i)=>{const date=shiftDate(a,i);return {date,amount:sum(rows.filter(row=>row.date===date))}});
 const max=Math.max(1,...daily.map(item=>item.amount)),peak=daily.slice().sort((x,y)=>y.amount-x.amount)[0];
 const selectedRows=rows.filter(row=>row.date===selected),month=now.slice(0,7);
 const report=expenseOverview(data,now),finance=financeOverview(data,now);
 const income=sum((data.cash?.incomes||[]).filter(item=>item.date.startsWith(month)&&item.date<=now));
 const salary=data.months[month]?.salary??0;
 const hourly=hours?.previousMonthMinutes&&income?income*60/hours.previousMonthMinutes:null;
 const baseStart=shiftDate(now,-34),baseEnd=shiftDate(now,-7),last7=shiftDate(now,-6);
 const anomalies=[...new Set(data.transactions.filter(row=>row.date>=last7&&row.date<=now).map(row=>row.category))].map(category=>{
  const actual=sum(data.transactions.filter(row=>row.category===category&&row.date>=last7&&row.date<=now));
  const baseline=sum(data.transactions.filter(row=>row.category===category&&row.date>=baseStart&&row.date<=baseEnd))/4;
  return {category,actual,baseline,delta:actual-baseline};
 }).filter(item=>item.baseline>0&&item.delta>=Math.max(10,item.baseline*.3)).sort((x,y)=>y.delta-x.delta);
 return <div className="extended-workspace">
  <header className="extended-heading"><div><h1>Аналитика</h1></div><div className="screen-actions"><CustomizeScreenButton/>
   <div className="activity-range" role="group" aria-label="Период аналитики">
    <button type="button" aria-pressed={preset==='week'} onClick={()=>{setPreset('week');setSelected(null)}}>7 дней</button>
    <button type="button" aria-pressed={preset==='month'} onClick={()=>{setPreset('month');setSelected(null)}}>Этот месяц</button>
    <button type="button" aria-pressed={preset==='previous'} onClick={()=>{setPreset('previous');setSelected(null)}}>Прошлый месяц</button>
    <button type="button" aria-pressed={preset==='custom'} onClick={()=>{setPreset('custom');setSelected(null)}}>Свой период</button>
   </div>
  </div></header>
  {preset==='custom'&&<section className="extended-card"><div className="form-grid"><label>С даты<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>По дату<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div></section>}
  <div className="extended-grid personalized-grid">
  <LayoutItems group="analytics" {...widgets} items={{
    totals:hasVisibleItems('analyticsTotals')&&<section className="extended-metrics layout-full">
   <LayoutItems group="analyticsTotals" items={{
    spent:<Metric label="Расходы за период" value={money(total)+' '+currencyLabel()}/>,
    previous:<Metric label="Предыдущий период" value={money(previous)+' '+currencyLabel()}/>,
    change:<Metric label="Изменение" value={previous?((total/previous-1)>0?'+':'')+Math.round((total/previous-1)*100)+'%':'—'}/>,
    daily:<Metric label="Среднее в день" value={money(total/Math.max(1,days))+' '+currencyLabel()}/>,
    check:<Metric label="Средний чек" value={money(rows.length?total/rows.length:0)+' '+currencyLabel()}/>,
    peak:<Metric label="Самый дорогой день" value={peak?money(peak.amount)+' '+currencyLabel():'—'}/>,
   }}/>
  </section>,
    trend:<section className="extended-card"><h2>Расходы по дням</h2>
    {daily.length?<div className="extended-bars">{daily.map(item=><button type="button" className="extended-bar" key={item.date} aria-pressed={selected===item.date} title={dayLabel(item.date)+' · '+money(item.amount)+' '+currencyLabel()} onClick={()=>setSelected(selected===item.date?null:item.date)}><i style={{height:Math.max(2,item.amount/max*100)+'%'}}/><small>{item.date.slice(-2)}</small></button>)}</div>:<p className="extended-empty">Нет данных за период.</p>}
    {selected&&<div className="extended-insight"><b>Операции · {dayLabel(selected)}</b>{selectedRows.map(row=><div className="extended-row" key={row.id}><span>{row.category}<small>{row.note||'Без примечания'}</small></span><b>{money(row.amount)} {currencyLabel()}</b></div>)}<a href="#money/history">Открыть журнал →</a></div>}
   </section>,
    categories:<section className="extended-card"><h2>Категории</h2>{categories.length?categories.map(item=><div className="extended-category" key={item.name}><span>{item.name}</span><progress max={Math.max(1,total)} value={item.amount}/><b>{money(item.amount)} {currencyLabel()}</b></div>):<p className="extended-empty">Пока нет расходов.</p>}</section>,
    unusual:<section className="extended-card"><h2>Необычные расходы</h2>{anomalies.length?anomalies.slice(0,5).map(item=><div className="extended-insight" key={item.category}><b>{item.category} · +{Math.round(item.delta/item.baseline*100)}%</b><p>За последние 7 дней потрачено {money(item.actual)} {currencyLabel()} против среднего {money(item.baseline)} {currencyLabel()} за предыдущие 4 недели.</p></div>):<p className="extended-empty">Заметных отклонений за последнюю неделю не обнаружено.</p>}</section>,
    work:<section className="extended-card"><h2>Работа и доход</h2><LayoutItems group="analyticsWork" items={{
     today:<div className="extended-row"><span>Сегодня</span><b>{hours?formatHours(hours.todayMinutes):'—'}</b></div>,
     week:<div className="extended-row"><span>Неделя</span><b>{hours?formatHours(hours.weekMinutes):'—'}</b></div>,
     month:<div className="extended-row"><span>Месяц</span><b>{hours?formatHours(hours.monthMinutes):'—'}</b></div>,
     income:<div className="extended-row"><span>Фактически выплачено</span><b>{money(income)} {currencyLabel()}</b></div>,
     salary:<div className="extended-row"><span>Плановая зарплата</span><b>{money(salary)} {currencyLabel()}</b></div>,
     available:<div className="extended-row"><span>Доступно до зарплаты</span><b>{finance.available===null?'—':money(finance.available)+' '+currencyLabel()}</b></div>,
     forecast:<div className="extended-row"><span>Прогноз расходов месяца</span><b>{report.monthForecast===null?'—':money(report.monthForecast)+' '+currencyLabel()}</b></div>,
     rate:<div className="extended-row"><span>Эффективная ставка</span><b>{hourly===null?'—':money(hourly)+' '+currencyLabel()}</b></div>,
    }}/>
    {visibleItems('analyticsWork').includes('rate')&&<p className="extended-empty">Месячный доход в пересчёте на час работы в предыдущем месяце.</p>}
    </section>,
    audit:<section className="extended-card layout-full"><h2>История изменений</h2>{(data.changeLog||[]).slice().reverse().slice(0,15).length?(data.changeLog||[]).slice().reverse().slice(0,15).map(item=><div className="extended-row" key={item.id}><span>{item.details}<small>{new Date(item.at).toLocaleString('ru-RU')}</small></span><b>{item.action}</b></div>):<p className="extended-empty">История появится после изменений целей, конвертов и регулярных платежей.</p>}</section>,
   }}/>
  </div>
 </div>;
}
function Planning({data,save,busy}:{data:Data,save:Save,busy:boolean}){
 const now=today(),month=now.slice(0,7),config=budgetMonth(data.months,month);
 const goals=data.goals||[],envelopes=data.envelopes||[],recurring=data.recurring||[];
 const finance=financeOverview(data,now);
 const [goalName,setGoalName]=useState(''),[goalTarget,setGoalTarget]=useState(''),[goalSaved,setGoalSaved]=useState('0'),[goalDeadline,setGoalDeadline]=useState(shiftDate(now,90));
 const [envelopeName,setEnvelopeName]=useState(''),[envelopeAmount,setEnvelopeAmount]=useState(''),[envelopeCategory,setEnvelopeCategory]=useState(config.categories.find(item=>!item.archived)?.name||'');
 const [recurringName,setRecurringName]=useState(''),[recurringAmount,setRecurringAmount]=useState(''),[recurringCategory,setRecurringCategory]=useState(config.categories.find(item=>!item.archived)?.name||''),[recurringDay,setRecurringDay]=useState('1');
 const [purchase,setPurchase]=useState(''),[goalId,setGoalId]=useState(goals[0]?.id||''),[notice,setNotice]=useState('');
 const price=Number(purchase.replace(',','.')),goal=goals.find(item=>item.id===goalId),weeks=goal?Math.max(1,Math.ceil(daysBetween(now,goal.deadline)/7)):0,weekly=goal?Math.max(0,goal.target-goal.saved)/weeks:0,delay=weekly>0&&price>0?Math.ceil(price/weekly*7):null;
 const due=finance.recurringItems||[];
 async function addGoal(event:FormEvent){event.preventDefault();const target=Number(goalTarget.replace(',','.')),saved=Number(goalSaved.replace(',','.'));if(!goalName.trim()||!Number.isFinite(target)||target<=0||!Number.isFinite(saved)||saved<0||saved>target||goalDeadline<=now){setNotice('Проверь название, суммы и дедлайн.');return}const next=audit({...data,goals:[...goals,{id:newTransactionId(),name:goalName.trim(),target,saved,deadline:goalDeadline}]},'goal-create','Создана цель «'+goalName.trim()+'»');if(await save(next)){setGoalName('');setGoalTarget('');setGoalSaved('0');setNotice('Цель сохранена.')}}
 async function updateGoal(id:string,change:Partial<{saved:number,name:string,deadline:string}>){const nextGoals=goals.map(item=>item.id===id?{...item,...change}:item);const next=audit({...data,goals:nextGoals},'goal-update','Обновлена цель «'+(goals.find(item=>item.id===id)?.name||'')+'»');if(await save(next))setNotice('Цель обновлена.')}
 async function addEnvelope(event:FormEvent){event.preventDefault();const amount=Number(envelopeAmount.replace(',','.'));if(!envelopeName.trim()||!Number.isFinite(amount)||amount<=0||!envelopeCategory){setNotice('Укажи название, категорию и сумму.');return}if(envelopes.some(item=>item.month===month&&item.category===envelopeCategory)){setNotice('Для этой категории уже есть конверт на месяц.');return}const next=audit({...data,envelopes:[...envelopes,{id:newTransactionId(),name:envelopeName.trim(),month,amount,category:envelopeCategory}]},'envelope-create','Создан конверт «'+envelopeName.trim()+'»');if(await save(next)){setEnvelopeName('');setEnvelopeAmount('');setNotice('Конверт сохранён.')}}
 async function addRecurring(event:FormEvent){event.preventDefault();const amount=Number(recurringAmount.replace(',','.')),day=Number(recurringDay);if(!recurringName.trim()||!Number.isFinite(amount)||amount<=0||!recurringCategory||!Number.isInteger(day)||day<1||day>31){setNotice('Проверь регулярный платёж.');return}const next=audit({...data,recurring:[...recurring,{id:newTransactionId(),name:recurringName.trim(),amount,category:recurringCategory,day,active:true,paidMonths:[]}]},'recurring-create','Добавлен платёж «'+recurringName.trim()+'»');if(await save(next)){setRecurringName('');setRecurringAmount('');setNotice('Регулярный платёж добавлен.')}}
 async function remove(kind:'goal'|'envelope'|'recurring',id:string){if(!confirm('Удалить запись?'))return;const next={...data};if(kind==='goal')next.goals=goals.filter(item=>item.id!==id);if(kind==='envelope')next.envelopes=envelopes.filter(item=>item.id!==id);if(kind==='recurring')next.recurring=recurring.filter(item=>item.id!==id);if(await save(audit(next,kind+'-delete','Удалена запись '+id)))setNotice('Запись удалена.')}
 async function markPaid(item:RecurringExpense,monthKey:string){const nextItems=recurring.map(row=>row.id===item.id?{...row,paidMonths:[...new Set([...row.paidMonths,monthKey])]}:row);await save(audit({...data,recurring:nextItems},'recurring-paid','Оплачен платёж «'+item.name+'» за '+monthKey))}
 const spent=(category:string,monthKey:string)=>sum(data.transactions.filter(row=>row.date.startsWith(monthKey)&&row.category===category));
 return <div className="extended-workspace">
  <header className="extended-heading"><div><h1>Планирование</h1></div><CustomizeScreenButton/></header>
  <div className="extended-grid personalized-grid"><LayoutItems group="planning" items={{
    summary:hasVisibleItems('planningSummary')&&<div className="extended-metrics layout-full"><LayoutItems group="planningSummary" items={{
     available:<Metric label="Доступно до зарплаты" value={finance.available===null?'—':money(finance.available)+' '+currencyLabel()}/>,
     recurring:<Metric label="Регулярные платежи до выплаты" value={money(finance.recurringDue)+' '+currencyLabel()}/>,
    }}/></div>,
    goals:<section className="extended-card"><h2><Target size={18}/> Цели накоплений</h2>
    {goals.length?goals.map(item=>{const remaining=Math.max(0,item.target-item.saved),progress=item.saved/item.target*100,need=remaining/Math.max(1,Math.ceil(daysBetween(now,item.deadline)/7));return <article className="extended-row" key={item.id} style={{display:'block'}}><div className="extended-row"><span><b>{item.name}</b><LayoutItems group="planningGoals" items={{deadline:<small>Дедлайн {dayLabel(item.deadline)} · осталось {money(remaining)} {currencyLabel()}</small>}}/></span><button type="button" className="quiet" onClick={()=>remove('goal',item.id)}><Trash2 size={15}/></button></div><LayoutItems group="planningGoals" items={{
      progress:<><Progress value={progress}/><div className="extended-row"><small>{Math.round(progress)}% накоплено</small><b>{money(item.saved)} / {money(item.target)} {currencyLabel()}</b></div></>,
      weekly:<div className="extended-row"><small>Нужно откладывать в неделю</small><b>{money(need)} {currencyLabel()}</b></div>,
     }}/>
<form className="extended-actions" onSubmit={async e=>{e.preventDefault();const amount=Number(new FormData(e.currentTarget).get('amount'));if(amount>0)await updateGoal(item.id,{saved:Math.min(item.target,item.saved+amount)})}}><input name="amount" type="number" min=".01" step=".01" placeholder="Пополнить" style={{maxWidth:140}}/><button className="secondary mini" disabled={busy}>Добавить</button></form></article>}):<p className="extended-empty">Добавь первую цель и укажи дедлайн.</p>}
    <form className="extended-form" onSubmit={addGoal}><label>Название цели<input value={goalName} onChange={e=>setGoalName(e.target.value)} maxLength={80} required placeholder="Например, отпуск"/></label><div className="form-grid"><label>Цель, {currencyLabel()}<input value={goalTarget} onChange={e=>setGoalTarget(e.target.value)} inputMode="decimal" required/></label><label>Уже накоплено<input value={goalSaved} onChange={e=>setGoalSaved(e.target.value)} inputMode="decimal" required/></label></div><label>Дедлайн<input type="date" min={shiftDate(now,1)} value={goalDeadline} onChange={e=>setGoalDeadline(e.target.value)} required/></label><button className="primary" disabled={busy}><Plus size={15}/> Добавить цель</button></form>
   </section>,
    envelopes:<section className="extended-card"><h2><Wallet size={18}/> Виртуальные конверты · {month}</h2>
    {envelopes.filter(item=>item.month===month).length?envelopes.filter(item=>item.month===month).map(item=>{const value=spent(item.category,month),remaining=item.amount-value;return <div className="extended-row" key={item.id}><span><b>{item.name}</b><LayoutItems group="planningEnvelopes" items={{remaining:<small>{item.category} · {remaining>=0?'осталось ':'перерасход '}{money(Math.abs(remaining))} {currencyLabel()}</small>,progress:<Progress value={value/item.amount*100}/>}}/></span><LayoutItems group="planningEnvelopes" items={{amount:<b>{money(value)} / {money(item.amount)} {currencyLabel()}</b>}}/><button type="button" className="quiet" onClick={()=>remove('envelope',item.id)}><Trash2 size={15}/></button></div>}):<p className="extended-empty">Раздели месячный лимит на категории, чтобы видеть остаток по каждой.</p>}
    <form className="extended-form" onSubmit={addEnvelope}><label>Название<input value={envelopeName} onChange={e=>setEnvelopeName(e.target.value)} maxLength={60} required placeholder="Например, продукты"/></label><label>Категория<select value={envelopeCategory} onChange={e=>setEnvelopeCategory(e.target.value)} required>{config.categories.filter(item=>!item.archived).map(item=><option key={item.name}>{item.name}</option>)}</select></label><label>Бюджет на месяц, {currencyLabel()}<input value={envelopeAmount} onChange={e=>setEnvelopeAmount(e.target.value)} inputMode="decimal" required/></label><button className="secondary" disabled={busy||!config.categories.some(item=>!item.archived)}><Plus size={15}/> Создать конверт</button></form>
   </section>,
    recurring:<section className="extended-card"><h2><Repeat size={18}/> Регулярные расходы</h2>
    {recurring.length?recurring.map(item=>{const included=due.some(row=>row.item.id===item.id),monthKey=included?due.find(row=>row.item.id===item.id)!.due.slice(0,7):month;return <div className="extended-row" key={item.id}><span><b>{item.name}</b><LayoutItems group="planningRecurring" items={{date:<small>{item.category} · {item.day}-го числа</small>,status:<small>{item.active?(included?'Включено в прогноз до зарплаты':'Следующее начисление после выплаты'):'Приостановлено'}</small>}}/></span><LayoutItems group="planningRecurring" items={{amount:<b>{money(item.amount)} {currencyLabel()}</b>}}/><div className="extended-actions">{included&&!item.paidMonths.includes(monthKey)&&<button type="button" className="secondary mini" onClick={()=>markPaid(item,monthKey)}><CheckCircle2 size={14}/> Оплачено</button>}<button type="button" className="quiet" onClick={()=>save(audit({...data,recurring:recurring.map(row=>row.id===item.id?{...row,active:!row.active}:row)},'recurring-toggle',(item.active?'Приостановлен':'Возобновлён')+' платёж «'+item.name+'»'))}>{item.active?'Пауза':'Включить'}</button><button type="button" className="quiet" onClick={()=>remove('recurring',item.id)}><Trash2 size={15}/></button></div></div>}):<p className="extended-empty">Добавь аренду, подписки и другие регулярные платежи. Они будут учитываться в прогнозе.</p>}
    <form className="extended-form" onSubmit={addRecurring}><label>Название<input value={recurringName} onChange={e=>setRecurringName(e.target.value)} maxLength={80} required placeholder="Аренда, подписка…"/></label><div className="form-grid"><label>Сумма, {currencyLabel()}<input value={recurringAmount} onChange={e=>setRecurringAmount(e.target.value)} inputMode="decimal" required/></label><label>День месяца<input type="number" min="1" max="31" value={recurringDay} onChange={e=>setRecurringDay(e.target.value)} required/></label></div><label>Категория<select value={recurringCategory} onChange={e=>setRecurringCategory(e.target.value)} required>{config.categories.filter(item=>!item.archived).map(item=><option key={item.name}>{item.name}</option>)}</select></label><button className="secondary" disabled={busy||!config.categories.some(item=>!item.archived)}><Plus size={15}/> Добавить регулярный платёж</button></form>
   </section>,
    payday:<section className="extended-card"><h2><CalendarRange size={18}/> План до зарплаты</h2><LayoutItems group="planningPayday" items={{
     date:<div className="extended-row"><span>Дата выплаты</span><b>{dayLabel(finance.payDate)}</b></div>,
     bills:<div className="extended-row"><span>Обязательные и регулярные платежи</span><b>{money(finance.bills)} {currencyLabel()}</b></div>,
     reserve:<div className="extended-row"><span>Резерв</span><b>{money(finance.reserve)} {currencyLabel()}</b></div>,
    }}/>
<p className="extended-empty">Регулярные платежи учитываются, пока не отмечены оплаченными. Отметка не создаёт расход в журнале — запиши его отдельно.</p></section>,
    simulation:<section className="extended-card"><h2>Симулятор покупки</h2><label className="extended-form">Сумма покупки, BYN<input value={purchase} onChange={e=>setPurchase(e.target.value)} inputMode="decimal" placeholder="0,00"/></label><label className="extended-form">Цель<select value={goalId} onChange={e=>setGoalId(e.target.value)}><option value="">Не выбрана</option>{goals.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{finance.available!==null&&price>0&&Number.isFinite(price)&&<div className="extended-insight"><LayoutItems group="planningSimulation" items={{balance:<b>После покупки останется {money(finance.available-price)} {currencyLabel()}</b>,goal:goal&&<p>Для цели «{goal.name}» нужно откладывать {money(weekly)} {currencyLabel()} в неделю. Покупка сдвинет срок примерно на {delay===null?'неопределённый срок':delay+' дн.'}.</p>}}/></div>}</section>,
   }}/>
  </div>{notice&&<p className="hint" role="status">{notice}</p>}
 </div>;
}
