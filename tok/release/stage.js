async () => {
  // Template for Cloudflare execute. Replace only markers from a verified freeze. Does not deploy.
  const PIN = __EXPECTED__;
  const PACKET = "__PACKET__";
  const NAME = 'platon-budget-live';
  const base = `/accounts/${accountId}/workers/scripts/${NAME}`;
  const versions = `/accounts/${accountId}/workers/workers/${NAME}/versions`;
  const exact = "947e2004-1fe1-44eb-9497-41a25328cbb8";
  const initial = "d17b14d9-488b-498f-8aff-7e11b8313752";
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
  };
  const assertLatest = async () => {
    const v=(await api('GET',base+'/versions')).items[0];
    guard(v.id===exact&&v.number===253,'Different version already staged. Review manually; never overwrite it.');
  };
  guard(accountId==='7097635bdf2c5492585c930ede9de244','Wrong account');
  const bytes=raw(PACKET);
  guard(await hash(bytes)===PIN.packetSHA,'Wrong packet');
  const p=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()), f=p.release;
  for(const key of ['candidateSHA','manifestSHA','rootSwitch','routePrefix','baseWorkerSHA','baseManifestSHA'])guard(f[key]===PIN[key],'Freeze mismatch '+key);
  guard(f.baseVersion===exact&&f.baseDeployment===initial&&f.baseWorkerSHA==='667a1cdc7d16a95acadaa1d20dc4f7a709bae51d15066de0567b3dd1aaa0a5df','Wrong base freeze');
  guard(/^\/tok\/[a-f0-9]{16}\/$/.test(f.routePrefix)&&f.preserved===257,'Wrong deployment scope');
  await assertActive(); await assertLatest();
  const v=await read(exact); settings(v); let w=getBytes(v); guard(await hash(w)===f.baseWorkerSHA,'Live exact module drift');
  let s=dec.decode(w); guard(p.pairs?.length===2,'Wrong patch cardinality');
  for(const [old,fresh] of p.pairs){guard(typeof old==='string'&&typeof fresh==='string'&&s.split(old).length===2,'Unexpected patch seam');s=s.replace(old,()=>fresh);}
  w=enc.encode(s); guard(await hash(w)===f.candidateSHA,'Worker patch differs from approved bits');
  guard(await hash(p.manifest)===f.manifestSHA,'Unexpected full manifest');
  const manifest=JSON.parse(p.manifest), m=new Map(), paths=Object.keys(p.files);
  guard(paths.length>5&&paths.length<90&&Object.keys(manifest).length===257+paths.length&&Object.keys(f.assetList).length===paths.length,'Manifest scope mismatch');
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
    annotations:{'workers/message':'TOK presentation on v253 engine; exact version pin; no backend/data changes','workers/tag':'tok-v253'},
    main_module:'index.js',compatibility_date:v.compatibility_date,
    assets:{jwt:complete,config:{html_handling:'none',not_found_handling:'none',run_worker_first:true}},
    bindings:v.bindings.map(b=>b.type==='assets'?{type:'assets',name:b.name}:{type:'inherit',name:b.name,version_id:exact}),
    modules:[{name:'index.js',content_type:'application/javascript+module',content_base64:b64(w)}]
  },{query:{deploy:false}});
  const staged=await read(created.id);
  guard(staged.id===created.id&&staged.number===254&&await hash(getBytes(staged))===f.candidateSHA,'Staged module failed readback');
  settings(staged);await assertActive();
  return {version:staged.id,number:staged.number,moduleSHA256:f.candidateSHA,manifestSHA256:f.manifestSHA,packetSHA256:PIN.packetSHA,uploaded:fetchList.length,preserved:f.preserved,rootSwitch:f.rootSwitch,active:exact,stagedOnly:true};
}
