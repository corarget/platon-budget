import assert from 'node:assert/strict';
import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,relative} from 'node:path';

const root=resolve('cloudflare-worker-ready/.cloudflare/output/v1/workers/default/assets');
const html=await readFile(resolve(root,'index.html'),'utf8');
const entryMatch=html.match(/<script[^>]+src="\.\/(assets\/[^"]+\.js)"/);
const cssMatch=html.match(/<link[^>]+href="\.\/(assets\/[^"]+\.css)"/);
assert.ok(entryMatch,'Built HTML must reference the entry JavaScript asset');
assert.ok(cssMatch,'Built HTML must reference the entry CSS asset');

async function files(dir){
 const rows=[];
 for(const item of await readdir(dir,{withFileTypes:true})){
  const path=resolve(dir,item.name);
  if(item.isDirectory())rows.push(...await files(path));
  else rows.push(path);
 }
 return rows;
}
const assets=(await files(root)).filter(path=>relative(root,path).replaceAll('\\\\','/').startsWith('assets/')&&/\.(?:js|css)$/.test(path));
const sizes=new Map(await Promise.all(assets.map(async path=>[relative(root,path).replaceAll('\\','/'),(await stat(path)).size])));
const entry=entryMatch[1],css=cssMatch[1],javascript=[...sizes].filter(([name])=>name.endsWith('.js'));
const lazy=javascript.filter(([name])=>name!==entry);
const totalJs=javascript.reduce((sum,[,size])=>sum+size,0);
const largestLazy=Math.max(0,...lazy.map(([,size])=>size));
const kib=value=>Math.round(value/1024*10)/10;

assert.ok(sizes.has(entry),`Missing entry asset ${entry}`);
assert.ok(sizes.has(css),`Missing stylesheet ${css}`);
const report={
 entry:{file:entry,kib:kib(sizes.get(entry))},
 css:{file:css,kib:kib(sizes.get(css))},
 lazy:lazy.map(([file,size])=>({file,kib:kib(size)})).sort((a,b)=>b.kib-a.kib),
 totalJavaScriptKiB:kib(totalJs)
};
console.log(JSON.stringify(report,null,2));

assert.ok(lazy.length>=3,'Hours, money, shopping and settings must remain split from the initial route');
assert.ok(sizes.get(entry)<=280*1024,`Initial JavaScript exceeds 280 KiB: ${kib(sizes.get(entry))} KiB`);
assert.ok(sizes.get(css)<=100*1024,`Initial CSS exceeds 100 KiB: ${kib(sizes.get(css))} KiB`);
assert.ok(largestLazy<=300*1024,`Largest lazy section exceeds 300 KiB: ${kib(largestLazy)} KiB`);
assert.ok(totalJs<=600*1024,`Total JavaScript exceeds 600 KiB: ${kib(totalJs)} KiB`);

console.log('PASS: initial and lazy-loaded asset budgets');
