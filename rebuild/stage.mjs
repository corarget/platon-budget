const enc = new TextEncoder()
const fail = (status,error) => Response.json({error},{status})
const lifetime = 7*86400
const login = `<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Тестовый бюджет</title>
<style>body{font:18px system-ui;margin:12vh auto;padding:20px;max-width:400px}input,button{padding:10px;font:inherit;width:100%;box-sizing:border-box;margin:6px 0}</style>
<h2>Тестовый бюджет</h2><form><input type=password required placeholder="Ключ тестового стенда"><button>Войти</button></form><p></p>
<script>
const form=document.querySelector('form'), field=form.querySelector('input')
field.value=location.hash.slice(1).replace(/^token=/,'')
history.replaceState(null,'','/connect')
form.onsubmit=async e=>{
 e.preventDefault()
 try{
 const r=await fetch('/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:field.value})})
 if(r.ok)return location.replace('/')
 document.querySelector('p').textContent=(await r.json()).error
 }catch{document.querySelector('p').textContent='Не удалось подключиться'}
}
if(field.value) form.requestSubmit()
</script>`
const page = body=>new Response(body,{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}})
async function connect(db,key,body){
 if(typeof body?.token!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(body.token)||body.token!==key)return fail(401,'Проверь ключ')
 const sid=crypto.randomUUID()
 const today=new Date(Date.now()+10800000).toISOString().slice(0,10)
 const month=today.slice(0,7)
 const budget={months:{[month]:{salary:2200,categories:['Продукты','Транспорт','Дом','Другое'].map(name=>({name,limit:300})),payStart:5,payEnd:15}},transactions:[],cash:{openingDate:month+'-01',openingBalance:1200,incomes:[]},hourlyRates:[{from:month+'-01',cents:1500}]}
 const hours={entries:[],allowedTypes:['Работа','Встречи','Поддержка'],operations:[]}
 await db.prepare('CREATE TABLE IF NOT EXISTS stage_sessions(sid TEXT PRIMARY KEY, expires INTEGER, revision INTEGER DEFAULT 0, data TEXT, hours TEXT, version INTEGER DEFAULT 0)').run()
 await db.batch([db.prepare('DELETE FROM stage_sessions WHERE expires<=unixepoch()'),db.prepare('INSERT INTO stage_sessions(sid,expires,data,hours) VALUES(?,unixepoch()+?,?,?)').bind(sid,lifetime,JSON.stringify(budget),JSON.stringify(hours))])
 return Response.json({connected:true},{headers:{'Set-Cookie':'__Host-stage='+sid+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+lifetime}})
}
async function budget(req,db,sid,key){
 const exp=Math.floor(Date.now()/1000)+60
 const secret=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 const mac=await crypto.subtle.sign('HMAC',secret,enc.encode('personal-session:'+exp))
 const headers=new Headers(req.headers)
 headers.set('Cookie','__Host-platon='+exp+'.'+Array.from(new Uint8Array(mac),b=>b.toString(16).padStart(2,'0')).join(''))
 const DB={prepare(sql){
  if(sql==='SELECT revision, data FROM app_state WHERE id = 1')return db.prepare('SELECT revision, data FROM stage_sessions WHERE sid=? AND expires>unixepoch()').bind(sid)
  if(sql==="UPDATE app_state SET revision = revision + 1, data = ? WHERE id = 1 AND revision = ? AND (? IS NULL OR date('now', '+3 hours') < ?)")return {bind:(...args)=>db.prepare("UPDATE stage_sessions SET revision=revision+1,data=? WHERE sid=? AND expires>unixepoch() AND revision=? AND (? IS NULL OR date('now', '+3 hours') < ?) AND length(CAST(? AS BLOB))<=500000").bind(args[0],sid,...args.slice(1),args[0])}
  throw Error('Unsupported budget query')
 }}
 return live.fetch(new Request(req,{headers}),{DB,ACCESS_KEY:key})
}
function summarize(entries){
 const months=new Map()
 function add(group,row){
  group.sessions++
  group.minutes+=row.minutes
  let cat=group.categories.find(c=>c.name===row.category)
  if(!cat)group.categories.push(cat={name:row.category,minutes:0})
  cat.minutes+=row.minutes
 }
 for(const row of entries){
  if(row.unfinished)continue
  const key=row.date.slice(0,7),day=Number(row.date.slice(-2))
  if(!months.has(key))months.set(key,{key,minutes:0,sessions:0,categories:[],days:[],activeDays:0})
  const m=months.get(key)
  let d=m.days.find(d=>d.day===day)
  if(!d)m.days.push(d={day,minutes:0,sessions:0,categories:[]})
  add(m,row);add(d,row);m.activeDays=m.days.length
 }
 return [...months.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(m=>({...m,days:m.days.sort((a,b)=>a.day-b.day)}))
}
const conflict=()=>fail(409,'Данные изменились. Обнови страницу.')
const invalid=()=>fail(400,'Проверь данные')
function work(state,b){
 const {entries,allowedTypes,operations}=state
 const edited=b?.action==='edit',now=new Date().toISOString()
 let duplicate=false
 if(b){
  if(typeof b.category!=='string'||!b.category.trim()||b.category.length>80||/^[=+@-]|[\r\n]/.test(b.category.trim()))return invalid()
  if(b.action==='addType'){
   if(!allowedTypes.includes(b.category.trim()))allowedTypes.push(b.category.trim())
  }else{
   const valid=id=>typeof id==='string'&&/^[\w-]{10,100}$/.test(id)
   const time=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)
   const {date,start,end,category,requestId,operationId}=b
   if((!edited&&b.action!=='entry')||!valid(requestId)||(edited&&!valid(operationId))||
    typeof date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||
    !time(start)||(end!==''&&!time(end))||!allowedTypes.includes(category))return invalid()
   const i=entries.findIndex(e=>e.requestId===requestId),prev=entries[i]
   duplicate=edited?operations.includes(operationId):!!prev
   if(duplicate){
    if(!prev||['date','start','end','category'].some(k=>prev[k]!==b[k]))return conflict()
   }else{
    if(edited){
     if(!prev||prev.date.slice(0,7)!==date.slice(0,7)||prev.date!==b.originalDate||prev.start!==b.originalStart||prev.end!==b.originalEnd||prev.category!==b.originalCategory||(b.originalRow&&String(prev.sourceRow)!==b.originalRow))return conflict()
     operations.push(operationId)
    }
    const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
    if(end&&end===start)return invalid()
    entries[edited?i:entries.length]={date,start,end,category,requestId,sourceRow:prev?.sourceRow??entries.length+2,minutes:end?(minutes(end)-minutes(start)+1440)%1440:0,unfinished:!end,savedAt:prev?.savedAt??now,updatedAt:now}
   }
  }
 }
 return {connected:true,saved:!!b,edited,recent:entries.slice(-200).reverse(),data:{entries,allowedTypes,months:summarize(entries),schemaVersion:1,writeEnabled:true,startEntryEnabled:true,typeCreationEnabled:true,editAllEnabled:true,editReceiptsEnabled:true,generatedAt:now,duplicate,typeAdded:b?.action==='addType',sourceSheet:'Тестовая база'}}
}
function shopping(state,b){
 const items=state.items??=[]
 if(!b)return {items}
 const {action,id,qty,unit,checked,quote}=b
 const item=items.find(x=>x.id===id)
 if(action==='clear'&&Array.isArray(b.ids))state.items=items.filter(x=>!b.ids.includes(x.id))
 else if(typeof id!=='string'||!/^[-a-f0-9]{36}$/.test(id))return invalid()
 else if(action==='delete')state.items=items.filter(x=>x.id!==id)
 else if(action==='toggle'&&item&&typeof checked==='boolean')item.checked=checked
 else if(action==='price'&&item)item.quote=quote
 else if(['add','edit','amount'].includes(action)){
  if(!Number.isInteger(qty)||qty<1||qty>1000000||!['auto','pack','kg','l'].includes(unit)||(['auto','pack'].includes(unit)&&qty%1000))return invalid()
  const name=action==='amount'?item?.name:typeof b.name==='string'?b.name.trim():''
  if(!name||name.length>100)return invalid()
  const fields={name,displayName:name,qty,unit:unit==='auto'?'pack':unit,autoUnit:unit==='auto',legacyDefault:false}
  if(action==='add'){
   if(!item&&items.length>=300)return conflict()
   if(!item)items.unshift({...fields,id,checked:false,quote:null})
  }else if(item)Object.assign(item,fields,action==='edit'?{quote:quote??null}:{})
  else return conflict()
 }else return invalid()
 return {saved:true}
}
function update(state,path,b){
 if(path==='/hours.ashx')return work(state,b)
 if(path==='/api/shopping')return shopping(state,b)
 if(path==='/life.ashx'){
  const life=state.life??={revision:0,data:null}
  if(!b)return life
  if(b.revision!==life.revision)return conflict()
  if(b.data?.schemaVersion!==1)return invalid()
  life.data=b.data
  return {revision:++life.revision}
 }
 if(path==='/api/appearance'){
  const a=state.style??={revision:0,appearance:null,updatedAt:null}
  if(!b)return a
  if(!b.appearance||typeof b.appearance!=='object')return invalid()
  a.appearance=b.appearance;a.updatedAt=new Date().toISOString()
  return {saved:true,revision:++a.revision}
 }
 return fail(404,'Функция недоступна на тестовом стенде')
}
async function route(req,env){
 const url=new URL(req.url),path=url.pathname,db=env.DB,post=req.method==='POST'
 if(!post&&req.method!=='GET')return fail(405,'Метод недоступен')
 let b
 if(post){
  if(req.headers.get('Origin')!==url.origin)return fail(403,'Недопустимый источник')
  if(req.headers.get('Content-Type')?.split(';')[0]!=='application/json')return fail(415,'Нужен JSON')
  const limit=({'/connect':256,'/hours.ashx':10000,'/api/shopping':16384,'/api/appearance':122880})[path]??500000
  const size=Number(req.headers.get('Content-Length')??Infinity)
  if(size>limit)return fail(413,'Превышен размер запроса')
  if(path!=='/budget.ashx'){
   try{b=await req.json()}catch{return invalid()}
   if(!b||typeof b!=='object'||Array.isArray(b))return invalid()
  }
 }
 if(path==='/connect'&&post)return connect(db,env.INVITE,b)
 const sid=req.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-stage=([0-9a-f-]{36})(?:;|$)/)?.[1]
 const session=sid&&await db.prepare('SELECT hours,version FROM stage_sessions WHERE sid=? AND expires>unixepoch()').bind(sid).first()
 if(path==='/connect')return session?page("<script>location.replace('/')</script>"):page(login)
 if(!session)return path==='/'?Response.redirect(url.origin+'/connect',303):fail(401,'Открой тестовую ссылку')
 if(!post&&path==='/')return page(HTML)
 if(!post&&(path==='/extras.js'||path==='/stats.js'))return new Response(path==='/extras.js'?EXTRAS:STATS,{headers:{'Content-Type':'text/javascript;charset=utf-8'}})
 if(path==='/budget.ashx')return budget(req,db,sid,env.ACCESS_KEY)
 if(!post&&path==='/api/shopping/price')return Response.json({query:url.searchParams.get('q'),products:[],unavailable:true})
 const state=JSON.parse(session.hours)
 const result=update(state,path,b)
 if(result instanceof Response)return result
 if(post){
  const next=JSON.stringify(state)
  if(enc.encode(next).length>850000||enc.encode(JSON.stringify([state.entries,state.operations,state.allowedTypes])).length>400000)return fail(413,'Лимит тестовых данных исчерпан')
  const write=await db.prepare('UPDATE stage_sessions SET hours=?,version=version+1 WHERE sid=? AND version=? AND expires>unixepoch()').bind(next,sid,session.version).run()
  if(write.meta.changes!==1)return conflict()
 }
 return Response.json(result)
}
export default {async fetch(req,env){
 try{
  const result=await route(req,env)
  const response=new Response(result.body,result)
  response.headers.set('Cache-Control','private, no-store')
  response.headers.set('Referrer-Policy','no-referrer')
  response.headers.set('X-Content-Type-Options','nosniff')
  return response
 }catch{return fail(503,'Тестовый стенд временно недоступен')}
}}
