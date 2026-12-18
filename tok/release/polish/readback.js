async () => {
  // Read-only deployment and Budget feed readiness probe. Fill the exact expected active version.
  const PIN = __EXPECTED__;
  const root='/accounts/'+accountId, slug='platon-budget-live';
  const base=root+'/workers/scripts/'+slug;
  const guard=(ok,msg)=>{if(!ok)throw new Error(msg)};
  const get=async(path,query)=>(await cloudflare.request({method:'GET',path,...(query?{query}:{})})).result;
  guard(accountId==='7097635bdf2c5492585c930ede9de244','Wrong account');
  const current=(await get(base+'/deployments')).deployments[0];
  guard(current?.versions.length===1&&current.versions[0].percentage===100,'Expected one active version');
  const id=current.versions[0].version_id;
  guard(id===PIN.version&&(!PIN.deployment||current.id===PIN.deployment),'Active version/deployment drift');
  const v=await get(root+'/workers/workers/'+slug+'/versions/'+id,{include:'modules'});
  guard(v.id===id&&v.modules.length===1&&v.main_module==='index.js','Module identity drift');
  const bytes=Uint8Array.from(atob(v.modules[0].content_base64),x=>x.charCodeAt(0));
  const moduleSHA=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  guard(moduleSHA===PIN.moduleSHA,'Unexpected module bytes');
  const db=v.bindings.find(x=>x.name==='DB'&&x.type==='d1')?.database_id;
  guard(db==='c82931d9-c826-4044-84dc-86991081e954','Unexpected DB binding');
  const cfg=v.assets?.config;
  guard(cfg?.html_handling==='none'&&cfg?.not_found_handling==='none'&&cfg?.run_worker_first===true&&cfg?.base_path==='/','Asset routing drift');
  guard(v.bindings.map(b=>b.name+':'+b.type).sort().join(',')==='ACCESS_KEY:secret_text,AI:ai,ASSETS:assets,DB:d1,GOOGLE_WRITE_TOKEN:secret_text','Binding signature drift');
  // Cloudflare D1 API uses POST transport; this query contains only SELECTs, never initializes tables or mutates a row.
  const readSQL=async sql=>{
    const a=await cloudflare.request({method:'POST',path:root+'/d1/database/'+db+'/query',body:{sql}});
    guard(a.success&&a.result[0]?.success,'D1 readiness query failed');
    return a.result[0].results;
  };
  const tables=await readSQL("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('today_feed_v2','today_work_calendar_v1') ORDER BY name");
  guard(tables.length===2,'One source table unavailable');
  const providers=await readSQL("SELECT source, updated_ms, json_array_length(items) AS count, (SELECT count(*) FROM json_each(t.items) AS j WHERE json_type(j.value,'$.url')='text' OR json_type(j.value,'$.link')='text') AS with_link FROM (SELECT source, updated_ms, items FROM today_feed_v2 WHERE source IN ('primary','study','notion','todoist') UNION ALL SELECT source, updated_ms, items FROM today_work_calendar_v1 WHERE source='work_calendar') t ORDER BY source");
  guard(providers.map(p=>p.source).join(',')==='notion,primary,study,todoist,work_calendar','Expected provider slices missing');
  for(const p of providers)guard(Number.isInteger(p.count)&&Number.isInteger(p.with_link)&&p.count>=p.with_link&&Number.isSafeInteger(p.updated_ms),'Bad summary');
  return {version:id,deployment:current.id,number:v.number,moduleSHA,bindingMatches:true,tables:tables.map(x=>x.name),providers};
}
