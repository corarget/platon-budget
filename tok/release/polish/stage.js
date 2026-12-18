async () => {
  // Template for Cloudflare execute. Replace only markers from a verified freeze. Does not deploy.
  const PIN = __EXPECTED__;
  const PACKET = "__PACKET__";
  const NAME = 'platon-budget-live';
  const base = `/accounts/${accountId}/workers/scripts/${NAME}`;
  const versions = `/accounts/${accountId}/workers/workers/${NAME}/versions`;
  const exact = "0bd57009-23b0-49ba-ad86-087d4d9156bb";
  const initial = "542749ef-3143-443a-a39a-9a6e140b7801";
  const stale = "ef5aadcc-c57e-4d24-9f6f-d5c0b06dd932";
  const buildKey = "7c254c5150544e76aa67671767540125";
  const expectedDB = "c82931d9-c826-4044-84dc-86991081e954";
  const expectedKinds = ["ACCESS_KEY:secret_text","AI:ai","ASSETS:assets","DB:d1","GOOGLE_WRITE_TOKEN:secret_text"];
  const guard = (ok,reason) => { if (!ok) throw new Error(reason); };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const raw = s => Uint8Array.from(atob(s),x=>x.charCodeAt(0));
  const b64 = a => { let s=''; for(let i=0;i<a.length;i+=32000)s+=String.fromCharCode(...a.subarray(i,i+32000)); return btoa(s); };
  const hash = async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof x==='string'?enc.encode(x):x)), b=>b.toString(16).padStart(2,'0')).join('');
  const api = async (method,path,body,options={}) => (await cloudflare.request({method,path,...options,...(body===undefined?{}:{body})})).result;
  const settings = v => {
    guard(v.main_module==='index.js' && v.compatibility_date==='2026-11-19' && !v.compatibility_flags?.length,'Runtime drift');
    guard(JSON.stringify(v.bindings.map(x=>x.name+':'+x.type).sort())===JSON.stringify(expectedKinds),'Binding drift');
    const d=v.bindings.find(x=>x.name==='DB');
    guard((d.database_id??d.id)===expectedDB,'DB drift');
    const a=v.assets.config;
    guard(a.html_handling==='none'&&a.not_found_handling==='none'&&a.run_worker_first===true&&a.base_path==='/','Asset routing drift');
  };
  const read = id => api('GET',versions+'/'+id,undefined,{query:{include:'modules'}});
  const getBytes = v => { guard(v.modules?.length===1 && v.modules[0].name==='index.js','Module drift');return raw(v.modules[0].content_base64) };
  const assertActive = async () => {
    const d=(await api('GET',base+'/deployments')).deployments[0];
    const sub=await api('GET',base+'/subdomain');
    guard(d.id===initial&&d.versions.length===1&&d.versions[0].version_id===exact&&d.versions[0].percentage===100,'Active target drift');
    guard(sub.enabled&&!sub.previews_enabled,'Preview policy drift');
    const builds=await api('GET',`/accounts/${accountId}/builds/workers/${buildKey}`);
    guard(builds.script_tag===buildKey&&builds.auto_build_enabled===false,'Production Builds not pinned off');
  };
  const assertLatest = async () => {
    const v=(await api('GET',base+'/versions')).items[0];
    guard(v.id===stale&&v.number===255,'Different version already staged. Review manually; never overwrite it.');
  };
  guard(accountId==='7097635bdf2c5492585c930ede9de244','Wrong account');
  const bytes=raw(PACKET);
  guard(await hash(bytes)===PIN.packetSHA,'Wrong packet');
  const p=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()), f=p.release;
  for(const key of ['candidateSHA','manifestSHA','rootSwitch','routePrefix','baseWorkerSHA','baseManifestSHA'])guard(f[key]===PIN[key],'Freeze mismatch '+key);
  guard(f.baseVersion===exact&&f.baseDeployment===initial&&f.latestStale===stale&&f.baseManifestSHA==='3bb771b9df8ffa67c8f559ba2cd5f04dece7f91132fd498a6d8b903711a2e586'&&f.baseWorkerSHA==='389500c1c0544a25ac0dc3044ff60cdaa3aae4d45be08e19c6b4e3adefaa184e','Wrong base freeze');
  guard(/^\/tok\/[a-f0-9]{16}\/$/.test(f.routePrefix)&&f.preserved===305,'Wrong deployment scope');
  await assertActive(); await assertLatest();
  const v=await read(exact); settings(v); guard(v.id===exact&&v.number===254,'Base version drift'); let w=getBytes(v); guard(await hash(w)===f.baseWorkerSHA,'Live exact module drift');
  let s=dec.decode(w); guard(p.pairs?.length===3,'Wrong patch cardinality');
  for(const [old,fresh] of p.pairs){guard(typeof old==='string'&&typeof fresh==='string'&&s.split(old).length===2,'Unexpected patch seam');s=s.replace(old,()=>fresh);}
  w=enc.encode(s); guard(await hash(w)===f.candidateSHA,'Worker patch differs from approved bits');
  guard(await hash(p.manifest)===f.manifestSHA,'Unexpected full manifest');
  const manifest=JSON.parse(p.manifest), m=new Map(), paths=Object.keys(p.files);
  guard(paths.length>5&&paths.length<90&&Object.keys(manifest).length===305+paths.length&&Object.keys(f.assetList).length===paths.length,'Manifest scope mismatch');
  guard(paths.includes(f.routePrefix+'index.html'),'Missing shell');
  for (const [path, content] of Object.entries(p.files)) {
    const x=path.split('.').at(-1), h=(await hash(content+x)).slice(0,32), d=manifest[path];
    guard(path.startsWith(f.routePrefix)&&h===d?.hash&&h===f.assetList[path]?.hash&&raw(content).length===d.size,'Unexpected asset '+path);
    // Duplicate payloads share digests; upload each one once.
    m.set(h,{content,x});
  }
  await assertActive();await assertLatest();
  const upload=await api('POST',base+'/assets-upload-session',{manifest});
  const fetchList=upload.buckets.flat();
  guard(typeof upload.jwt==='string'&&new Set(fetchList).size===fetchList.length&&fetchList.every(h=>m.has(h)),'Cloudflare requests legacy or unknown asset. Abort before staging.');
  const mime={html:'text/html',css:'text/css',js:'application/javascript',mjs:'application/javascript',json:'application/json',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',webp:'image/webp',jpg:'image/jpeg',jpeg:'image/jpeg',woff2:'font/woff2',woff:'font/woff',txt:'text/plain',ico:'image/x-icon'};
  let complete=upload.jwt;
  for(const bucket of upload.buckets){
    const body=new FormData();
    for(const key of bucket){const {content,x}=m.get(key);guard(mime[x],'Unidentified type');body.append(key,new Blob([content],{type:mime[x]}),key);}
    const result=await api('POST',`/accounts/${accountId}/workers/assets/upload`,body,{headers:{Authorization:'Bearer '+upload.jwt},query:{base64:true}});
    complete=result?.jwt;
  }
  guard(typeof complete==='string','Missing completion JWT');
  await assertActive();await assertLatest();
  const created=await api('POST',versions,{
    annotations:{'workers/message':'Platon UI polish on exact active v254; preserve old assets, worker and data','workers/tag':'platon-polish-v254-base'},
    main_module:'index.js',compatibility_date:v.compatibility_date,
    assets:{jwt:complete,config:{html_handling:'none',not_found_handling:'none',run_worker_first:true}},
    bindings:v.bindings.map(b=>b.type==='assets'?{type:'assets',name:b.name}:{type:'inherit',name:b.name,version_id:exact}),
    modules:[{name:'index.js',content_type:'application/javascript+module',content_base64:b64(w)}]
  },{query:{deploy:false}});
  const staged=await read(created.id);
  guard(staged.id===created.id&&staged.number===256&&await hash(getBytes(staged))===f.candidateSHA,'Staged module failed readback');
  settings(staged);await assertActive();
  return {version:staged.id,number:staged.number,moduleSHA256:f.candidateSHA,manifestSHA256:f.manifestSHA,packetSHA256:PIN.packetSHA,uploaded:fetchList.length,preserved:f.preserved,rootSwitch:f.rootSwitch,active:exact,stagedOnly:true};
}
