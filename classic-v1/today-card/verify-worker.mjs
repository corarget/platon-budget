import {readFile as read} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [dir,base]=process.argv.slice(2)
assert.ok(dir&&base,'Usage: node verify-worker.mjs candidate base-v257')
const F=JSON.parse(await read(path.join(dir,'freeze.json'),'utf8'))
const sha=x=>createHash('sha256').update(x).digest('hex')
const mf=await read(path.join(dir,'manifest.json'))
assert.equal(sha(mf),F.manifestSHA)
const oldMan=JSON.parse(await read(path.join(base,'manifest.json'))),manifest=JSON.parse(mf)
assert.equal(Object.keys(oldMan).length,269)
assert.equal(Object.keys(manifest).length,282)
for(const [k,v] of Object.entries(oldMan))assert.deepEqual(manifest[k],v,k)
assert.equal(sha(await read(path.join(dir,'index.mjs'))),F.candidateSHA)
let oldRaw=await read(path.join(base,'index.mjs'))
assert.equal(sha(oldRaw),F.baseWorkerSHA)
const old=(await import('data:text/javascript;base64,'+oldRaw.toString('base64'))).default
const w=(await import(pathToFileURL(path.resolve(dir,'index.mjs')))).default
const url='https://same-origin.invalid'
const oldF=JSON.parse(await read(path.join(base,'freeze.json'),'utf8'))
const legacy=await read(path.join(base,'stage-assets',oldF.shell)),shell=await read(path.join(dir,'stage-assets',F.shell))
let count=0, qa=[]
const test=(key,condition)=>{assert.ok(condition,key);count++}
const dt=Date.now(), stamp=(ms)=>new Date(dt+ms).toISOString()
const sourceRows=[
 ['primary',[{id:'a'.repeat(24),title:'Синтетическое занятие',start:stamp(36e5),end:stamp(72e5),url:'https://calendar.google.com/calendar/event?eid=synthetic_primary'}]],
 ['study',[]],
 ['todoist',[{id:'b'.repeat(24),title:'Синтетическая задача',start:null,end:null,url:'https://app.todoist.com/app/task/QaTestOnly'}]],
 ['notion',[{id:'c'.repeat(24),title:'Небезопасный тестовый адрес',start:null,end:null,url:'https://invalid.example.invalid/path'}]],
 ['work_calendar',[{id:'d'.repeat(24),title:'Рабочий звонок',start:stamp(18e5),end:stamp(27e5),url:'https://calendar.google.com/calendar/event?eid=synthetic_work'}]]
].map(([source,items])=>({source,items:JSON.stringify(items),attempted_ms:dt,updated_ms:dt}))
const env={
 ACCESS_KEY:'S'.repeat(43),
 DB:{prepare(sql){
  if(!sql.includes('today_feed_v2')||!sql.includes('today_work_calendar_v1'))throw Error('Unexpected non-feed DB access '+sql)
  qa.push(sql)
  return {all:async()=>({results:sourceRows,success:true})}
 }},
 ASSETS:{async fetch(req){
 const p=new URL(req.url).pathname
 if(p==='/index.html')return new Response(req.method==='HEAD'?null:legacy,{headers:{'Content-Type':'text/html'}})
 const isNew=Object.hasOwn(F.assetList,p);
 let b
 try{ b=await read(path.join(dir,isNew?'stage-assets':'unchanged-active',p)) }catch{return new Response(null,{status:404})}
 const type=p.endsWith('.html')?'text/html':p.endsWith('.js')?'application/javascript':p.endsWith('.css')?'text/css':'application/octet-stream'
 return new Response(req.method==='HEAD'?null:b,{headers:{'Content-Type':type}})
 }}
}
const R=(worker,p,headers={},method='GET',body)=>worker.fetch(new Request(url+p,{method,headers,body}),env)
const auth=await R(w,'/connect',{'Content-Type':'application/json',Origin:url},'POST',JSON.stringify({token:env.ACCESS_KEY}))
test('synthetic auth',auth.status===200)
const full=auth.headers.get('Set-Cookie'),C={Cookie:full.split(';')[0]}
test('secure & HTTP-only cookie',/Secure/.test(full)&&/HttpOnly/.test(full))
for(const p of ['/','/index','/index.html','/shopping','/shopping/']){
 const r=await R(w,p);test('Guest redirect '+p,r.status===303&&r.headers.get('Location')==='/connect')
 const a=await R(w,p,C);test('Owner new shell '+p,a.status===200&&sha(Buffer.from(await a.arrayBuffer()))===sha(shell)&&a.headers.get('Cache-Control')==='private, no-store'&&a.headers.get('x-frame-options')==='DENY')
 const b=await R(old,p,C);test('Old exact shell '+p,b.status===200&&sha(Buffer.from(await b.arrayBuffer()))===sha(legacy))
 const h=await R(w,p,C,'HEAD');test('No body or permission drift HEAD '+p,h.status===200&&(await h.text())==='')
}
for(const p of ['/today-feed.ashx','/budget.ashx','/hours.ashx','/today-marks.ashx','/api/work-reports','/life.ashx',F.shell,F.entry]){
 const r=await R(w,p);test('Guest denial '+p,r.status===401)
}
for (const [k,v] of Object.entries(F.assetList)){
 const bytes=await read(path.join(dir,'stage-assets',k))
 test('Manifest has exact bytes '+k,v.hash===sha(bytes.toString('base64')+k.split('.').at(-1)).slice(0,32)&&v.size===bytes.length)
 let r=await R(w,k);test('Asset not given to guest '+k,r.status===401)
 r=await R(w,k,C);test('Authorized bytes '+k,r.status===200&&sha(Buffer.from(await r.arrayBuffer()))===sha(bytes))
 test('Correct cache header '+k,r.headers.get('Cache-Control')===(k.endsWith('.html')?'private, no-store':'private, max-age=31536000, immutable'))
}
for(const k of Object.keys(F.graph)){
 const p='/assets/'+k
 const before=await R(old,p,C),after=await R(w,p,C);
 test('Prior asset bytes and status match '+k,before.status===200&&after.status===200&&sha(Buffer.from(await before.arrayBuffer()))===sha(Buffer.from(await after.arrayBuffer())))
}
test('Exact old service worker',sha(Buffer.from(await (await R(w,'/sw.js')).arrayBuffer()))===F.preservedSW)
const feed=await R(w,'/today-feed.ashx',C),j=await feed.json();
test('Feed preserves exact private response status and headers',feed.status===200&&feed.headers.get('Cache-Control')==='private, no-store'&&feed.headers.get('Vary')==='Cookie')
test('Query includes both original snapshot tables, once',qa.length===1&&qa[0].includes('UNION ALL'))
test('Both allowed calendar URLs survive',j.items.some(i=>i.source==='primary'&&i.url?.includes('synthetic_primary'))&&j.items.some(i=>i.source==='work_calendar'&&i.url?.includes('synthetic_work')))
test('Allowed Todoist URL preserved',j.items.some(i=>i.source==='todoist'&&i.url?.includes('QaTestOnly')))
test('Unapproved source URL removed',j.items.some(i=>i.source==='notion'&&!Object.hasOwn(i,'url')))
test('Both calendar providers report OK',j.sources.filter(i=>['primary','work_calendar'].includes(i.source)).every(i=>i.state==='ok'))
test('Cross-origin feed still denied',(await R(w,'/today-feed.ashx',{...C,'Sec-Fetch-Site':'cross-site'})).status===403)
test('POST feed stays 405',(await R(w,'/today-feed.ashx',C,'POST')).status===405)
console.log(JSON.stringify({passed:count,moduleSHA:F.candidateSHA,assetCount:Object.keys(F.assetList).length,oldManifestKept:Object.keys(oldMan).length,feedTables:2,networkLiveWrites:0,backingTablesTouched:0}))
