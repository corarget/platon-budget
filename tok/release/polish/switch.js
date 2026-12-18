async () => {
  // Template for one explicit operation. No implicit default.
  const PIN = __EXPECTED__;
  const prior='0bd57009-23b0-49ba-ad86-087d4d9156bb', before='542749ef-3143-443a-a39a-9a6e140b7801';
  const stale='ef5aadcc-c57e-4d24-9f6f-d5c0b06dd932', buildKey='7c254c5150544e76aa67671767540125';
  const baseSHA='389500c1c0544a25ac0dc3044ff60cdaa3aae4d45be08e19c6b4e3adefaa184e';
  const root='/accounts/'+accountId+'/workers/', slug='platon-budget-live';
  const script=root+'scripts/'+slug, deploy=script+'/deployments', version=root+'workers/'+slug+'/versions/';
  const get=async(path,query)=>{const a=await cloudflare.request({method:'GET',path,...(query?{query}:{})});if(!a.success)throw Error('Cloudflare read failed');return a.result;};
  const guard=(ok,why)=>{if(!ok)throw Error(why)};
  const id=PIN.version, published=PIN.publishedDeployment, expected=PIN.candidateSHA;
  const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
  guard(PIN.action==='promote'||PIN.action==='rollback','No explicit operation');
  const rollback=PIN.action==='rollback', target=rollback?prior:id;
  guard(uuid(id)&&id!==prior&&id!==stale&&/^[a-f0-9]{64}$/.test(expected),'Stage pin missing or invalid');
  guard(!rollback||(uuid(published)&&published!==before),'Missing recently published deployment pin');
  const active=async()=>{
    guard(accountId==='7097635bdf2c5492585c930ede9de244','Wrong account');
    const sd=await get(script+'/subdomain');guard(sd?.enabled===true&&sd.previews_enabled===false,'Preview settings drift');
    const builds=await get('/accounts/'+accountId+'/builds/workers/'+buildKey);guard(builds.script_tag===buildKey&&builds.auto_build_enabled===false,'Production Builds not pinned off');
    const d=(await get(deploy)).deployments[0];
    guard(d?.id===(rollback?published:before)&&d.versions.length===1&&d.versions[0].version_id===(rollback?id:prior)&&d.versions[0].percentage===100,'Production changed; no action');
    const latest=(await get(script+'/versions')).items[0];guard(latest.id===id&&latest.number===256,'Newest version changed; no action');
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
  await validate(prior,baseSHA,254);
  await validate(id,expected,256);
  await active();
  const pub=await cloudflare.request({method:'POST',path:deploy,body:{strategy:'percentage',versions:[{version_id:target,percentage:100}],annotations:{'workers/message':rollback?'Restore pinned v254; no data changes':'Platon UI polish on exact v254 engine; no binding, cron or data changes'}}});
  guard(pub.success,'Deployment not confirmed');
  const d=(await get(deploy)).deployments[0];
  guard(d.id===pub.result.id&&d.versions.length===1&&d.versions[0].version_id===target&&d.versions[0].percentage===100,'Deployment readback differs');
  await validate(target,rollback?baseSHA:expected,rollback?254:256);
  return {version:target,deployment:d.id,number:rollback?254:256,percentage:100,moduleSHA256:rollback?baseSHA:expected,rollback:prior,action:PIN.action};
}
