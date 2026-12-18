// Local integration harness. SQLite is ephemeral. Only budget SQL is simulated here.
import http from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
const root=new URL('../',import.meta.url)
const read=f=>readFileSync(new URL(f,root),'utf8')
const db=new DatabaseSync(':memory:')
const DB={
 prepare(sql){
  const stmt=db.prepare(sql)
  let args=[]
  return {bind(...x){args=x;return this},
   async run(){return {success:true,meta:stmt.run(...args)}},
   async first(field){const r=stmt.get(...args);return field?r?.[field]??null:r??null},
   async all(){return {success:true,results:stmt.all(...args)}}}
 },
 async batch(ss){return Promise.all(ss.map(s=>s.run()))},
 async exec(sql){db.exec(sql)}
}
const live={async fetch(req,{DB}){
 const row=await DB.prepare("SELECT revision, data FROM app_state WHERE id = 1").first()
 const data=JSON.parse(row.data)
 if(req.method==='GET') return Response.json({revision:row.revision,data})
 const b=await req.json()
 const from=b.hourlyRateChange?.from??null
 if(from){
 data.hourlyRates=(data.hourlyRates||[]).filter(r=>r.from!==from)
 if(b.hourlyRateChange.cents!=null)data.hourlyRates.push(b.hourlyRateChange)
 b.data=data
 }
 const result=await DB.prepare("UPDATE app_state SET revision = revision + 1, data = ? WHERE id = 1 AND revision = ? AND (? IS NULL OR date('now', '+3 hours') < ?)").bind(JSON.stringify(b.data),b.revision,from,from).run()
 return result.meta.changes?Response.json({revision:b.revision+1,data:b.data}):Response.json({error:'Conflict'},{status:409})
}}
const env={DB,ACCESS_KEY:'B'.repeat(43),INVITE:'A'.repeat(43)}
function load(){
 const src=read('stage.mjs').replace('export default','return ')
 return Function('HTML','EXTRAS','STATS','live',src)(process.env.PULT_HTML?readFileSync(process.env.PULT_HTML,'utf8'):read('app/index.html'),read('app/extras.js'),read('app/stats.js'),live)
}
export {load,env}
if(import.meta.main) http.createServer(async(req,res)=>{
 try{
 const parts=[];for await(const chunk of req)parts.push(chunk)
 const headers=new Headers(req.headers)
 if(headers.get('origin')==='http://127.0.0.1:43219')headers.set('origin','https://127.0.0.1:43219')
 const r=new Request('https://127.0.0.1:43219'+req.url,{headers,method:req.method,body:parts.length?Buffer.concat(parts):undefined})
 const out=await load().fetch(r,env,{waitUntil:p=>p.catch(console.error)})
 res.writeHead(out.status,Object.fromEntries(out.headers))
 res.end(Buffer.from(await out.arrayBuffer()))
 }catch(e){console.error(e);res.writeHead(500);res.end('local failure')}
}).listen(43219,'127.0.0.1')
