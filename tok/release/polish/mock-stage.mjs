import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const [dir,baseArtifact,stage]=process.argv.slice(2)
const f=JSON.parse(await readFile(join(dir,'freeze.json'),'utf8'))
const orig=await readFile(join(baseArtifact,'index.mjs'))
const baseManifest=JSON.parse(await readFile(join(baseArtifact,'manifest.json'),'utf8'))
const code=await readFile(stage,'utf8')
const expectedAccount='7097635bdf2c5492585c930ede9de244'
const vid=f.baseVersion,did=f.baseDeployment,sc='synthetic-new-version',assetConfig={html_handling:'none',not_found_handling:'none',run_worker_first:true,base_path:'/'}
const bindings=[{type:'secret_text',name:'ACCESS_KEY'},{type:'secret_text',name:'GOOGLE_WRITE_TOKEN'},{type:'assets',name:'ASSETS'},{type:'ai',name:'AI'},{type:'d1',name:'DB',database_id:'c82931d9-c826-4044-84dc-86991081e954'}]
const H=x=>createHash('sha256').update(x).digest('hex')
const fn=ctx=>new Function('cloudflare','accountId','return ('+code+')')(ctx,expectedAccount)()
const tests=[], buildKey='7c254c5150544e76aa67671767540125'
async function run(fault){
 const writes=[];let created=false
 const ctx={request:async({method,path,query,headers,body})=>{
  assert.ok(path.startsWith('/accounts/'+expectedAccount+'/'))
  if(method==='POST')writes.push(path)
  if(path.endsWith('/builds/workers/'+buildKey))return {result:{script_tag:buildKey,auto_build_enabled:fault==='nativeBuilds'}}
  if(path.endsWith('/deployments')&&method==='GET')return {result:{deployments:[{id:fault==='deployment'?'drift':did,versions:[{version_id:vid,percentage:100}]}]}}
  if(path.endsWith('/subdomain')&&method==='GET')return {result:{enabled:true,previews_enabled:fault==='previews'}}
  if(path.endsWith('/scripts/platon-budget-live/versions'))return {result:{items:[{id:fault==='latest'?'drift':f.latestStale,number:255}]}}
  if(path.endsWith('/'+vid)||path.endsWith('/'+sc)){
   assert.equal(query.include,'modules')
   const current=path.endsWith('/'+vid),b=current?orig:await readFile(join(dir,'index.mjs'))
   if(!current)assert.ok(created)
   return {result:{id:current?vid:sc,number:current?254:256,main_module:'index.js',modules:[{name:'index.js',content_base64:b.toString('base64')}],compatibility_date:'2026-11-19',bindings:fault==='binding'?bindings.slice(0,4):bindings,assets:{config:assetConfig}}}
  }
  if(path.endsWith('/assets-upload-session')){
   const manifest=body.manifest;assert.equal(Object.keys(manifest).length,305+Object.keys(f.assetList).length)
   for(const [k,v] of Object.entries(baseManifest))assert.deepEqual(manifest[k],v)
   for(const [k,v] of Object.entries(f.assetList))assert.deepEqual(manifest[k],v)
   const ids=[...new Set(Object.values(f.assetList).map(x=>x.hash))]
   return {result:{jwt:'asset-token',buckets:[fault==='missingLegacy'?[...ids,baseManifest['/index.html'].hash]:ids]}}
  }
  if(path==='/accounts/'+expectedAccount+'/workers/assets/upload'){
   assert.equal(query.base64,true);assert.equal(headers.Authorization,'Bearer asset-token')
   assert.ok([...body].length>5)
   for(const [key,value] of body){
    const filename=Object.keys(f.assetList).find(x=>f.assetList[x].hash===key),ext=filename.split('.').at(-1)
    assert.equal(H(await value.text()+ext).slice(0,32),key)
   }
   return {result:{jwt:'asset-complete'}}
  }
  if(path.endsWith('/workers/platon-budget-live/versions')&&method==='POST'){
   assert.deepEqual(query,{deploy:false})
   assert.equal(body.assets.jwt,'asset-complete')
   assert.deepEqual(body.bindings,bindings.map(b=>b.name==='ASSETS'?{type:'assets',name:b.name}:{type:'inherit',name:b.name,version_id:vid}))
   assert.equal(H(Buffer.from(body.modules[0].content_base64,'base64')),f.candidateSHA)
   created=true; return {result:{id:sc}}
  }
  throw Error('unexpected remote action: '+method+' '+path)
 }}
 if(!fault){
  const r=await fn(ctx)
  assert.equal(r.version,sc);assert.equal(r.stagedOnly,true);assert.equal(r.active,vid);assert.equal(writes.length,3);assert.ok(writes.every(x=>!x.endsWith('/deployments')))
 }else{
  await assert.rejects(fn(ctx),/drift|already staged|legacy or unknown asset|Production Builds not pinned off/)
  assert.equal(writes.length,fault==='missingLegacy'?1:0)
 }
 tests.push(fault||'successful stage only')
}
for(const f of [null,'binding','deployment','previews','nativeBuilds','latest','missingLegacy'])await run(f)
console.log(JSON.stringify({passed:tests.length,tests,remoteActions:0}))
