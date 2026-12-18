import assert from "node:assert/strict";
import {test} from "node:test";
import {webcrypto} from "node:crypto";
import {pathToFileURL} from "node:url";
import {gateway} from "./gateway.mjs";
const origin="https://test.budget.invalid",cookie="__Host-platon=1766500000."+"0".repeat(64),token="S".repeat(43);
const req=(path,method="GET",body=null,extras={})=>new Request(origin+path,{method,headers:{...(method==="POST"?{"Content-Type":"application/json","Origin":origin}:{}),...extras},...(body!==null?{body:JSON.stringify(body)}:{})});
const priv=["/budget.ashx","/hours.ashx","/life.ashx","/api/shopping","/api/appearance","/api/apple-pay/settings","/today-feed.ashx","/today-marks.ashx","/api/shopping/price?q=x","/api/work-reports","/api/work-reports/open?kind=morning"];
for(const path of priv)test("private "+path,async()=>{let calls=0;let resp=await gateway(req(path),{BUDGET_ENGINE:{fetch:async r=>{calls++;assert.equal(r.url,origin+path);assert.equal(r.headers.get("cookie"),null);return Response.json({error:"need pairing"},{status:401});}}});assert.equal(calls,1);assert.equal(resp.status,401);assert.equal(resp.headers.get("Cache-Control"),"private, no-store, max-age=0")});
test("request scope and max body",async()=>{let n=0;let env={BUDGET_ENGINE:{fetch(){n++;throw Error()}}};for(const [r,expected] of [
[req("/budget.ashx","POST",{},{"Origin":"https://other.invalid"}),403],
[req("/today-feed.ashx","GET",null,{"Sec-Fetch-Site":"cross-site"}),403],
[req("/budget.ashx","PUT"),405],
[req("/setup/import","POST",{}),404],
[req("/api/unknown"),404],
[req("/api/apple-pay","POST",{}),404],
[req("/connect?token=invalid","POST",{}),400],
[req("/hours.ashx","POST",{url:origin}),403],
[req("/hours.ashx","POST",{action:"entry",url:origin}),403],
[req("/hours.ashx","POST",{action:"entry",memo:"x".repeat(10500)}),413]
])assert.equal((await gateway(r,env)).status,expected);assert.equal(n,0)});
test("forward only expected session cookie, method, and preserve original origin",async()=>{let recorded;
 let response=await gateway(req("/hours.ashx","POST",{action:"entry"},{Cookie:"other=a; "+cookie,Authorization:"Bearer private-unrelated"}),{BUDGET_ENGINE:{async fetch(r){recorded=r;return Response.json({ok:true})}}});assert.equal(response.status,200);assert.equal(recorded.headers.get("Cookie"),cookie);assert.equal(recorded.headers.get("Authorization"),null);assert.equal(recorded.headers.get("Origin"),origin);assert.deepEqual(await recorded.json(),{action:"entry"});});
test("set-cookie only safe owner session on connect",async()=>{for(const good of [true,false]){
 const value=cookie+"; Max-Age=10; Path=/; HttpOnly; Secure; SameSite=Lax"+(good?"":"; Domain=test.budget.invalid");
 const res=await gateway(req("/connect","POST",{token}),{BUDGET_ENGINE:{fetch:()=>Response.json({connected:true},{headers:{"Set-Cookie":value}})}});
 assert.equal(res.status,good?200:502);assert.equal(res.headers.get("Set-Cookie"),good?value:null)}});
test("explicit reports redirect to trusted Docs, all others fail closed",async()=>{let env=url=>({BUDGET_ENGINE:{fetch:()=>new Response(null,{status:303,headers:{Location:url}})}});let p="/api/work-reports/open";assert.equal((await gateway(req(p),env("https://docs.google.com/document/d/DEMO/edit?tab=t.11"))).status,303);assert.equal((await gateway(req(p),env("https://example.invalid/x"))).status,502);assert.equal((await gateway(req("/budget.ashx"),env("https://docs.google.com/document/d/DEMO/edit"))).status,502)});
test("no asset fallthrough or fake successful load on outage",async()=>{assert.equal((await gateway(req("/budget.ashx"),{})).status,503);assert.equal((await gateway(req("/budget.ashx"),{BUDGET_ENGINE:{fetch(){throw Error("detail not leaked")}}})).status,502);assert.equal((await gateway(req("/budget.ashx"),{BUDGET_ENGINE:{fetch(){return new Response("<html>sign in</html>")}}})).status,502);});
test("real v253 business engine, isolated synthetic owner and in-memory facts",{skip:!process.env.BUDGET_TEST_ENGINE}, async()=>{
 const engine=(await import(pathToFileURL(process.env.BUDGET_TEST_ENGINE))).default;
 // No production tokens, D1, or any network. Only a fixed fictional row.
 const row={revision:8,data:JSON.stringify({months:{},transactions:[],synthetic:true})},access="A".repeat(43);
 let reads=0;const DB={prepare(sql){assert.match(sql,/SELECT revision, data FROM app_state/);return {first(){reads++;return row}}}};
 const env={BUDGET_ENGINE:{fetch:r=>engine.fetch(r,{ACCESS_KEY:access,DB,ASSETS:{fetch:()=>Response.error()}})}};
 for(const p of priv)assert.equal((await gateway(req(p),env)).status,401,p);assert.equal(reads,0);
 const res=await gateway(req("/connect","POST",{token:access}),env);assert.equal(res.status,200);assert.equal((await res.json()).connected,true);
 const session=res.headers.get("Set-Cookie").split(";")[0];const budget=await gateway(req("/budget.ashx","GET",null,{Cookie:session}),env);assert.equal(budget.status,200);assert.equal((await budget.json()).data.synthetic,true);assert.equal(reads,1);
});
import{DatabaseSync}from"node:sqlite";
test("v253 generates a relative 15 min pairing, consumes once, and new session preserves revision guards",{skip:!process.env.BUDGET_TEST_ENGINE}, async()=>{
 const engine=(await import(pathToFileURL(process.env.BUDGET_TEST_ENGINE))).default;
 const sql=new DatabaseSync(":memory:");const DB={prepare(sqlText){const p=sql.prepare(sqlText);let values=[];return {bind(...v){values=v;return this;},first(){return p.get(...values)||null},run(){let r=p.run(...values);return {success:true,meta:{changes:Number(r.changes)}}},all(){return {success:true,results:p.all(...values)}}}},batch(statements){return Promise.all(statements.map(x=>x.run()))}};
 const env={BUDGET_ENGINE:{fetch:r=>engine.fetch(r,{ACCESS_KEY:token,DB})}};
 let connect=async(t)=>gateway(req("/connect","POST",{token:t}),env);
 const owner=await connect(token);assert.equal(owner.status,200);const cookie=owner.headers.get("Set-Cookie").split(";")[0];
 const paired=await gateway(req("/api/devices/pair","POST",{},{Cookie:cookie}),env);
 assert.equal(paired.status,200);const {path,expiresMinutes}=await paired.json();assert.match(path,/^\/connect#[A-Za-z0-9_-]{43}$/);assert.equal(expiresMinutes,15);
 const pairAuth=await connect(path.split("#")[1]);assert.equal(pairAuth.status,200);assert.equal((await connect(path.split("#")[1])).status,401);
 let session=pairAuth.headers.get("Set-Cookie").split(";")[0];const life=await gateway(req("/life.ashx","GET",null,{Cookie:session}),env);assert.equal(life.status,200);
 const base=await life.json();const payload={revision:base.revision,data:base.data};
 assert.equal((await gateway(req("/life.ashx","POST",payload,{Cookie:session}),env)).status,200);
 assert.equal((await gateway(req("/life.ashx","POST",payload,{Cookie:session}),env)).status,409);
 sql.close();
});
test("unexpected queries and data transport blocked",async()=>{let calls=0;let env={BUDGET_ENGINE:{fetch:()=>{calls++;return Response.error()}}};for(const p of ["/budget.ashx?secret=unused","/connect?token=redacted","/api/shopping/price?q=x&q=y","/hours.ashx?refresh=2"])assert.equal((await gateway(req(p),env)).status,400);assert.equal(calls,0)});
test("stale marker is never silently discarded; fresh request required",async()=>{
 const eng={BUDGET_ENGINE:{fetch:async()=>Response.json({demo:true},{headers:{"X-Platon-Offline":"1"}})}};
 let r=await gateway(req("/budget.ashx"),eng);assert.equal(r.status,503);assert.ok(!(await r.text()).includes("demo"));});
test("pair screen and shell do not redirect to an index filename or expose fragment/query",async()=>{
 const urls=[];const ASSETS={fetch:async (r)=>{urls.push(r.url);return new Response("local html",{headers:{"Content-Type":"text/html"}})}};
 for(const path of ["/","/connect","/connect#fictional","/?demo=1"]){const r=await gateway(req(path),{ASSETS});assert.equal(r.status,200);assert.match(r.headers.get("Content-Security-Policy"),/script-src 'self'/);assert.equal(r.headers.get("Referrer-Policy"),"no-referrer");}
 assert.deepEqual(urls,[origin+"/",origin+"/",origin+"/",origin+"/?demo=1"]);});
