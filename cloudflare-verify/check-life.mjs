import assert from "node:assert/strict";
import {handleLife,validateLifeState} from "../cloudflare-pages-budget/src/life.mjs";

let row=null;
const db={
 prepare(sql){
  let values=[];
  return {
   bind(...args){values=args;return this},
   async run(){
    if(sql.includes("CREATE TABLE IF NOT EXISTS life_state"))return {meta:{changes:0}};
    if(sql.includes("INSERT INTO life_state")){
     const [payload,expected]=values;
     if(!row){if(expected!==0)return {meta:{changes:0}};row={revision:1,data:payload};return {meta:{changes:1}}}
     if(row.revision!==expected)return {meta:{changes:0}};
     row={revision:row.revision+1,data:payload};return {meta:{changes:1}};
    }
    throw new Error("Unexpected SQL: "+sql);
   },
   async first(){return row}
  };
 }
};
const url="https://budget.test/life.ashx";
const first=await (await handleLife(new Request(url),db)).json();
assert.equal(first.revision,0);
assert.equal(first.data.schemaVersion,1);
assert.equal(first.data.campaign.title,"AI-агент поддержки Playfood");
assert.equal(first.data.areas.length,8);
assert.deepEqual(first.data.areas.map(area=>area.baseline),[7,8,3,3,4,6,4,3]);
assert.ok(first.data.areas.every(area=>area.score===null));
assert.equal(validateLifeState(first.data),null);

const next=structuredClone(first.data);
next.campaign.progress=15;
const saved=await handleLife(new Request(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:0,data:next})}),db);
assert.equal(saved.status,200);
assert.deepEqual(await saved.json(),{revision:1});

const loaded=await (await handleLife(new Request(url),db)).json();
assert.equal(loaded.revision,1);
assert.equal(loaded.data.campaign.progress,15);

await assert.rejects(handleLife(new Request(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:0,data:next})}),db),error=>error.status===409);

const invalidArea=structuredClone(next);
invalidArea.areas[0].score=12;
assert.match(validateLifeState(invalidArea),/оценки сфер/);

const invalid=structuredClone(next);
invalid.campaign.progress=140;
assert.match(validateLifeState(invalid),/кампанию/);
await assert.rejects(handleLife(new Request(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({revision:1,data:invalid})}),db),error=>error.status===400);

console.log("PASS: life dashboard defaults, D1 persistence, optimistic concurrency and input validation.");
