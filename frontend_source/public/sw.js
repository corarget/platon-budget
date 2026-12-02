// The shell works offline over HTTPS. Writes are never cached, queued or reported as saved.
const VERSION='platon-everyday-__PLATON_VERSION__';
const STATIC=VERSION+'-static',DATA='platon-everyday-data-v1';
const STATIC_PREFIX='platon-everyday-',STATIC_SUFFIX='-static',LEGACY_DATA_SUFFIX='-snapshots';

async function migrateSnapshots(keys){
 const stable=await caches.open(DATA);
 const legacy=keys.filter(key=>key.startsWith(STATIC_PREFIX)&&key.endsWith(LEGACY_DATA_SUFFIX));
 for(const name of legacy){
  const cache=await caches.open(name);
  for(const request of await cache.keys()){
   if(await stable.match(request))continue;
   const response=await cache.match(request);
   if(response)await stable.put(request,response);
  }
 }
 await Promise.all(legacy.map(name=>caches.delete(name)));
}
async function trimStaticCaches(keys){
 const names=keys.filter(key=>key.startsWith(STATIC_PREFIX)&&key.endsWith(STATIC_SUFFIX));
 const previous=names.filter(name=>name!==STATIC).at(-1);
 await Promise.all(names.filter(name=>name!==STATIC&&name!==previous).map(name=>caches.delete(name)));
}
async function cachedShell(){
 const current=await caches.open(STATIC);
 return await current.match('./index.html')||await current.match('/index.html')||await caches.match('./index.html');
}

self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(STATIC);
 const response=await fetch('./index.html',{cache:'reload'});
 if(!response.ok)throw Error('Shell unavailable');
 const html=await response.clone().text();
 await cache.put('./index.html',response);
 const assets=[...html.matchAll(/(?:src|href)="(\.\/assets\/[^\"]+)"/g)].map(match=>match[1]);
 await cache.addAll(['./manifest.json','./logo.png','./brand-mark.svg?v=4',...assets]);
 await Promise.allSettled(['/fonts/inter-variable.ttf','/fonts/manrope-variable.ttf'].map(path=>cache.add(path)));
 await self.skipWaiting();
})()));

self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await migrateSnapshots(keys);
 await trimStaticCaches(await caches.keys());
 await self.clients.claim();
})()));

self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 if(url.pathname.endsWith('/budget.ashx')||url.pathname.endsWith('/hours.ashx')){
  event.respondWith((async()=>{
   try{
    const response=await fetch(request);
    if(response.ok&&response.headers.get('Content-Type')?.includes('application/json')){
     const cache=await caches.open(DATA);
     await cache.put(request,response.clone()).catch(()=>{});
    }
    return response;
   }catch{
    const cache=await caches.open(DATA),saved=await cache.match(request);
    if(!saved)return Response.json({error:'Нет сети. Запись не отправлена.'},{status:503});
    const headers=new Headers(saved.headers);
    headers.set('X-Platon-Offline','1');
    return new Response(await saved.arrayBuffer(),{status:200,headers});
   }
  })());
  return;
 }
 if(request.mode==='navigate'){
  event.respondWith(fetch(request,{cache:'reload'}).catch(async()=>{
   const shell=await cachedShell();
   return shell||Response.error();
  }));
  return;
 }
 if(url.pathname.includes('/assets/')||url.pathname.includes('/fonts/')||url.pathname.includes('/icons/')||url.pathname.endsWith('/manifest.json')||url.pathname.endsWith('/logo.png')||url.pathname.endsWith('/brand-mark.svg')){
  event.respondWith((async()=>{
   const saved=await caches.match(request);
   if(saved)return saved;
   const response=await fetch(request);
   if(response.ok&&url.pathname.includes('/assets/')&&/\/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8,}\.(?:js|css)$/.test(url.pathname)){
    const cache=await caches.open(STATIC);
    await cache.put(request,response.clone()).catch(()=>{});
   }
   return response;
  })());
 }
});
