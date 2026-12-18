import {readFile as read} from 'node:fs/promises'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir=path.resolve(process.argv[2]||'.')
const oldDir=path.resolve(process.argv[3]||'/tmp/tok-final-artifact')
const F=JSON.parse(await read(path.join(dir,'freeze.json'),'utf8'))
const sha=x=>createHash('sha256').update(x).digest('hex')
const mf=await read(path.join(dir,'manifest.json'))
assert.equal(sha(mf),F.manifestSHA)
const manifest=JSON.parse(mf)
const oldManifest=JSON.parse(await read(path.join(oldDir,'manifest.json'),'utf8'))
for(const [k,v] of Object.entries(oldManifest))assert.deepEqual(manifest[k],v,k)
assert.equal(Object.keys(manifest).length,305+Object.keys(F.assetList).length)
assert.equal(sha(await read(path.join(dir,'index.mjs'))),F.candidateSHA)
const w=(await import(pathToFileURL(path.join(dir,'index.mjs')))).default
const url='https://same-origin.invalid'
const legacy=await read(path.join(dir,'legacy-fallback/index.html'))
const shell=await read(path.join(dir,'stage-assets',F.routePrefix,'index.html'))
let count=0, qa=[], absent=false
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
 const prior=Object.hasOwn(F.priorAssetList,p)
 if(absent||(!Object.hasOwn(F.assetList,p)&&!prior))return new Response(null,{status:404})
 const b=await read(path.join(prior?oldDir:dir,'stage-assets',p))
 return new Response(req.method==='HEAD'?null:b,{headers:{'Content-Type':p.endsWith('.html')?'text/html':p.endsWith('.mjs')?'application/javascript':'application/octet-stream'}})
 }}
}
const R=(p,headers={},method='GET',body)=>w.fetch(new Request(url+p,{method,headers,body}),env)
const auth=await R('/connect',{'Content-Type':'application/json',Origin:url},'POST',JSON.stringify({token:env.ACCESS_KEY}))
test('synthetic auth',auth.status===200)
const full=auth.headers.get('Set-Cookie'),C={Cookie:full.split(';')[0]}
test('secure & HTTP-only cookie',/Secure/.test(full)&&/HttpOnly/.test(full))
for(const p of ['/','/index.html','/tok','/tok/','/tok/index.html','/legacy/']){
 const r=await R(p);test('Guest redirect '+p,r.status===303&&r.headers.get('Location')==='/connect')
}
for(const p of ['/today-feed.ashx','/budget.ashx','/hours.ashx','/today-marks.ashx','/api/work-reports','/life.ashx','/tok/unknown.js']){
 const r=await R(p);test('Guest denial '+p,r.status===401)
}
for(const p of ['/tok','/tok/','/tok/index.html']){
 const r=await R(p,C);test('Owner TOK '+p,r.status===200&&sha(Buffer.from(await r.arrayBuffer()))===sha(shell)&&r.headers.get('X-Platon-Tok-Build')===F.routePrefix.split('/')[2]);
 test('Private shell '+p,r.headers.get('Cache-Control')==='private, no-store'&&/frame-ancestors 'none'/.test(r.headers.get('Content-Security-Policy')))
}
for(const p of ['/?classic=1','/index.html','/index','/shopping/']){
 const r=await R(p,C);test('Legacy exact shell '+p,r.status===200&&sha(Buffer.from(await r.arrayBuffer()))===sha(legacy))
}
const rr=await R('/',C);test('Root matches selected mode',rr.status===200&&sha(Buffer.from(await rr.arrayBuffer()))===sha(F.rootSwitch?shell:legacy))
absent=true
const fb=await R('/',C);test('Root fail-closed to original authenticated legacy shell',fb.status===200&&sha(Buffer.from(await fb.arrayBuffer()))===sha(legacy)&&fb.headers.get('Cache-Control')==='private, no-store')
absent=false
test('Owner legacy alias',(await R('/legacy/',C)).headers.get('Location')==='/index.html')
test('Owner TOK rejects POST',(await R('/tok/',C,'POST')).status===405)
test('Owner TOK 404 on unknown',(await R('/tok/unknown.js',C)).status===404)
test('Head has no shell body',(await(await R('/tok/',C,'HEAD')).text())==='')
for (const [k,v] of Object.entries(F.assetList)){
 const bytes=await read(path.join(dir,'stage-assets',k))
 test('Manifest has exact bytes '+k,v.hash===sha(bytes.toString('base64')+k.split('.').at(-1)).slice(0,32)&&v.size===bytes.length)
 let r=await R(k);test('Asset not given to guest '+k,r.status===(k.endsWith('/index.html')?401:401))
 r=await R(k,C);test('Authorized bytes '+k,r.status===200&&sha(Buffer.from(await r.arrayBuffer()))===sha(bytes)&&r.headers.get('Cache-Control')==='private, no-store')
}
for(const k of Object.keys(F.priorAssetList)){
 const owner=await R(k,C);test('Prior build compatibility '+k,owner.status===200&&sha(Buffer.from(await owner.arrayBuffer()))===sha(await read(path.join(oldDir,'stage-assets',k))))
 const guest=await R(k);test('Prior build stays private '+k,guest.status===401)
}
test('Exact old service worker',sha(Buffer.from(await (await R('/sw.js')).arrayBuffer()))===F.preservedSW)
const feed=await R('/today-feed.ashx',C),j=await feed.json();
test('Feed preserves exact private response status and headers',feed.status===200&&feed.headers.get('Cache-Control')==='private, no-store'&&feed.headers.get('Vary')==='Cookie')
test('Query includes both original snapshot tables, once',qa.length===1&&qa[0].includes('UNION ALL'))
test('Both allowed calendar URLs survive',j.items.some(i=>i.source==='primary'&&i.url?.includes('synthetic_primary'))&&j.items.some(i=>i.source==='work_calendar'&&i.url?.includes('synthetic_work')))
test('Allowed Todoist URL preserved',j.items.some(i=>i.source==='todoist'&&i.url?.includes('QaTestOnly')))
test('Unapproved source URL removed',j.items.some(i=>i.source==='notion'&&!Object.hasOwn(i,'url')))
test('Both calendar providers report OK',j.sources.filter(i=>['primary','work_calendar'].includes(i.source)).every(i=>i.state==='ok'))
test('Cross-origin feed still denied',(await R('/today-feed.ashx',{...C,'Sec-Fetch-Site':'cross-site'})).status===403)
test('POST feed stays 405',(await R('/today-feed.ashx',C,'POST')).status===405)
console.log(JSON.stringify({passed:count,rootSwitch:F.rootSwitch,moduleSHA:F.candidateSHA,assetCount:Object.keys(F.assetList).length,feedTables:2,networkLiveWrites:0,backingTablesTouched:0}))
