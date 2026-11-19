import fs from 'node:fs';import crypto from 'node:crypto';
const index=fs.readFileSync('../site/index.html','utf8');
const id=crypto.createHash('sha256').update(index).digest('hex').slice(0,12);
const worker=fs.readFileSync('../site/sw.js','utf8').replaceAll('__PLATON_VERSION__',id).replace(/const VERSION='[^']*'/,"const VERSION='platon-everyday-"+id+"'");
fs.writeFileSync('../site/sw.js',worker);
