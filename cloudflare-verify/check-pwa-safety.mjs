import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';

const origin='https://budget.test/';
const source=(await readFile('frontend_source/public/sw.js','utf8')).replaceAll('__PLATON_VERSION__','next');
const listeners=new Map(),stores=new Map();
const normalize=input=>new URL(typeof input==='string'?input:input.url,origin).href;
class CacheMock{
 constructor(name){this.name=name;if(!stores.has(name))stores.set(name,new Map())}
 async match(input){return stores.get(this.name).get(normalize(input))?.clone()}
 async put(input,response){stores.get(this.name).set(normalize(input),response.clone())}
 async keys(){return [...stores.get(this.name).keys()].map(url=>new Request(url))}
 async add(){}
 async addAll(){}
}
const caches={
 async open(name){return new CacheMock(name)},
 async keys(){return [...stores.keys()]},
 async delete(name){return stores.delete(name)},
 async match(input){
  for(const rows of stores.values()){
   const response=rows.get(normalize(input));
   if(response)return response.clone();
  }
 }
};
const seed=(name,path,body,headers={})=>{
 new CacheMock(name);
 stores.get(name).set(normalize(path),new Response(body,{headers}));
};
seed('platon-everyday-oldest-static','/assets/oldest-12345678.js','oldest');
seed('platon-everyday-previous-static','/assets/previous-12345678.js','previous');
seed('platon-everyday-old-snapshots','/hours.ashx',JSON.stringify({connected:true}),{'Content-Type':'application/json'});
seed('platon-everyday-next-static','/index.html','new shell',{'Content-Type':'text/html'});

const self={
 location:new URL(origin),
 clients:{claim:async()=>{}},
 skipWaiting:async()=>{},
 addEventListener:(name,handler)=>listeners.set(name,handler)
};
vm.runInNewContext(source,{self,caches,fetch:async()=>{throw Error('offline')},Request,Response,Headers,URL,console});

let activation;
listeners.get('activate')({waitUntil:value=>{activation=value}});
await activation;
const keys=await caches.keys();
assert.ok(keys.includes('platon-everyday-data-v1'),'Stable snapshot cache must survive app versions');
assert.ok(keys.includes('platon-everyday-next-static'),'Current static cache must remain');
assert.ok(keys.includes('platon-everyday-previous-static'),'One previous static cache must remain for already-open tabs');
assert.ok(!keys.includes('platon-everyday-oldest-static'),'Static caches older than one release must be removed');
assert.ok(!keys.includes('platon-everyday-old-snapshots'),'Legacy snapshots must be migrated, not duplicated');

async function responseFor(request){
 let promise;
 listeners.get('fetch')({request,respondWith:value=>{promise=value}});
 return promise;
}
const navigation=await responseFor({method:'GET',url:origin+'#hours',mode:'navigate'});
assert.equal(await navigation.text(),'new shell','Offline navigation must use the current shell, not stale HTML');

const data=await responseFor({method:'GET',url:origin+'hours.ashx',mode:'cors'});
assert.equal(data.headers.get('X-Platon-Offline'),'1');
assert.deepEqual(await data.json(),{connected:true});

const previousAsset=await responseFor({method:'GET',url:origin+'assets/previous-12345678.js',mode:'cors'});
assert.equal(await previousAsset.text(),'previous','An old open tab must still resolve its hashed asset after one update');
console.log('PASS: PWA update keeps current HTML, one previous asset generation and offline snapshots');
