(() => {
  const cents = n => Math.round(n * 100)
  const money = n => (n / 100).toLocaleString('ru-RU', {minimumFractionDigits:2, maximumFractionDigits:2})
  const time = n => n == null ? '—' : Math.floor(n / 60) + ' ч ' + n % 60 + ' мин'
  const pad = n => String(n).padStart(2,'0')
  const add = (day,n) => new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
  const weekday = day => (new Date(day).getUTCDay()+6)%7
  const days = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/86400000)
  const next = m => add(m+'-01',31).slice(0,7)
  const esc = v => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const total = list => list.reduce((s,t)=>s+cents(t.amount),0)
  const row = (label,value) => '<div class="row" style="padding:6px 0;overflow-wrap:anywhere"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>'
  const sub = s => '<p class="sub" style="margin:6px 0">'+esc(s)+'</p>'
  const field = (label,name,value,attrs='inputmode="decimal"') => '<label class="field">'+esc(label)+'<input required name="'+name+'" value="'+esc(value)+'" '+attrs+'></label>'
  const section = (name,body,open=false) => '<details style="padding:14px 0;border-top:1px solid var(--line)" '+(open?'open':'')+'><summary style="cursor:pointer;font-weight:600;margin-bottom:8px">'+esc(name)+'</summary>'+body+'</details>'
  const form = (key,body,label) => '<form data-stat="'+key+'" style="display:grid;gap:8px">'+body+'<button class="save">'+label+'</button><output role="status"></output></form>'
  function parse(value,max=1e11) {
    const raw = value.trim().replace(/\s/g,'').replace(',','.')
    if (!/^\d+(\.\d{1,2})?$/.test(raw) || cents(+raw)>max) throw Error('Введите сумму от 0 до '+money(max)+' с точностью до сотых')
    return cents(+raw)
  }

  window.budgetBalance = (budget,today) => {
    const cash = budget?.cash
    const result = {balance:null,saved:0,transfers:[]}
    if (!cash || cash.openingDate>today) return result
    let start = cash.openingDate
    let balance = cents(cash.openingBalance)
    const tx = budget.transactions.filter(t=>t.date>=start && t.date<=today).sort((a,b)=>a.date.localeCompare(b.date))
    let i = 0
    for (const pay of cash.incomes.filter(p=>p.countInBalance!==false && p.date>=start && p.date<=today).sort((a,b)=>a.date.localeCompare(b.date))) {
      while(i<tx.length && tx[i].date<pay.date) balance -= cents(tx[i++].amount)
      const amount = Math.max(0,balance)
      result.saved += amount
      result.transfers.push({date:pay.date,amount})
      balance = cents(pay.amount)
    }
    result.balance = balance-total(tx.slice(i))
    return result
  }

  function bind(root,key,action) {
    const node = root.querySelector('[data-stat="'+key+'"]')
    if (!node) return
    node.onsubmit = async event => {
      event.preventDefault()
      if (node.dataset.busy) return
      const values = Object.fromEntries(new FormData(node))
      const output = node.querySelector('output')
      node.dataset.busy='1'
      for(const control of node.elements) control.disabled=true
      try {
        output.textContent = await action(values,event.submitter?.value) || 'Сохранено'
      } catch(e) { output.textContent=e.message }
      finally {
        delete node.dataset.busy
        for(const control of node.elements) control.disabled=false
      }
    }
  }

  function planning(root,{budget:b,today,month,saveBudget}) {
    const plan=b.months[month]
    const incomes=(b.cash?.incomes||[]).filter(p=>p.date<=today).sort((a,b)=>b.date.localeCompare(a.date))
    const start=incomes[0]?.date || b.cash?.openingDate
    const tx=b.transactions.filter(t=>(!start||t.date>=start)&&t.date<=today)
    const spent=total(tx)
    const left=cents(b.periodLimit)-spent
    const {balance,saved,transfers}=window.budgetBalance(b,today)
    const current=today.slice(0,7)
    const dueMonth=incomes[0]?.date.startsWith(current)?next(current):current
    const duePlan=b.months[add(dueMonth+'-01',-1).slice(0,7)]
    const remaining=days(today,dueMonth+'-'+pad(duePlan?.payEnd??15))
    const hasPlan=duePlan?.salary>0
    const dayAttrs='type="number" min="1" max="28"'
    const spending=new Map()
    for(const t of tx) spending.set(t.category,(spending.get(t.category)||0)+cents(t.amount))
    root.innerHTML=section('Лимит периода',sub(start?'С '+start:'Все расходы')+
      row('Потрачено, BYN',money(spent))+
      [...spending].map(([name,n])=>row(name,money(n))).join('')+
      (b.periodLimit?row(left<0?'Превышение':'Осталось',money(Math.abs(left)))+
        (!hasPlan?sub('Нет плана ближайшей выплаты'):remaining<=0?sub(remaining?'Срок выплаты прошёл':'Срок выплаты сегодня'):
          row('На ближайшие '+Math.min(7,remaining)+' дн.',money(Math.floor(Math.max(0,left)*Math.min(7,remaining)/remaining)))):sub('Без лимита'))+
      form('limit',field('Лимит, BYN','limit',b.periodLimit??'','inputmode="decimal"')+
        (b.periodLimit?'<button type="button" value="remove">Снять лимит</button>':''),'Установить лимит'),true)+
      section('План зарплаты · '+month,sub('Выплата в '+next(month)+'. План не влияет на баланс.')+
        form('salary',field('За месяц работы, BYN','salary',plan?.salary??0)+'<div class="fields">'+field('С числа','start',plan?.payStart??5,dayAttrs)+field('По число','end',plan?.payEnd??15,dayAttrs)+'</div>','Сохранить план'))+
      section('До выплаты',row('На руках, BYN',balance==null?'—':money(balance))+row('Отложено',money(saved))+
        transfers.map(t=>sub(t.date+' · '+money(t.amount))).join('')+
        (balance==null?sub('Укажите начало учёта'):form('scenario','<div class="fields">'+field('Обязательные траты','fixed',0)+field('Резерв','reserve',0)+'</div>'+sub('Расчёт в BYN в день до ближайшего указанного числа. Бюджет не изменится.'),'Рассчитать')))
    const remove=root.querySelector('[value=remove]')
    if(remove)remove.onclick=()=>{remove.form.elements.limit.value='';remove.form.dataset.remove='1';remove.form.requestSubmit()}
    bind(root,'limit',async ({limit},action)=>{
      const formNode=root.querySelector('[data-stat=limit]')
      const clear=formNode.dataset.remove
      delete formNode.dataset.remove
      const value=clear?null:parse(limit)/100
      if(value===0) throw Error('Лимит должен быть больше нуля')
      await saveBudget(data=>{data.periodLimit=value})
    })
    bind(root,'salary',async ({salary,start,end})=>{
      const value=parse(salary)/100
      if(+start>+end) throw Error('Первый день позже последнего')
      await saveBudget(data=>{
        if(!data.months[month]){
          const key=Object.keys(data.months).filter(m=>m<month).sort().pop()
          data.months[month]={categories:(data.months[key]?.categories||[]).filter(c=>!c.archived).map(c=>({...c}))}
        }
        Object.assign(data.months[month],{salary:value,payStart:+start,payEnd:+end})
      })
    })
    bind(root,'scenario',({fixed,reserve})=>{
      const available=Math.max(0,balance-parse(fixed)-parse(reserve))
      return [5,10,15].map(d=>{
        const date=(current+'-'+pad(d)>today?current:next(current))+'-'+pad(d)
        return 'До '+date+' — '+money(Math.floor(available/days(today,date)))+' BYN/день'
      }).join(' · ')
    })
  }
  function breakdown(entries,format,sum) {
    return entries.sort((a,b)=>b[1]-a[1]).map(([name,value])=>{
      const pct=sum?100*value/sum:0
      return row(name,format(value)+' · '+pct.toFixed(1).replace('.',',')+'%')+
        '<div style="background:var(--line);border-radius:4px;height:4px;margin-bottom:8px"><div style="border-radius:4px;height:100%;background:var(--accent);width:'+Math.min(100,pct)+'%"></div></div>'
    }).join('')
  }

  function moneyView(root,ctx,dates) {
    const {budget:b,today,month}=ctx
    if(!b){root.innerHTML=sub('Бюджет недоступен');return}
    const all=b.transactions.filter(t=>t.date<=today)
    const monthly=all.filter(t=>t.date.startsWith(month))
    const since=b.cash?.openingDate || all.map(t=>t.date).sort()[0]
    const recent=total(all.filter(t=>t.date>=add(today,-6)))
    const prior=total(all.filter(t=>t.date>=add(today,-13)&&t.date<add(today,-6)))
    const tracked=dates.filter(d=>d<today && d>=since)
    const active=new Set(monthly.map(t=>t.date))
    const categories=[...new Set(monthly.map(t=>t.category))]
    root.innerHTML=row('Сегодня, BYN',money(total(all.filter(t=>t.date===today))))+
      row('С понедельника',money(total(all.filter(t=>t.date>=add(today,-weekday(today))))))+
      row('С начала месяца',money(total(all.filter(t=>t.date.startsWith(today.slice(0,7))))))+
      row('За 7 дней',money(recent))+(since<=add(today,-13)?row('Предыдущие 7 дней',money(prior)):sub('Для сравнения нужно 14 дней учёта'))+
      row('Завершённые дни без трат',tracked.filter(d=>!active.has(d)).length+' из '+tracked.length)+
      '<div class="fields">'+field('Поиск','query','','type="search"')+'<label class="field">Категория<select style="background:var(--panel);height:34px"><option value="">Все</option>'+categories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('')+'</select></label></div><div data-results></div>'
    const query=root.querySelector('input'),filter=root.querySelector('select'),out=root.querySelector('[data-results]')
    let day='',week=''
    function update(){
      const items=monthly.filter(t=>(!filter.value||t.category===filter.value)&&(t.category+' '+(t.note||'')+' '+money(cents(t.amount))).toLowerCase().includes(query.value.toLowerCase().trim()))
      const selected=dates.filter(d=>(!day||day===d)&&(!week||add(d,-weekday(d))===week))
      const results=items.filter(t=>selected.includes(t.date)).sort((a,b)=>b.date.localeCompare(a.date))
      const sum=total(results)
      const weeks=[...new Set(dates.map(d=>add(d,-weekday(d))))]
      out.innerHTML='<div class="chips" style="flex-wrap:wrap"><button data-reset>Сбросить</button>'+
        weeks.map(w=>'<button data-week="'+w+'" aria-pressed="'+(week===w)+'">'+(w<dates[0]?1:+w.slice(-2))+'–'+Math.min(+dates.at(-1).slice(-2),days(dates[0],w)+7)+' · '+money(total(items.filter(t=>t.date>=w&&t.date<=add(w,6))))+'</button>').join('')+'</div>'+
        calendar(dates,day,d=>money(total(items.filter(t=>t.date===d))))+
        row(day||week&&'Неделя с '+week||month,money(sum)+' BYN')+
        row('В среднем за день',selected.length?money(Math.round(sum/selected.length)):'—')+
        breakdown(categories.map(c=>[c,total(results.filter(t=>t.category===c))]).filter(([,n])=>n),money,sum)+
        (results.length?section('Операции · '+results.length,results.map(t=>row(t.date+' · '+t.category,money(cents(t.amount)))+(t.note?sub(t.note):'')).join(''),!!day):sub('Расходов нет'))
    }
    out.onclick=e=>{
      const btn=e.target.closest('button')
      if(!btn)return
      day=btn.dataset.day===day?'':btn.dataset.day||''
      week=btn.dataset.week===week?'':btn.dataset.week||''
      if(btn.hasAttribute('data-reset'))filter.value=query.value=''
      update()
    }
    query.oninput=filter.onchange=update
    update()
  }

  function calendar(dates,selected,format) {
    if(!dates.length)return sub('Месяц ещё не начался')
    return '<div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center;margin:12px 0">'+
      ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(d=>'<span class="sub">'+d+'</span>').join('')+
      dates.map((d,i)=>'<button data-day="'+d+'" aria-pressed="'+(selected===d)+'" style="'+(!i?'grid-column:'+(weekday(d)+1)+';':'')+'flex-direction:column;gap:3px;padding:5px 0;background:'+(selected===d?'var(--accent);color:var(--base)':'var(--line)')+'">'+Number(d.slice(-2))+'<small style="font-size:11px;width:100%;overflow-wrap:anywhere">'+esc(format(d))+'</small></button>').join('')+'</div>'
  }
  function forecast(dates,end,lookup){
    const groups=[new Map(),new Map()]
    const count=[0,0],future=[0,0]
    for(const date of dates){
      const group=Number(weekday(date)>=5)
      const day=lookup(date)
      if(!day)return null
      count[group]++
      let rest=day.minutes
      for(const {name,minutes} of day.categories||[]){
        groups[group].set(name,(groups[group].get(name)||0)+minutes)
        rest-=minutes
      }
      if(rest<0)return null
      if(rest)groups[group].set('Без типа',(groups[group].get('Без типа')||0)+rest)
    }
    if(!dates.length)return null
    for(let d=add(dates.at(-1),1);d<=end;d=add(d,1))future[Number(weekday(d)>=5)]++
    const items=[...new Set(groups.flatMap(g=>[...g.keys()]))].map(name=>{
      const observed=(groups[0].get(name)||0)+(groups[1].get(name)||0)
      const estimate=groups.reduce((sum,g,i)=>sum+future[i]*(count[i]?(g.get(name)||0)/count[i]:observed/dates.length),observed)
      return [name,Math.floor(estimate),estimate%1]
    }).sort((a,b)=>b[2]-a[2])
    const extra=Math.round(items.reduce((s,t)=>s+t[2],0))
    items.forEach((v,i)=>{if(i<extra)v[1]++})
    const minutes=items.reduce((s,t)=>s+t[1],0)
    return minutes?{items,minutes}:null
  }

  function hoursView(root,secondary,ctx,dates,end){
    const {hours:h,budget:b,today,month,saveRate}=ctx
    const plan=b?.months[month]
    const rates=b?.hourlyRates||[]
    const rate=b?(rates.filter(r=>r.from<=month+'-01').at(-1)?.cents??300):null
    const future=rates.filter(r=>r.from>today)
    secondary.innerHTML=section('Ставка · '+month,row('За час',rate==null?'Недоступно':money(rate)+' EUR')+
      (b?form('rate',field('С месяца','month',next(today.slice(0,7)),'type="month" min="'+next(today.slice(0,7))+'"')+
        field('EUR за час','rate',rate/100),'Сохранить ставку')+
        future.map(r=>form('cancel'+r.from,row(r.from,money(r.cents)+' EUR/ч'),'Отменить ставку')).join(''):''))
    bind(secondary,'rate',async values=>{
      const from=values.month+'-01'
      const value=parse(values.rate,1000000)
      if(from<=today||!/^\d{4}-\d{2}-01$/.test(from)) throw Error('Выберите будущий месяц')
      if(!confirm('Ставка с '+from+' — '+money(value)+' EUR/ч. Сохранить?'))return 'Отменено'
      await saveRate({from,cents:value})
    })
    for(const r of future)bind(secondary,'cancel'+r.from,async ()=>{
      if(!confirm('Отменить ставку с '+r.from+'?'))return 'Отменено'
      await saveRate({from:r.from,cancel:true})
    })
    if(!h){root.innerHTML=sub('Данные часов недоступны');return}
    const lookup=d=>{
      const m=h.months.find(m=>m.key===d.slice(0,7))
      if(!m||!m.days?.length&&m.minutes)return null
      return m.days?.find(t=>t.day===+d.slice(-2))||{minutes:0,sessions:0,categories:[]}
    }
    const m=h.months.find(m=>m.key===month)
    const week=Array.from({length:weekday(today)+1},(_,i)=>lookup(add(today,-i)))
    const daily=dates.map(lookup)
    const full=dates.length&&daily.every(Boolean)
    const futureRows=m?.days?.some(d=>d.day>dates.length&&d.minutes)
    const minutes=full?daily.reduce((s,t)=>s+t.minutes,0):dates.length?m?.minutes:null
    const active=full?daily.filter(t=>t.minutes).length:m?.activeDays
    const sessions=full?daily.reduce((s,t)=>s+t.sessions,0):m?.sessions
    const estimate=n=>rate==null?'Нет ставки':money(Math.round(n/60)*rate)+' EUR'
    const projection=forecast(dates,end,lookup)
    root.innerHTML=row('Сегодня',time(lookup(today)?.minutes))+row('С понедельника',time(week.every(Boolean)?week.reduce((s,t)=>s+t.minutes,0):null))+
      row(month,time(minutes))+(minutes==null?sub('Нет данных за месяц'):
      row('Активные дни',active)+row('Сессии',sessions)+row('Средний рабочий день',time(active?Math.round(minutes/active):null))+
      row('Оценка заработка',estimate(minutes)))+
      sub('Окно выплаты · '+(plan?.payStart??5)+'–'+(plan?.payEnd??15)+' числа '+next(month))+
      '<div data-day-view></div>'+
      (projection?section('Прогноз · '+time(projection.minutes),row('Оценка',estimate(projection.minutes))+breakdown(projection.items,time,projection.minutes)):sub('Недостаточно данных для прогноза'))
    const out=root.querySelector('[data-day-view]')
    let selected=''
    function update(){
      const day=selected?lookup(selected):null
      const categories=new Map()
      for(const cat of day?day.categories||[]:futureRows?daily.flatMap(t=>t?.categories||[]):m?.categories||[])
        categories.set(cat.name,(categories.get(cat.name)||0)+cat.minutes)
      out.innerHTML=(full?calendar(dates,selected,d=>time(lookup(d).minutes)):sub('Дневная разбивка недоступна'))+
        (day?row(selected,time(day.minutes))+row('Сессии',day.sessions):'')+
        (dates.length?breakdown([...categories],time,day?.minutes??minutes):'')
    }
    out.onclick=e=>{
      const day=e.target.closest('[data-day]')?.dataset.day
      if(day){selected=day===selected?'':day;update()}
    }
    update()
  }

  window.renderStats=(root,ctx)=>{
    const secondary=document.getElementById('secondary')
    secondary.hidden=false
    secondary.innerHTML=''
    const end=add(next(ctx.month)+'-01',-1)
    const dates=[]
    for(let date=ctx.month+'-01';date<=end&&date<=ctx.today;date=add(date,1))dates.push(date)
    if(ctx.tab==='hours') hoursView(root,secondary,ctx,dates,end)
    else {
      moneyView(root,ctx,dates)
      if(ctx.budget)planning(secondary,ctx)
    }
  }
})()
