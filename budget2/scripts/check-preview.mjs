import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';
import cp from 'node:child_process';
let c=JSON.parse(fs.readFileSync('wrangler.json'));assert.equal(c.name,'platon-budget-v2');assert.equal(c.main,'gateway.mjs');assert.deepEqual(c.services,[{binding:'BUDGET_ENGINE',service:'platon-budget-live'}]);assert.equal(c.assets.run_worker_first,true);assert.equal(c.preview_urls,false);for(const key of ['routes','route','d1_databases','durable_objects','triggers','unsafe','kv_namespaces','queues'])assert.ok(!(key in c),key);
const files=fs.readdirSync('public',{recursive:true}).filter(p=>fs.lstatSync(path.join('public',p)).isFile());
for(let f of files){assert.ok(!/(^|\/)(?:\.env|\.git|id_rsa)|\.(?:sqlite|db|bundle|log|pem|key|map|zip)$/i.test(f),f);assert.ok(!fs.lstatSync(path.join('public',f)).isSymbolicLink());if(f.endsWith('.mjs'))cp.execFileSync(process.execPath,['--check',path.join('public',f)]);}
let html=fs.readFileSync('public/index.html','utf8');for(const m of html.matchAll(/(?:href|src)="(\/[^"#?]+)"/g))assert.ok(fs.existsSync('public'+m[1]),'Missing head asset: '+m[1]);
let man=JSON.parse(fs.readFileSync('public/manifest.webmanifest'));assert.equal(man.start_url,'/');for(const icon of man.icons)assert.ok(fs.existsSync('public'+icon.src));
console.log('Isolated target, single binding, PWA, HTML imports and public module syntax verified.');
