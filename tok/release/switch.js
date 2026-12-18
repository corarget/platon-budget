async () => {
  // Template for one explicit operation. No implicit default.
  const PIN = __EXPECTED__;
  const prior='947e2004-1fe1-44eb-9497-41a25328cbb8', before='d17b14d9-488b-498f-8aff-7e11b8313752';
  const baseSHA='667a1cdc7d16a95acadaa1d20dc4f7a709bae51d15066de0567b3dd1aaa0a5df';
  const root='/accounts/'+accountId+'/workers/', slug='platon-budget-live';
  const script=root+'scripts/'+slug, deploy=script+'/deployments', version=root+'workers/'+slug+'/versions/';
  const get=async(path,query)=>{const a=await cloudflare.request({method:'GET',path,...(query?{query}:{})});if(!a.success)throw Error('Cloudflare read failed');return a.result;};
  const guard=(ok,why)=>{if(!ok)throw Error(why)};
  const id=PIN.version, published=PIN.publishedDeployment, expected=PIN.candidateSHA;
  const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
  guard(PIN.action==='promote'||PIN.action==='rollback','No explicit operation');
  const rollback=PIN.action==='rollback', target=rollback?prior:id;
  guard(uuid(id)&&id!==prior&&/^[a-f0-9]{64}$/.test(expected),'Stage pin missing or invalid');
  guard(!rollback||(uuid(published)&&published!==before),'Missing recently published deployment pin');
  const active=async()=>{
    guard(accountId==='7097635bdf2c5492585c930ede9de244','Wrong account');
    const sd=await get(script+'/subdomain');guard(sd?.enabled===true&&sd.previews_enabled===false,'Preview settings drift');
    const d=(await get(deploy)).deployments[0];
    guard(d?.id===(rollback?published:before)&&d.versions.length===1&&d.versions[0].version_id===(rollback?id:prior)&&d.versions[0].percentage===100,'Production changed; no action');
    const latest=(await get(script+'/versions')).items[0];guard(latest.id===id&&latest.number===254,'Newest version changed; no action');
  };
  const validate=async(uid,sha,num)=>{
    const v=await get(version+uid,{include:'modules'}),cfg=v.assets?.config;
    guard(v.id===uid&&v.number===num&&v.main_module==='index.js'&&v.modules.length===1&&v.compatibility_date==='2026-11-19'&&!v.compatibility_flags?.length,'Runtime drift');
    guard(v.bindings.map(b=>b.name+':'+b.type).sort().join(',')==='ACCESS_KEY:secret_text,AI:ai,ASSETS:assets,DB:d1,GOOGLE_WRITE_TOKEN:secret_text','Binding drift');
    guard(v.bindings.some(b=>b.name==='DB'&&(b.database_id??b.id)==='c82931d9-c826-4044-84dc-86991081e954'),'Database drift');
    guard(cfg?.html_handling==='none'&&cfg?.not_found_handling==='none'&&cfg?.run_worker_first===true&&cfg?.base_path==='/','Asset routing drift');
    const bytes=Uint8Array.from(atob(v.modules.find(m=>m.name===v.main_module).content_base64),x=>x.charCodeAt(0));
    const actual=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
    guard(actual===sha,'Worker digest mismatch '+uid);return v;
  };
  await active();
  await validate(prior,baseSHA,253);
  await validate(id,expected,254);
  await active();
  const pub=await cloudflare.request({method:'POST',path:deploy,body:{strategy:'percentage',versions:[{version_id:target,percentage:100}],annotations:{'workers/message':rollback?'Restore pinned v253; no data changes':'Budget ТОК on verified v253 engine; no binding, cron or data changes'}}});
  guard(pub.success,'Deployment not confirmed');
  const d=(await get(deploy)).deployments[0];
  guard(d.id===pub.result.id&&d.versions.length===1&&d.versions[0].version_id===target&&d.versions[0].percentage===100,'Deployment readback differs');
  await validate(target,rollback?baseSHA:expected,rollback?253:254);
  return {version:target,deployment:d.id,number:rollback?253:254,percentage:100,moduleSHA256:rollback?baseSHA:expected,rollback:prior,action:PIN.action};
}
