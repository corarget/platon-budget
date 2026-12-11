import assert from "node:assert/strict";
import { validateBudget } from "../cloudflare-pages-budget/src/validation.mjs";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";

const directory = new URL("../cloudflare-worker-ready/.cloudflare/output/v1/workers/default/", import.meta.url);
const token = "A".repeat(43);
const catalogue = JSON.parse(await readFile(new URL("./real-search-catalog.json", import.meta.url), "utf8"));
const mapState = obj => ({ __iterable:"Map", data:Object.entries(obj) });
const mf = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  scriptPath: fileURLToPath(new URL("bundle/index.js", directory)),
  compatibilityDate: "2026-11-19",
  bindings: { ACCESS_KEY: token },
  d1Databases: ["DB"],
  outboundService(request) {
    const u = new URL(request.url);
    if (u.origin !== "https://green-dostavka.by" || u.pathname !== "/search/") return new Response(null,{status:503});
    const products = catalogue.green.map(p => mapState({...p,storeProduct:mapState(p.storeProduct)}));
    const search = mapState({searchValue:u.searchParams.get("search"),productsCount:products.length,products:{data:products}});
    const html = '<script id="__NEXT_DATA__">' +
      JSON.stringify({props:{initialState:JSON.stringify({search})}}) + '</script>';
    return new Response(html,{headers:{"Content-Type":"text/html"}});
  },
  assets: {
    directory: fileURLToPath(new URL("assets/", directory)),
    binding: "ASSETS",
    run_worker_first: true,
    routerConfig: { has_user_worker: true },
    assetConfig: { html_handling: "none" },
  },
}));
try {
  const host = "http://localhost";
  const anonymous = await mf.dispatchFetch(host + "/", { redirect: "manual" });
  if (anonymous.status === 500) console.error((await anonymous.clone().text()).slice(0, 2800));
  assert.equal(anonymous.status, 303);
  assert.equal(anonymous.headers.get("Location"), "/connect");
  const response = await mf.dispatchFetch(host + "/connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  assert.equal(response.status, 200);
  const headers = { Cookie: response.headers.get("Set-Cookie").split(";")[0] };
  for (const path of ["/api/work-reports", "/api/work-reports/open?kind=morning"]) {
    const unauthed = await mf.dispatchFetch(host + path, { redirect: "manual" });
    assert.equal(unauthed.status, 401);
    assert.equal(unauthed.headers.get("Location"), null);
    assert.doesNotMatch(await unauthed.text(), /google\.com|tabId/);
  }
  const reportsDB = await mf.getD1Database("DB");
  await reportsDB.prepare("CREATE TABLE work_report_tabs (kind TEXT NOT NULL, report_date TEXT NOT NULL, tab_id TEXT NOT NULL, PRIMARY KEY(kind, report_date))").run();
  const insertReport = reportsDB.prepare("INSERT INTO work_report_tabs VALUES (?,?,?)");
  for (const row of [
    ["morning","2026-12-04","t.early"],["morning","2026-12-07","t.0"],
    ["evening","2026-12-07","t.eve"],["weekly","2026-12-11","t.week"],
  ]) await insertReport.bind(...row).run();
  const getReport = path => mf.dispatchFetch(host + "/api/work-reports" + path, {headers,redirect:"manual"});
  const latest = await getReport("/open?kind=morning");
  assert.equal(latest.status,303);
  assert.match(latest.headers.get("Location"),/^https:\/\/docs\.google\.com\/document\/d\/[A-Za-z0-9_-]+\/edit\?tab=t\.0$/);
  assert.match(latest.headers.get("Cache-Control"), /no-store/);
  const old = await getReport("/open?kind=morning&date=2026-12-04");
  assert.ok(old.headers.get("Location").endsWith("?tab=t.early"));
  assert.equal((await getReport("/open?kind=morning&date=2026-12-08")).status,404);
  assert.equal((await getReport("/open?kind=morning&date=2026-02-31")).status,400);
  const byDay=await getReport("?date=2026-12-07");
  assert.deepEqual(await byDay.json(),{reports:[
    {kind:"morning",date:"2026-12-07"},
    {kind:"evening",date:"2026-12-07"},
    {kind:"weekly",date:"2026-12-11"},
  ]});
  assert.deepEqual(await (await getReport("?date=2026-12-12")).json(),{reports:[]});
  assert.equal((await mf.dispatchFetch(host + "/api/work-reports",{headers,method:"POST"})).status,405);
  const home = await mf.dispatchFetch(host + "/", { headers, redirect: "manual" });
  if (process.argv.includes("--expect-404")) {
    assert.equal(home.status, 404);
    console.log("Reproduced authenticated home-page 404 with the actual Workers Assets binding.");
  } else {
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.match(html, /<div id="root">/);
    assert.ok(html.includes("logo.png?v=4"));
    assert.ok(html.includes("brand-mark.svg"));
    assert.ok(html.includes("/fonts/manrope-variable.ttf"));
    assert.ok(html.includes("/fonts/inter-variable.ttf"));
    const manifestResponse = await mf.dispatchFetch(host + "/manifest.json", { headers });
    assert.equal(manifestResponse.status, 200);
    const manifest = await manifestResponse.json();
    assert.equal(manifest.icons[0].sizes, "512x512");
    assert.equal(manifest.icons[0].src, "./logo.png?v=4");
    const serviceWorker = await mf.dispatchFetch(host + "/sw.js", { headers });
    assert.equal(serviceWorker.status, 200);
    const serviceWorkerText=await serviceWorker.text();
    assert.match(serviceWorkerText, /platon-everyday-[a-f0-9]{12}/);
    assert.match(html, /logo\.png/);
    const logo = await mf.dispatchFetch(host + "/logo.png", { headers });
    assert.equal(logo.status, 200);
    assert.match(logo.headers.get("Content-Type"), /image\/png/);
    const logoBytes = new Uint8Array(await logo.arrayBuffer());
    assert.deepEqual([...logoBytes.slice(0,8)],[137,80,78,71,13,10,26,10]);
    const brandMark = await mf.dispatchFetch(host + "/brand-mark.svg", { headers });
    assert.equal(brandMark.status,200);
    assert.match(brandMark.headers.get("Content-Type"),/image\/svg\+xml/);
    assert.match(await brandMark.text(),/cx="391" cy="313"/);
    assert.match(serviceWorkerText,/brand-mark\.svg\?v=4/);
    for (const fontName of ["inter-variable.ttf","manrope-variable.ttf"]) {
      const font = await mf.dispatchFetch(host + "/fonts/" + fontName, { headers });
      assert.equal(font.status,200);
      assert.ok((await font.arrayBuffer()).byteLength > 100000);
    }
    let pngOffset=8, pngWidth=0, pngHeight=0, pngData=[];
    while(pngOffset+12<=logoBytes.length){
      const length=(logoBytes[pngOffset]<<24)|(logoBytes[pngOffset+1]<<16)|(logoBytes[pngOffset+2]<<8)|logoBytes[pngOffset+3];
      const type=String.fromCharCode(...logoBytes.slice(pngOffset+4,pngOffset+8));
      const data=logoBytes.slice(pngOffset+8,pngOffset+8+length);
      if(type==="IHDR"){pngWidth=(data[0]<<24)|(data[1]<<16)|(data[2]<<8)|data[3];pngHeight=(data[4]<<24)|(data[5]<<16)|(data[6]<<8)|data[7];assert.equal(data[8],8);assert.equal(data[9],6)}
      if(type==="IDAT")pngData.push(Buffer.from(data));
      pngOffset+=length+12;if(type==="IEND")break;
    }
    assert.deepEqual([pngWidth,pngHeight],[512,512]);
    assert.equal(inflateSync(Buffer.concat(pngData)).length,(512*4+1)*512);
    assert.doesNotMatch(html, /hours-progress-v2\.(js|css)/);
    assert.match(html, /name="theme-color" content="#f3f4ec"/);
    const [, script] = html.match(/src="\.\/(assets\/index-[\w-]+\.js)"/);
    const [, style] = html.match(/href="\.\/(assets\/index-[\w-]+\.css)"/);
    assert.notEqual(script, "assets/index-TQ9kY0oO.js");
    assert.notEqual(style, "assets/index-EuoVVAhN.css");
    const trackerPath = host + "/" + script;
    assert.equal((await mf.dispatchFetch(trackerPath)).status,401);
    const frontend = await mf.dispatchFetch(trackerPath,{headers});
    assert.equal(frontend.status,200);
    assert.match(frontend.headers.get("Content-Type"),/^text\/javascript/);
    const client = await frontend.text();
    const chunkPattern=/([A-Za-z][\w-]+-[A-Za-z0-9_-]+\.js)/g;
    const queue=[...client.matchAll(chunkPattern)].map(match=>match[1]);
    const seen=new Set([script.split("/").at(-1)]);
    const routeChunkTexts=[];
    while(queue.length){
      const name=queue.shift();
      if(seen.has(name))continue;
      seen.add(name);
      const chunk=await mf.dispatchFetch(host+"/assets/"+name,{headers});
      assert.equal(chunk.status,200,"Lazy route chunk unavailable: "+name);
      const chunkText=await chunk.text();
      routeChunkTexts.push(chunkText);
      for(const match of chunkText.matchAll(chunkPattern))if(!seen.has(match[1]))queue.push(match[1]);
    }
    const allClient=client+"\n"+routeChunkTexts.join("\n");
    assert.match(allClient,/Потрачено за период/);
    assert.match(allClient,/Асфальт/);
    assert.match(allClient,/Пергамент/);
    assert.match(allClient,/Без фона/);
    assert.match(allClient,/endAutofilled/);
    assert.match(allClient,/Выбор даты/);
    assert.match(allClient,/Показать дни/);
    assert.match(allClient,/Часы по дням/);
    assert.match(allClient,/Разбивка за месяц/);
    assert.match(allClient,/Расходы по категориям/);
    assert.doesNotMatch(allClient,/webgl2/);
    assert.match(html,/brand-mark\.svg/);
    assert.match(allClient,/platon:startup-ready/);
    assert.match(html,/id="boot-splash"/);
    assert.match(html,/boot-complete/);
    assert.match(html,/boot-error/);
    assert.match(html,/platon:startup-ready/);
    assert.match(html,/brand-mark\.svg\?v=4/);
    assert.doesNotMatch(allClient,/Сегодня по категориям/);
    for (const alias of ["index-TQ9kY0oO-spend-v1.js","index-TQ9kY0oO-tracker-v2.js"]) {
      const previousClient = await mf.dispatchFetch(host + "/assets/" + alias,{headers});
      assert.equal(await previousClient.text(),client);
    }
    const css = await mf.dispatchFetch(host + "/" + style,{headers});
    assert.match(css.headers.get("Content-Type"),/^text\/css/);
    const cssText = await css.text();
    assert.match(cssText,/\.date-popover/);
    assert.ok(cssText.includes(".route-placeholder"));
    assert.ok(cssText.includes(".wordmark__mark"));
    assert.ok(cssText.includes("isolation:isolate"));
    assert.ok(cssText.includes("font-family:var(--font-body)"));
    assert.ok(cssText.includes("font-family:var(--font-display)"));
    assert.ok(cssText.includes("color:var(--ink)"));
    assert.ok(cssText.includes("max-width:var(--content-width"));
    assert.equal(cssText.includes("cdn.21st.dev"), false);
    const withArchived = {revision:0,data:{months:{
      "2026-10":{salary:1000,categories:[{name:"Старые покупки",limit:50,archived:true}]},
      "2026-11":{salary:1000,categories:[]},
    },transactions:[{id:"past-transaction",date:"2026-10-08",category:"Старые покупки",amount:25}]}};
    assert.equal(validateBudget(withArchived),null);
    assert.equal(validateBudget({...withArchived,data:{...withArchived.data,periodLimit:1250.5}}),null);
    assert.match(validateBudget({...withArchived,data:{...withArchived.data,periodLimit:-1}}),/общий лимит/);
    withArchived.data.months["2026-10"].categories[0].archived="yes";
    assert.match(validateBudget(withArchived),/лимиты/);
    const chartResponse = await mf.dispatchFetch(host + "/assets/hours-progress-v2.js", { headers });
    assert.equal(chartResponse.status,404);
    assert.equal((await mf.dispatchFetch(host + "/assets/hours-progress-v2.js")).status, 401);

    for (const [, name] of html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)) {
      assert.equal((await mf.dispatchFetch(host + "/" + name, { headers })).status, 200);
    }
    const explicit = await mf.dispatchFetch(host + "/index.html", { headers });
    assert.equal(explicit.status, 200);
    assert.equal(await explicit.text(), html);
    const setup = await mf.dispatchFetch(host + "/setup", { headers });
    assert.equal(setup.status, 200);

    const retiredShopping = await mf.dispatchFetch(host + "/shopping", { headers,redirect:"manual" });
    assert.equal(retiredShopping.status,303);
    assert.equal(retiredShopping.headers.get("Location"),"/#money");
    assert.doesNotMatch(allClient,/Список покупок/);
    assert.match(allClient,/Часы и минуты/);
    assert.match(allClient,/Эффект стекла/);
    const lazyCssPattern=/([A-Za-z][\w-]+-[A-Za-z0-9_-]+\.css)/g;
    const lazyCssNames=new Set([...allClient.matchAll(lazyCssPattern)].map(match=>match[1]));
    const lazyCssTexts=[];
    for(const name of lazyCssNames){
      const lazyCss=await mf.dispatchFetch(host+"/assets/"+name,{headers});
      assert.equal(lazyCss.status,200,"Lazy route stylesheet unavailable: "+name);
      assert.match(lazyCss.headers.get("Content-Type"),/^text\/css/);
      lazyCssTexts.push(await lazyCss.text());
    }
    assert.match(cssText,/\.figma-hero/);
    assert.match(cssText,/\.figma-entry/);
    assert.match(await (await mf.dispatchFetch(host + "/devices", { headers })).text(), /Создать ссылку/);
    const fetchAuth = async (path, body, cookie = headers.Cookie) => mf.dispatchFetch(host + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {Cookie:cookie,"Content-Type":"application/json"},
      body:body === undefined ? undefined : JSON.stringify(body),
    });
    const imported = await fetchAuth("/setup/import", {
      budget: { revision: 0, data: { months: {"2026-10":{ salary: 0, categories: [] }}, transactions: [] } },
      googleToken: "test-google-token", hoursUrl: "https://script.google.com/macros/s/test/exec", journal: [],
    });
    assert.equal(imported.status, 201);
    assert.equal((await mf.dispatchFetch(host + "/api/appearance")).status,401);
    const defaultAppearance = {
      canvasColor:"#171b1e",panelColor:"#22282b",surfaceColor:"#2b3236",inputColor:"#1c2225",
      borderColor:"#414c51",textColor:"#edf0eb",mutedColor:"#aeb8b1",accentColor:"#b7a06b",
      backgroundOpacity:100,overlayOpacity:0,panelOpacity:96,surfaceOpacity:100,inputOpacity:100,
      borderOpacity:72,blur:0,radius:14,controlRadius:10,shadowOpacity:18,backgroundImage:"",
    };
    const emptyAppearance = await (await fetchAuth("/api/appearance")).json();
    assert.deepEqual([emptyAppearance.revision,emptyAppearance.appearance],[0,null]);
    const savedAppearance = await fetchAuth("/api/appearance",{appearance:defaultAppearance});
    assert.equal(savedAppearance.status,200);
    const appearancePayload = await savedAppearance.json();
    assert.equal(appearancePayload.saved,true);
    assert.equal(appearancePayload.revision,1);
    const syncedAppearance = await (await fetchAuth("/api/appearance")).json();
    assert.equal(syncedAppearance.revision,1);
    assert.deepEqual(syncedAppearance.appearance,defaultAppearance);
    assert.equal((await fetchAuth("/api/appearance",{appearance:{...defaultAppearance,backgroundImage:"javascript:alert(1)"}})).status,400);
    console.log("PASS: authenticated D1 appearance sync, defaults, revisions and background validation.");
    const db = await mf.getD1Database("DB");
    const baseline = await (await fetchAuth("/budget.ashx")).json();
    const archived = {...baseline.data,months:{"2026-10":{salary:0,categories:[{name:"Apple Pay",limit:0,archived:true}]}},transactions:[{id:"legacy-apple-expense",date:"2026-10-01",category:"Apple Pay",amount:25.1,note:"Historical entry"}]};
    assert.equal((await fetchAuth("/budget.ashx",{revision:baseline.revision,data:archived})).status,200);
    await db.prepare("CREATE TABLE shopping_list_v1 (id TEXT PRIMARY KEY, name TEXT NOT NULL)").run();
    await db.prepare("INSERT INTO shopping_list_v1 VALUES ('legacy','milk')").run();
    await db.prepare("CREATE TABLE apple_pay_events (id TEXT PRIMARY KEY)").run();
    await db.prepare("INSERT INTO apple_pay_events VALUES ('historic')").run();
    for(const path of ["/api/apple-pay","/api/apple-pay/settings","/api/shopping","/api/shopping/price"]){
      assert.equal((await fetchAuth(path)).status,410);
      assert.equal((await fetchAuth(path,{action:"clear"})).status,410);
      assert.equal((await mf.dispatchFetch(host+path)).status,410);
    }
    const preserved=await (await fetchAuth("/budget.ashx")).json();
    assert.deepEqual(preserved.data.transactions,archived.transactions);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM shopping_list_v1").first()).n,1);
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM apple_pay_events").first()).n,1);
    const modeSettings={...defaultAppearance,mode:"system"};
    assert.equal((await fetchAuth("/api/appearance",{appearance:modeSettings})).status,200);
    assert.equal((await (await fetchAuth("/api/appearance")).json()).appearance.mode,"system");
    assert.equal((await fetchAuth("/api/appearance",{appearance:{...modeSettings,mode:"invalid"}})).status,400);
    console.log("PASS: retired routes return 410, legacy expense and D1 tables preserved, theme mode validated.");

    const pairing = await fetchAuth("/api/devices/pair", {});
    assert.equal(pairing.status,200);
    const key = (await pairing.json()).path.split("#")[1];
    const attempts = await Promise.all([
      fetchAuth("/connect",{token:key},""), fetchAuth("/connect",{token:key},""),
    ]);
    assert.deepEqual(attempts.map(r=>r.status).sort(),[200,401]);
    const pairedCookie = attempts.find(r=>r.status===200).headers.get("Set-Cookie").split(";")[0];
    assert.equal((await fetchAuth("/budget.ashx",undefined,pairedCookie)).status,200);
    console.log("PASS: device pairing and authenticated budget access.");

  }
} finally {
  await mf.dispose();
}
