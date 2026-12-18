;(() => {
'use strict'
const E=x=>esc(x??''), names={plan:'Дела',shop:'Покупки',life:'Личный прогресс',settings:'Настройки',reports:'Рабочие отчёты',apple:'Apple Pay'}
const time=x=>new Date(x).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Minsk'}),date=x=>typeof x==='string'&&x.length===10?x:new Date(+new Date(x)+10800000).toISOString().slice(0,10)
const cash=n=>(n/100).toFixed(2).replace('.',',')+' BYN',decimal=x=>Number(x.trim().replace(',','.')),uuid=()=>crypto.randomUUID()
const button=(id,t,c='link')=>'<button type="button" class="'+c+'" id="ex-'+id+'">'+E(t)+'</button>',input=(id,t,v='',attr='')=>'<label>'+E(t)+'<input id="ex-'+id+'" value="'+E(v)+'" '+attr+'></label>'
const el=id=>$('ex-'+id),val=id=>el(id).value.trim(),pair=(t,v)=>'<div class="stat"><span>'+E(t)+'</span><b>'+E(v)+'</b></div>',msg=t=>'<p class="sub">'+E(t)+'</p>'
const select=(id,t,options,v)=>'<label>'+E(t)+'<select id="ex-'+id+'">'+Object.entries(options).map(([k,n])=>'<option value="'+E(k)+'" '+(k===v?'selected':'')+'>'+E(n)+'</option>').join('')+'</select></label>'
const link=(url,t)=>'<a style="color:var(--accent);overflow-wrap:anywhere" href="'+E(url)+'" target="_blank" rel="noopener noreferrer">'+E(t)+'</a>'
let generation=0
function show(k,s){
 generation++;openModal(names[k]||k,'<div style="overflow-wrap:anywhere">'+s+'<p class="error" role="alert" id="ex-error"></p></div>');return generation
}
const live=g=>g===generation&&$('modal').open&&el('error')
const failure=e=>e.status===409?'Запись изменилась. Откройте раздел заново для сверки.':e.status===401||e.status===403?'Нужен повторный вход':e.message||'Нет подключения'
function bind(id,fn,event='onclick'){
 const b=el(id),g=generation
 b[event]=async e=>{
 if(!live(g)||b.disabled)return
 el('error').textContent='';b.disabled=true
 try{await fn(e,g)}catch(err){if(live(g))el('error').textContent=failure(err)}
 finally{b.disabled=false}
 }
}
function check(v,t='Ответ не подтверждён. Обновите данные.'){if(!v)throw Error(t)}
const origin={primary:'Личный календарь',study:'Учёба',work_calendar:'Рабочий календарь',todoist:'Todoist',notion:'Notion'},states={ok:'Актуально',failed:'Ошибка',stale:'Устарело',invalid:'Ошибка данных',expired:'Нужен вход',unconfigured:'Не подключено'}
let feed,marks,feedBusy=false,feedAt=0,changing=false
function markKey(i){return i.source==='todoist'?'t:'+i.id+':'+(!i.start?'-':i.start.length===10?i.start:new Date(i.start).toISOString()):(i.source==='notion'?'n:':'c:')+i.id}
function safeUrl(v,hosts){
 try{let u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&hosts.includes(u.hostname)?u.href:''}catch{return ''}
}
function tasks(all){
 if(!feed)return msg(feedBusy?'Загрузка дел…':'Источники дел не подключены к стенду')
 let html=''
 for(const i of feed.items){
 if(!Object.hasOwn(origin,i.source)||i.start&&!Number.isFinite(Date.parse(i.start)))continue
 const key=markKey(i),done=marks?.has(key),d=i.start&&date(i.start),over=d&&d<day&&!done&&['todoist','notion'].includes(i.source)
 if(d&&d!==day&&!over)continue
 const url=i.source==='work_calendar'?'':safeUrl(i.url,i.source==='todoist'?['todoist.com','app.todoist.com']:i.source==='notion'?['notion.so','www.notion.so']:['calendar.google.com'])
 html+='<div class="task"><input aria-label="Отметить дело" type="checkbox" data-mark="'+E(key)+'" '+(done?'checked ':'')+(!marks||changing?'disabled':'')+'><span class="text">'+E(i.source==='work_calendar'?'Рабочий звонок':i.title)+'<span class="sub">'+E(origin[i.source])+(url?' · '+link(url,'Открыть'):'')+'</span></span><time>'+(!d?'Без срока':over?'До '+E(d):i.start.length===10?'Весь день':time(i.start))+'</time></div>'
 }
 return (html||msg('На эту дату дел нет'))+(!marks?msg('Отметки недоступны'):'')+(all?msg('Отметки меняются только в трекере.')+feed.sources.map(s=>pair(origin[s.source]||s.source,states[s.state]||'Нет данных')).join(''):'')
}
function drawPlan(){
 if(tab==='home')$('secondary').innerHTML='<div class="row"><h2>План на день</h2><button class="link" data-page="plan">Все дела ↗</button></div>'+tasks(false)
 if(el('feed'))el('feed').innerHTML=tasks(true)
}
async function refreshPlan(){
 if(feedBusy)return
 feedBusy=true;drawPlan()
 try{
 if(demo){
 feed={sources:Object.keys(origin).map(source=>({source,state:'ok'})),items:[{source:'work_calendar',id:'1',start:today+'T11:30:00+03:00'},{source:'notion',id:'2',title:'Сверить счета',start:today+'T15:00:00+03:00'},{source:'todoist',id:'3',title:'Купить продукты'}]};marks??=new Set(['c:1'])
 }else{
 if(localOnly){feed=null;marks=null;return}
 const [f,m]=await Promise.allSettled([api('/today-feed.ashx'),api('/today-marks.ashx')])
 feed=Array.isArray(f.value?.items)&&Array.isArray(f.value?.sources)?f.value:null;marks=Array.isArray(m.value?.marks)?new Set(m.value.marks):null
 }
 }finally{feedAt=Date.now();feedBusy=false;drawPlan()}
}
window.renderPlan=()=>{if(Date.now()-feedAt>120000&&!feedBusy)refreshPlan();else drawPlan()}
document.addEventListener('change',async e=>{
 const key=e.target.dataset.mark,marked=e.target.checked
 if(!key||!marks||changing)return
 changing=true;drawPlan()
 try{if(!demo){const r=await api('/today-marks.ashx',{key,marked});check(r.key===key&&r.marked===marked)}if(marked)marks.add(key);else marks.delete(key)}
 catch(err){toast(failure(err));await refreshPlan()}finally{changing=false;drawPlan()}
})
function plan(){
 show('plan','<div id="ex-feed">'+tasks(true)+'</div>'+button('reload','Обновить')+'<hr>'+input('draft','Новые дела через точку с запятой','','maxlength="1000"')+button('parse','Разобрать','save')+'<div id="ex-review"></div>')
 bind('reload',refreshPlan)
 bind('parse',()=>{
 const list=val('draft').split(';').map(s=>s.trim()).filter(Boolean)
 check(list.length&&list.length<=8,'Введите от одного до восьми дел')
 el('review').innerHTML=msg('Уточните дату, время и назначение каждого дела перед открытием черновика.')+list.map((t,i)=>input('t'+i,'Дело '+(i+1),t,'maxlength="150"')+select('dest'+i,'Назначение',{none:'Выберите',todoist:'Личное · Todoist',notion:'Рабочее · Notion',calendar:'Google Calendar'},'none')+input('d'+i,'Дата и время в Минске','','type="datetime-local"')+input('m'+i,'Минуты для календаря',30,'type="number" min="1" max="720"')+button('open'+i,'Подготовить')+'<div id="ex-out'+i+'"></div>').join('')
 list.forEach((_,i)=>bind('open'+i,async()=>{
 const dest=val('dest'+i),t=val('t'+i),when=val('d'+i),m=+val('m'+i)
 check(t&&t.length<=150&&dest!=='none','Проверьте название и назначение')
 if(localOnly||demo){await navigator.clipboard.writeText(t+' '+when);el('out'+i).textContent='Черновик скопирован. Отправка отключена.';return}
 if(dest==='notion'){await navigator.clipboard.writeText(t+' '+when);el('out'+i).textContent='Скопировано для Notion';return}
 check(!/\b(?:weekly|daily)\b|кажд|еженед|ежедн/i.test(t),'Уточните повтор вручную в сервисе и уберите его из названия')
 let u=new URL(dest==='calendar'?'https://calendar.google.com/calendar/render':'https://todoist.com/add')
 if(dest==='calendar'){
 let a=Date.parse(when+':00+03:00')
 check(a>Date.now()&&Number.isInteger(m)&&m>=1&&m<=720,'Нужны будущая дата, время и 1–720 минут')
 const iso=x=>new Date(x).toISOString().replace(/[-:]|\.000/g,'')
 u.search=new URLSearchParams({action:'TEMPLATE',text:t,dates:iso(a)+'/'+iso(a+m*60000)})
 }else u.search=new URLSearchParams({content:t,...(when?{date:when.replace('T',' ')}:{})})
 el('out'+i).innerHTML=demo||localOnly?msg('Внешняя отправка отключена'):link(u.href,'Открыть черновик')
 }))
 })
}
const units={pack:'уп.',kg:'кг',l:'л'},shopping='/api/shopping'
let demoItems=[{name:'Яблоки',qty:1500,unit:'kg',quote:{source:'manual',basis:'kg',priceCents:400}},{name:'Молоко',qty:1000,unit:'pack'}].map(i=>({...i,id:uuid(),checked:false}))
function cost(i){
 const q=i.quote;if(!q?.priceCents)return null
 if(q.basis===i.unit)return Math.round(q.priceCents*i.qty/1000)
 if(i.unit==='pack'&&q.pack?.unit===q.basis&&q.pack.milli>0)return Math.round(q.priceCents*i.qty*q.pack.milli/1e6)
 if(q.basis==='pack'&&q.pack?.unit===i.unit&&q.pack.milli>0)return Math.round(q.priceCents*i.qty/q.pack.milli)
 return null
}
async function mutate(body,g){
 if(demo){
 const {action,id,...fields}=body,i=demoItems.find(x=>x.id===id)
 if(action==='add')demoItems.unshift({id,...fields,unit:fields.unit==='auto'?'pack':fields.unit,checked:false})
 else if(action==='clear'||action==='delete')demoItems=demoItems.filter(x=>!(fields.ids||[id]).includes(x.id))
 else Object.assign(i,fields)
 }else check((await api(shopping,body)).saved===true)
 if(live(g))await window.extraPage('shop')
}
async function shop(g){
 const items=demo?demoItems:(await api(shopping)).items
 check(Array.isArray(items));if(!live(g))return
 const left=items.filter(i=>!i.checked),done=items.filter(i=>i.checked)
 show('shop',pair('Оценка остатка',cash(left.reduce((n,i)=>n+(cost(i)||0),0)))+pair('Без цены',left.filter(i=>cost(i)===null).length)+button('new','Добавить товар','save')+items.map((i,n)=>'<div class="task"><input type="checkbox" aria-label="Куплено" id="ex-c'+n+'" '+(i.checked?'checked':'')+'>'+button('i'+n,i.name+' · '+i.qty/1000+' '+units[i.unit],'text')+'<b>'+(cost(i)===null?'Без цены':cash(cost(i)))+'</b></div>').join('')+(done.length?button('clear','Очистить купленные ('+done.length+')'):'')+msg('Отметка покупки не добавляет расход.'))
 bind('new',()=>product())
 items.forEach((i,n)=>{bind('c'+n,(e,g)=>mutate({action:'toggle',id:i.id,checked:e.target.checked},g).catch(err=>{e.target.checked=i.checked;throw err}),'onchange');bind('i'+n,()=>product(i))})
 if(done.length)bind('clear',(_,g)=>confirm('Убрать отмеченные товары?')&&mutate({action:'clear',ids:done.map(i=>i.id)},g))
}
function product(i={}){
 const q=i.quote,id=i.id||uuid()
 show('Товар',input('name','Название',i.name,'maxlength="100"')+'<div class="row">'+input('qty','Количество',(i.qty||1000)/1000,'inputmode="decimal"')+select('unit','Единица',i.id?units:{...units,auto:'Авто'},i.unit||'pack')+'</div>'+input('price','Цена за единицу, BYN',q?.source==='manual'?q.priceCents/100:'','inputmode="decimal"')+(q&&q.source!=='manual'?msg('Сохранено · '+q.label+' · '+cash(q.priceCents)): '')+button('save','Сохранить','save')+(i.id?button('search','Сравнить цены')+(q?button('unprice','Снять цену'):'')+button('remove','Удалить'):'')+button('back','Назад')+'<div id="ex-products"></div>')
 bind('back',()=>window.extraPage('shop'))
 bind('save',async(_,g)=>{
 const name=val('name'),unit=val('unit'),qty=Math.round(decimal(val('qty'))*1000),priceCents=Math.round(decimal(val('price'))*100)
 check(name&&/^\d+([.,]\d{1,3})?$/.test(val('qty'))&&qty>0&&qty<=1e6&&(!['pack','auto'].includes(unit)||qty%1000===0),'Проверьте название и количество. Упаковки вводятся целиком.')
 check(!val('price')||/^\d+([.,]\d{1,2})?$/.test(val('price'))&&priceCents>0&&priceCents<=1e6,'Проверьте цену')
 check(unit!=='auto'||!priceCents,'Для ручной цены выберите единицу')
 const quote=priceCents?{source:'manual',priceCents,basis:unit}:q&&q.source!=='manual'&&name===i.name&&unit===i.unit?q:null
 if(!i.id){
 const body={action:'add',id,name,unit,qty}
 if(!quote)return mutate(body,g)
 if(demo)demoItems.unshift({id,name,unit,qty,checked:false})
 else check((await api(shopping,body)).saved===true)
 i.id=id
 }
 return mutate({action:'edit',id,name,qty,unit,quote,checkedAt:quote?.checkedAt},g)
 })
 if(!i.id)return
 bind('remove',(_,g)=>confirm('Удалить товар?')&&mutate({action:'delete',id},g))
 if(q)bind('unprice',(_,g)=>mutate({action:'price',id,quote:null},g))
 bind('search',async(_,g)=>{
 const p=demo||localOnly?{products:[],unavailable:true}:await api(shopping+'/price?fresh=1&q='+encodeURIComponent(val('name')))
 if(!live(g))return
 const offers=(p.products||[]).filter(o=>['edostavka','green','sosedi'].includes(o.source))
 el('products').innerHTML=(p.unavailable?msg('Каталог недоступен. Возможны сохранённые цены.'):!offers.length?msg('Ничего не найдено'):'')+offers.map((o,n)=>{
 const url=safeUrl(o.url,['edostavka.by','www.edostavka.by','green-market.by','green.by','sosedi.by','shop.sosedi.by'])
 return msg((o.snapshot?'Снимок · ':'')+o.source+' · '+o.label+' · '+cash(o.priceCents)+'/'+units[o.basis])+(url?link(url,'Открыть товар'):'')+(o.eligible===false?msg('Нет совпадения'):button('offer'+n,'Выбрать'))
 }).join('')
 offers.forEach((o,n)=>{if(o.eligible!==false)bind('offer'+n,(_,g)=>mutate({action:'price',id,quote:o,checkedAt:o.checkedAt},g))})
 })
}
let demoLife={revision:0,data:null}
async function life(g,selected=day){
 const path='/life.ashx',r=demo?demoLife:await api(path)
 check(Number.isSafeInteger(r.revision)&&(r.data?.schemaVersion===1||r.revision===0&&r.data===null))
 if(!live(g))return
 const data=structuredClone(r.data||{schemaVersion:1,areas:[],direction:{},campaign:null,daily:{}})
 const d=data.daily[selected]||{quests:[],checkins:{},review:''},c=data.campaign||{},dir=data.direction
 const area=a=>input('an'+a.id,'Сфера',a.name,'maxlength="60"')+
 '<div class="row">'+input('ab'+a.id,'Старт',a.baseline,'type="number" min="0" max="10"')+input('as'+a.id,'Сейчас',a.score,'type="number" min="0" max="10"')+'</div>'+
 input('ad'+a.id,'Дата старта',a.baselineDate,'type="date"')+input('at'+a.id,'Заметка',a.note,'maxlength="500"')
 const fields={vision:'Видение',antiVision:'Чего избежать',identity:'Кто я',yearGoal:'Цель года'}
 const reviews={avoidance:'Чего избегал',result:'Результат',waste:'Потери времени'}
 const block=(title,body)=>'<details><summary>'+title+'</summary>'+body+'</details>'
 show('life',input('date','День',selected,'type="date"')+button('load','Загрузить выбранный день')+
 d.quests.concat(Array(5-d.quests.length).fill({})).map((q,n)=>'<div class="task"><input type="checkbox" aria-label="Выполнено" id="ex-ok'+n+'" '+(q.done?'checked':'')+'>'+input('q'+n,'Задача '+(n+1),q.title,'maxlength="180"')+select('k'+n,'Тип',{main:'Главное',operations:'Рутина',personal:'Личное',extra:'Ещё'},q.kind||'extra')+'</div>').join('')+
 Object.entries(reviews).map(([k,t])=>input(k,t,d.checkins[k],'maxlength="2000"')).join('')+input('review','Итог дня',d.review,'maxlength="2000"')+
 block('Сферы жизни','<div id="ex-areas">'+data.areas.map(area).join('')+'</div>'+button('add','Добавить сферу'))+
 block('Направление',Object.entries(fields).map(([k,t])=>input(k,t,dir[k])).join('')+'<label>Ограничения по одному на строку<textarea id="ex-limits">'+E((dir.constraints||[]).join('\n'))+'</textarea></label>')+
 block('Кампания',input('title','Название',c.title)+input('outcome','Целевой результат',c.outcome)+input('start','Начало',c.startDate||selected,'type="date"')+input('end','Конец',c.endDate||selected,'type="date"')+input('next','Следующий шаг',c.nextStep)+input('progress','Прогресс, %',c.progress??0,'type="number" min="0" max="100"'))+button('save','Сохранить','save'))
 bind('load',(_,g)=>{check(val('date'),'Выберите день');if(confirm('Загрузить день без сохранения изменений?'))return life(g,val('date'))})
 bind('add',()=>{
 check(data.areas.length<30,'Можно добавить до 30 сфер')
 const a={id:uuid(),baselineDate:selected,baseline:0}
 data.areas.push(a);el('areas').insertAdjacentHTML('beforeend',area(a))
 })
 bind('save',async(_,g)=>{
 check(val('date')===selected,'Сначала загрузите выбранный день')
 const next=structuredClone(data)
 next.areas=data.areas.map(a=>{
 const name=val('an'+a.id),b=val('ab'+a.id),s=val('as'+a.id),baselineDate=val('ad'+a.id),note=val('at'+a.id)
 check(name&&baselineDate&&/^(10|[0-9])$/.test(b)&&(!s||/^(10|[0-9])$/.test(s)),'Проверьте сферу, дату и оценки от 0 до 10')
 const score=s===''?null:+s
 return {...a,name,baseline:+b,baselineDate,note,score,updatedAt:score===null?null:score===a.score&&a.note===note?a.updatedAt:new Date().toISOString()}
 })
 for(const k in fields)next.direction[k]=val(k)
 next.direction.constraints=val('limits').split('\n').map(s=>s.trim()).filter(Boolean)
 if(val('title')||data.campaign||val('next')||val('outcome')||+val('progress')){
 check(val('title')&&val('start')&&val('start')<=val('end')&&val('progress')&&el('progress').validity.valid,'Проверьте название, сроки и прогресс кампании')
 next.campaign={...c,title:val('title'),outcome:val('outcome'),startDate:val('start'),endDate:val('end'),nextStep:val('next'),progress:+val('progress')}
 }
 const quests=[]
 for(let n=0;n<5;n++)if(val('q'+n))quests.push({...d.quests[n],id:d.quests[n]?.id||uuid(),kind:val('k'+n),title:val('q'+n),done:el('ok'+n).checked})
 next.daily[selected]={...d,quests,review:val('review'),checkins:{...d.checkins,...Object.fromEntries(Object.keys(reviews).map(k=>[k,val(k)]))}}
 const result=demo?(demoLife={revision:r.revision+1,data:next}):await api(path,{revision:r.revision,data:next})
 check(result.revision===r.revision+1)
 if(live(g)){toast('Сохранено');await life(g,selected)}
 })
}
async function reports(g,chosen=day){
 const path='/api/work-reports',kinds={morning:'Утренний',evening:'Вечерний',weekly:'Недельный'}
 const rows=demo?[]:(await api(path+(chosen?'?date='+chosen:''))).reports
 check(Array.isArray(rows));if(!live(g))return
 show('reports',input('date','Дата',chosen||day,'type="date"')+button('find','За дату')+button('latest','Последние доступные')+msg(demo?'В демо отчёты отключены':rows.length?'Для просмотра нужны права на документ Google.':'Отчётов нет')+
 rows.filter(i=>Object.hasOwn(kinds,i.kind)&&/^\d{4}-\d\d-\d\d$/.test(i.date)).map(i=>'<p>'+link(path+'/open?kind='+i.kind+'&date='+i.date,kinds[i.kind]+' · '+i.date)+'</p>').join(''))
 bind('find',(_,g)=>{check(val('date'),'Выберите дату');return reports(g,val('date'))})
 bind('latest',(_,g)=>reports(g,''))
}
const localOnly=true
const palette={ink:'Текст',muted:'Подписи',line:'Границы',base:'Фон',panel:'Панели',accent:'Акцент',blue:'Синий',lime:'Лайм'}
function applyColors(p){
 for(const k in palette){
 const style=document.documentElement.style
 if(/^#[a-f0-9]{6}$/i.test(p[k]))style.setProperty('--'+k,p[k])
 else style.removeProperty('--'+k)
 }
}
const colorFields={ink:'textColor',muted:'mutedColor',line:'borderColor',base:'canvasColor',panel:'panelColor',accent:'accentColor',blue:'surfaceColor',lime:'inputColor'}
let saved={},appearance={}
async function syncColors(){
 if(demo)return
 const r=await api('/api/appearance')
 check(Number.isSafeInteger(r.revision)&&Object.hasOwn(r,'appearance'))
 appearance=r.appearance||{}
 saved=Object.fromEntries(Object.entries(colorFields).map(([k,f])=>[k,appearance[f]]))
 applyColors(saved)
}
window.syncColors=syncColors;syncColors().catch(()=>{})
applyColors(saved)
function settings(){
 const defaults=getComputedStyle(document.documentElement)
 applyColors({})
 const initial=Object.fromEntries(Object.keys(palette).map(k=>[k,defaults.getPropertyValue('--'+k).trim()]))
 applyColors(saved)
 const g=show('settings',msg('Подключение устройств и смена источника часов на стенде отключены.')+
 Object.entries(palette).map(([k,t])=>input(k,t,saved[k]||initial[k],'type="color"')).join('')+
 button('reset','По умолчанию')+button('cancel','Отменить')+button('save','Сохранить оформление','save')+
 '<hr>'+button('apple','Apple Pay')+button('queue','Очередь отправки')+button('backup','Скачать бюджет в JSON')+msg('Копия бюджета не подходит для первичного переноса с часами.'))
 const current=()=>Object.fromEntries(Object.keys(palette).map(k=>[k,val(k)]))
 for(const k in palette)el(k).oninput=()=>applyColors(current())
 $('modal').addEventListener('close',()=>applyColors(saved),{once:true})
 bind('reset',()=>{for(const k in palette)el(k).value=initial[k];applyColors({})})
 bind('cancel',()=>{applyColors(saved);closeModal()})
 bind('save',async()=>{
 const p=current()
 if(!demo){
 const next={...appearance}
 for(const k in colorFields)next[colorFields[k]]=p[k]
 const result=await api('/api/appearance',{appearance:next})
 check(result.saved===true&&Number.isSafeInteger(result.revision))
 if(!live(g))return
 }
 saved=p;applyColors(saved);closeModal();toast('Оформление сохранено')
 })
 bind('apple',()=>{applyColors(saved);window.extraPage('apple')})
 bind('queue',()=>{applyColors(saved);window.showQueue()})
 bind('backup',async()=>{
 check(!demo,'В демо выгрузка отключена')
 const b=await api('/budget.ashx')
 check(Number.isSafeInteger(b.revision)&&b.data)
 if(!live(g))return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(b,null,2)],{type:'application/json'}))
 a.download='budget-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 })
}
window.extraPage=async k=>{
 if(k==='plan'){plan();window.renderPlan();return}
 if(k==='settings'){const g=show(k,msg('Загрузка…'));try{await syncColors()}catch{toast('Синхронизация оформления недоступна')}if(live(g))settings();return}
 if(k==='apple'||k==='reports'&&localOnly){show(k,msg(names[k]+' · сервис отключён на тестовом стенде.'));return}
 const g=show(k,msg('Загрузка…'))
 try{await ({shop,life,reports})[k](g)}
 catch(e){if(live(g))el('error').textContent=failure(e)}
}
})()
