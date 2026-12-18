import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
const [dir,base]=process.argv.slice(2)
const f=JSON.parse(await readFile(dir+'/freeze.json','utf8'))
const orig=await readFile(base+'/index.mjs')
const candidate=await readFile(dir+'/index.mjs')
const tmpl=await readFile(new URL('./switch.js',import.meta.url),'utf8')
const buildKey='7c254c5150544e76aa67671767540125'
const prior=f.baseVersion,d0=f.baseDeployment, next='11111111-2222-4333-8444-555555555555',d1='99999999-2222-4333-8444-555555555555',d2='22222222-2222-4333-8444-555555555555';
const bindings=[{type:'secret_text',name:'ACCESS_KEY'},{type:'secret_text',name:'GOOGLE_WRITE_TOKEN'},{type:'assets',name:'ASSETS'},{type:'ai',name:'AI'},{type:'d1',name:'DB',database_id:'c82931d9-c826-4044-84dc-86991081e954'}]
const assetConfig={html_handling:'none',not_found_handling:'none',run_worker_first:true,base_path:'/'}
const ca='7097635bdf2c5492585c930ede9de244'
async function exercise(action,fault){
 let dep=action==='rollback'?d1:d0,v=action==='rollback'?next:prior,writes=0
 const cloudflare={request:async({method,path,query,body})=>{
  assert.ok(path.startsWith('/accounts/'+ca+'/'))
  if(path.endsWith('/builds/workers/'+buildKey))return {success:true,result:{script_tag:buildKey,auto_build_enabled:fault==='nativeBuilds'}}
  if(path.endsWith('/deployments')){
   if(method==='POST'){
    assert.equal(body.strategy,'percentage');assert.deepEqual(body.versions,[{version_id:action==='rollback'?prior:next,percentage:100}]);dep=action==='rollback'?d2:d1;v=body.versions[0].version_id;writes++;return{success:true,result:{id:dep}}
   }
   return {success:true,result:{deployments:[{id:fault==='head'?'other':dep,versions:[{version_id:v,percentage:100}]}]}}
  }
  if(path.endsWith('/subdomain'))return {success:true,result:{enabled:true,previews_enabled:fault==='preview'}}
  if(path.endsWith('/versions'))return {success:true,result:{items:[{id:fault==='latest'?'other':next,number:256}]}}
  if(path.endsWith('/'+prior)||path.endsWith('/'+next)){
   const old=path.endsWith('/'+prior)
   assert.equal(query.include,'modules')
   const content=fault==='module'?Buffer.from('drift'):old?orig:candidate
   const values={id:old?prior:next,number:old?254:256,main_module:'index.js',modules:[{name:'index.js',content_base64:content.toString('base64')}],compatibility_date:'2026-11-19',bindings:fault==='binding'?bindings.slice(0,4):bindings,assets:{config:assetConfig}}
   return{success:true,result:values}
  }
  throw Error('unexpected '+method+' '+path)
 }}
 const p={action,version:fault==='stale'?f.latestStale:next,publishedDeployment:d1,candidateSHA:f.candidateSHA}
 const execute=()=>new Function('cloudflare','accountId','return ('+tmpl.replace('__EXPECTED__',JSON.stringify(p))+')')(cloudflare,ca)();
 if(fault){
  await assert.rejects(execute,/drift|changed|digest mismatch|not pinned off|invalid/);assert.equal(writes,0)
 }else{
  const c=await execute();assert.equal(c.percentage,100);assert.equal(c.version,action==='rollback'?prior:next);assert.equal(dep,action==='rollback'?d2:d1);assert.equal(c.deployment,dep);assert.equal(writes,1)
 }
}
for(const a of ['promote','rollback'])for(const f of [null,'head','preview','nativeBuilds','latest','binding','module','stale'])await exercise(a,f)
console.log(JSON.stringify({passed:16,operations:['promote','rollback'],remoteWrites:0,expectedRollbackVersion:prior}))
