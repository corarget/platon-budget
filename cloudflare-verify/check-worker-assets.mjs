import assert from "node:assert/strict";
import { validateBudget } from "../cloudflare-pages-budget/src/validation.mjs";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { Window } from "happy-dom";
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
  const home = await mf.dispatchFetch(host + "/", { headers, redirect: "manual" });
  if (process.argv.includes("--expect-404")) {
    assert.equal(home.status, 404);
    console.log("Reproduced authenticated home-page 404 with the actual Workers Assets binding.");
  } else {
    assert.equal(home.status, 200);
    const html = await home.text();
    assert.match(html, /<div id="root">/);
    assert.match(html, /<script src="\.\/assets\/platon-appearance-v1\.js"><\/script>/);
    const appearance = await mf.dispatchFetch(host + "/assets/platon-appearance-v1.js", { headers });
    assert.equal(appearance.status, 200);
    const appearanceJs = await appearance.text();
    assert.match(appearanceJs, /platon\.appearance\.v1/);
    assert.doesNotMatch(html, /hours-progress-v2\.(js|css)/);
    assert.match(html, /name="theme-color" content="#f3f5f9"/);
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
    assert.match(client,/Потрачено сегодня/);
    assert.match(client,/endAutofilled/);
    assert.match(client,/Выбор даты/);
    assert.match(client,/Подробная статистика/);
    assert.match(client,/Часы по дням/);
    assert.match(client,/Разбивка за месяц/);
    assert.match(client,/Расходы по категориям/);
    assert.doesNotMatch(client,/Сегодня по категориям/);
    for (const alias of ["index-TQ9kY0oO-spend-v1.js","index-TQ9kY0oO-tracker-v2.js"]) {
      const previousClient = await mf.dispatchFetch(host + "/assets/" + alias,{headers});
      assert.equal(await previousClient.text(),client);
    }
    const css = await mf.dispatchFetch(host + "/" + style,{headers});
    assert.match(css.headers.get("Content-Type"),/^text\/css/);
    const clientCss = await css.text();
    const fontRefs = [...clientCss.matchAll(/url\\(([^)]+\\.woff2(?:\\?[^)]*)?)\\)/g)];
    assert.ok(fontRefs.length > 0, "local Inter font files must be referenced by the bundled stylesheet");
    for (const [, reference] of fontRefs) {
      const fontUrl = new URL(reference.replace(/^["']|["']$/g, ""), host + "/" + style);
      const fontResponse = await mf.dispatchFetch(fontUrl.href, { headers });
      assert.equal(fontResponse.status, 200, "local font asset " + fontUrl.pathname);
      assert.match(fontResponse.headers.get("Content-Type"), /^font\\/woff2/);
      assert.ok((await fontResponse.arrayBuffer()).byteLength > 1000, "font asset must contain binary font data");
    }
    assert.match(clientCss,/\.overview-metrics/);
    assert.match(clientCss,/\.entry-composer/);
    assert.match(clientCss,/\.date-popover/);
    for (const width of [320, 1440]) {
      const viewport = new Window({ width, height: 840, settings: {
        enableJavaScriptEvaluation: true, suppressInsecureJavaScriptEnvironmentWarning: true,
      }});
      try {
        viewport.localStorage.setItem("platon.appearance.v1", JSON.stringify({ mode: "dark", corners: "rounded" }));
        viewport.document.head.innerHTML = "<style>" + clientCss + "</style>";
        viewport.document.body.innerHTML = '<section class="entry-composer"><header class="entry-composer-title">Записать расход</header></section>';
        viewport.eval(appearanceJs);
        const title = viewport.document.querySelector(".entry-composer-title");
        assert.equal(viewport.getComputedStyle(title).borderRadius, "12px", `control radius token at ${width}px`);
      } finally {
        await viewport.happyDOM.close();
      }
    }
    const withArchived = {revision:0,data:{months:{
      "2026-10":{salary:1000,categories:[{name:"Старые покупки",limit:50,archived:true}]},
      "2026-11":{salary:1000,categories:[]},
    },transactions:[{id:"past-transaction",date:"2026-10-08",category:"Старые покупки",amount:25}]}};
    assert.equal(validateBudget(withArchived),null);
    withArchived.data.months["2026-10"].categories[0].archived="yes";
    assert.match(validateBudget(withArchived),/лимиты/);
    const chartResponse = await mf.dispatchFetch(host + "/assets/hours-progress-v2.js", { headers });
    assert.match(chartResponse.headers.get("Content-Type"), /^text\/javascript/);
    assert.match(await chartResponse.text(), /На сегодняшний день/);
    assert.equal((await mf.dispatchFetch(host + "/assets/hours-progress-v2.js")).status, 401);

    for (const [, name] of html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)) {
      assert.equal((await mf.dispatchFetch(host + "/" + name, { headers })).status, 200);
    }
    const explicit = await mf.dispatchFetch(host + "/index.html", { headers });
    assert.equal(explicit.status, 200);
    assert.equal(await explicit.text(), html);
    const setup = await mf.dispatchFetch(host + "/setup", { headers });
    assert.equal(setup.status, 200);

    const shoppingHtml = await (await mf.dispatchFetch(host + "/shopping", { headers })).text();
    assert.match(shoppingHtml, /Список покупок/);
    assert.match(shoppingHtml, /shopping-editor-dialog/);
    assert.match(shoppingHtml, /platon-appearance-v1\.js/);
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
    const keyPath = "/api/apple-pay/settings";
    const sendApplePay = (key, body) => mf.dispatchFetch(host + "/api/apple-pay", {
      method: "POST", headers: {"Content-Type":"application/json",Authorization:"Bearer "+key}, body: JSON.stringify(body),
    });
    assert.equal((await mf.dispatchFetch(host + keyPath)).status, 401);
    assert.equal((await sendApplePay("A".repeat(43), {})).status, 401);
    const {key:applePayKey} = await (await fetchAuth(keyPath, {action:"create"})).json();
    assert.match(applePayKey,/^[A-Za-z0-9_-]{43}$/);
    const purchase = {purchasedAt:"2026-11-01T09:30:00+03:00",amount:"4,50\u00a0BYN",merchant:"Test Shop"};
    const snapshot = async () => (await (await fetchAuth("/budget.ashx")).json()).data;
    const payloadOf = async response => {
      const payload=await response.json();
      assert.equal(response.status,200,JSON.stringify(payload));
      return payload;
    };
    assert.equal((await payloadOf(await sendApplePay(applePayKey, {test:true}))).status,"test");
    const delivery = async () => (await (await fetchAuth(keyPath)).json()).delivery;
    assert.equal((await delivery()).status,"test");
    assert.equal((await sendApplePay("A".repeat(43), {test:true})).status,401);
    assert.equal((await delivery()).status,"test");
    const bad = await sendApplePay(applePayKey,{...purchase,amount:"4,50",purchasedAt:""});
    assert.equal(bad.status,400);
    assert.equal((await delivery()).status,"error");
    assert.match((await delivery()).detail,/ISO 8601/);
    assert.equal((await sendApplePay(applePayKey,{...purchase,currency:"EUR"})).status,400);
    assert.equal((await snapshot()).transactions.length,0);
    const imports = await Promise.all([sendApplePay(applePayKey,purchase),sendApplePay(applePayKey,purchase)]);
    for (const result of imports) assert.equal((await payloadOf(result)).status,"posted");
    assert.deepEqual((await snapshot()).transactions.map(({amount,category,date})=>[amount,category,date]),[[4.5,"Apple Pay","2026-11-01"]]);
    const foreign = {...purchase, id:"foreign", amount:7, currency:"EUR"};
    assert.equal((await payloadOf(await sendApplePay(applePayKey,foreign))).status,"pending");
    const listing = await (await fetchAuth(keyPath)).json();
    assert.equal(listing.key,undefined);
    assert.equal(listing.pending.length,1);
    assert.equal(listing.delivery.status,"pending");
    const [{id:pendingId}] = listing.pending;
    assert.equal((await payloadOf(await fetchAuth(keyPath,{action:"approve",id:pendingId,amount:"25,10"}))).status,"posted");
    assert.equal((await snapshot()).transactions.at(-1).amount,25.1);
    assert.match((await snapshot()).transactions.at(-1).note,/7 EUR/);
    assert.equal((await payloadOf(await sendApplePay(applePayKey,foreign))).status,"posted");
    const noCurrency={...purchase,id:"no-currency",amount:"4,50",currency:undefined};
    assert.equal((await payloadOf(await sendApplePay(applePayKey,noCurrency))).status,"pending");
    const discardedId=(await (await fetchAuth(keyPath)).json()).pending[0].id;
    assert.equal((await payloadOf(await fetchAuth(keyPath,{action:"discard",id:discardedId}))).ok,true);
    assert.equal((await payloadOf(await sendApplePay(applePayKey,noCurrency))).status,"discarded");
    assert.equal((await snapshot()).transactions.length,2);
    await fetchAuth(keyPath,{action:"revoke"});
    assert.equal((await sendApplePay(applePayKey,purchase)).status,401);
    console.log("PASS: scoped Apple Pay key, dry run, concurrent duplicate, currency review, and revocation.");

    const db = await mf.getD1Database("DB");
    await db.prepare("CREATE TABLE shopping_list_v1 (id TEXT PRIMARY KEY, name TEXT NOT NULL, qty INTEGER NOT NULL, unit TEXT NOT NULL, checked INTEGER NOT NULL DEFAULT 0, quote TEXT, created TEXT NOT NULL) STRICT").run();
    const legacyId = crypto.randomUUID();
    await db.prepare("INSERT INTO shopping_list_v1 (id,name,qty,unit,created) VALUES (?, 'бананы',1000,'pack','2026-11-19T10:00:00Z')").bind(legacyId).run();
    const findItem = async id => (await (await fetchAuth("/api/shopping")).json()).items.find(item => item.id === id);
    assert.equal((await findItem(legacyId)).legacyDefault,true);
    const oldMilkId = crypto.randomUUID();
    const oldMilkQuote = JSON.stringify({source:"edostavka",id:802098,label:"Молоко Рогачевъ",priceCents:196,basis:"pack",pack:{unit:"l",milli:900}});
    await db.prepare("INSERT INTO shopping_list_v1 (id,name,qty,unit,created,quote) VALUES (?, 'молоко',1000,'pack','2026-11-19T10:00:00Z',?)").bind(oldMilkId,oldMilkQuote).run();
    assert.equal((await findItem(oldMilkId)).quote.manufacturer,"ОАО «Рогачевский МКК»");
    assert.equal((await db.prepare("SELECT quote FROM shopping_list_v1 WHERE id=?").bind(oldMilkId).first()).quote,oldMilkQuote);
    await fetchAuth("/api/shopping",{id:oldMilkId,action:"delete"});
    const bananaPrice = {source:"edostavka",id:5,label:"Банан",priceCents:529,basis:"kg",snapshot:true};
    const banana = {id:legacyId,name:"бананы",unit:"pack",action:"estimate",quote:bananaPrice,inferUnit:true};
    assert.equal((await fetchAuth("/api/shopping",banana)).status,200);
    assert.deepEqual([ (await findItem(legacyId)).unit, (await findItem(legacyId)).qty ],["kg",1000]);
    const autoId = crypto.randomUUID();
    const addBanana = {id:autoId,name:"бананы",qty:500,unit:"auto",action:"add"};
    assert.equal((await fetchAuth("/api/shopping",addBanana)).status,200);
    assert.equal((await findItem(autoId)).autoUnit,true);
    await fetchAuth("/api/shopping",{...banana,id:autoId,quote:{...bananaPrice,basis:"pack"}});
    assert.equal((await findItem(autoId)).quote,null);
    await fetchAuth("/api/shopping",{...banana,id:autoId});
    const automatic = await findItem(autoId);
    assert.deepEqual([automatic.qty,automatic.unit,automatic.autoUnit],[500,"kg",false]);
    const greenQuote={source:"green",id:15,label:"Творог 2%",priceCents:187,basis:"pack",path:"/product/tvorog-15/"};
    await fetchAuth("/api/shopping",{...addBanana,id:autoId,action:"edit",name:"творог",qty:1000,unit:"pack",quote:greenQuote});
    assert.equal((await findItem(autoId)).quote.url,"https://green-dostavka.by/product/tvorog-15/");
    const explicitId = crypto.randomUUID();
    await fetchAuth("/api/shopping",{...addBanana,id:explicitId,unit:"pack",qty:1000});
    await fetchAuth("/api/shopping",{...banana,id:explicitId});
    const explicitUnit = await findItem(explicitId);
    assert.deepEqual([explicitUnit.qty,explicitUnit.unit,explicitUnit.quote,explicitUnit.legacyDefault],[1000,"pack",null,false]);
    for (const id of [legacyId,autoId,explicitId]) await fetchAuth("/api/shopping",{id,action:"delete"});

    const id = crypto.randomUUID();
    const add = {id,action:"add",name:"молоко",qty:2000,unit:"l"};
    assert.equal((await fetchAuth("/api/shopping",add,"")).status,401);
    assert.equal((await fetchAuth("/api/shopping",add)).status,200);
    assert.equal((await fetchAuth("/api/shopping",add)).status,200);
    assert.deepEqual((await (await fetchAuth("/api/shopping")).json()).items.map(x=>x.name),["молоко"]);
    assert.equal((await fetchAuth("/api/shopping",{id,action:"toggle",checked:true})).status,200);
    assert.equal((await (await fetchAuth("/api/shopping")).json()).items[0].checked,true);
    assert.equal((await fetchAuth("/api/shopping",{id,action:"price",quote:{source:"manual",basis:"l",priceCents:335}})).status,200);
    assert.equal((await (await fetchAuth("/api/shopping")).json()).items[0].quote.priceCents,335);
    const edit = {id,action:"edit",name:"Молоко 1 л",qty:3000,unit:"pack",quote:{source:"manual",basis:"pack",priceCents:355}};
    assert.equal((await fetchAuth("/api/shopping",{...edit,qty:3500})).status,400);
    assert.equal((await fetchAuth("/api/shopping",edit)).status,200);
    const saved = (await (await fetchAuth("/api/shopping")).json()).items[0];
    assert.deepEqual([saved.name,saved.qty,saved.unit,saved.checked,saved.quote.priceCents],["Молоко 1 л",3000,"pack",true,355]);
    const estimate = {...edit, action:"estimate", quote:{source:"edostavka",id:100,label:"Молоко",basis:"pack",priceCents:275,snapshot:true,difference:"2,2% вместо 2%"},checkedAt:"2026-11-19T10:00:00Z"};
    assert.equal((await fetchAuth("/api/shopping",estimate)).status,200);
    assert.equal((await (await fetchAuth("/api/shopping")).json()).items[0].quote.priceCents,355);
    assert.equal((await fetchAuth("/api/shopping",{...edit,quote:null})).status,200);
    assert.equal((await fetchAuth("/api/shopping",{id,action:"toggle",checked:false})).status,200);
    assert.equal((await fetchAuth("/api/shopping",estimate)).status,200);
    const price = (await (await fetchAuth("/api/shopping")).json()).items[0].quote;
    assert.equal(price.snapshot,true);
    assert.equal(price.difference,"2,2% вместо 2%");
    const shoppingAsset = await mf.dispatchFetch(host + "/assets/shopping-v16.js", { headers });
    assert.equal(shoppingAsset.status,200);
    const module = await shoppingAsset.text();
    assert.equal((await mf.dispatchFetch(host + "/assets/shopping-v9.js", { headers })).status,200);
    assert.match(await (await mf.dispatchFetch(host + "/assets/shopping-v16.css", { headers })).text(), /shopping-product-specs/);
    assert.equal((await fetchAuth("/api/shopping",{id,action:"delete"})).status,200);
    assert.equal((await (await fetchAuth("/api/shopping")).json()).items.length,0);

    const listEntryId = crypto.randomUUID();
    const brandedId = crypto.randomUUID();
    const newId = crypto.randomUUID();
    await fetchAuth("/api/shopping",{...add,id:listEntryId,name:"греч йогурт"});
    await fetchAuth("/api/shopping",{...add,id:brandedId,name:"киндер буэно"});
    await fetchAuth("/api/shopping",{...add,id:newId,name:"бананы"});
    await fetchAuth("/api/shopping",{id:brandedId,action:"toggle",checked:true});
    assert.equal((await findItem(listEntryId)).displayName,"Греческий йогурт");
    assert.equal((await findItem(listEntryId)).name,"греч йогурт");
    assert.equal((await findItem(brandedId)).displayName,"Kinder Bueno");
    const ids=[listEntryId,brandedId,...Array.from({length:298},()=>crypto.randomUUID())];
    const clear = {action:"clear",ids};
    assert.equal((await fetchAuth("/api/shopping",clear,"")).status,401);
    assert.equal((await fetchAuth("/api/shopping",{...clear,ids:[newId,"invalid"]})).status,400);
    assert.equal((await fetchAuth("/api/shopping",clear)).status,200);
    assert.equal((await fetchAuth("/api/shopping",clear)).status,200);
    assert.deepEqual((await (await fetchAuth("/api/shopping")).json()).items.map(item=>item.id),[newId]);
    await fetchAuth("/api/shopping",{id:newId,action:"delete"});

    const pairing = await fetchAuth("/api/devices/pair", {});
    assert.equal(pairing.status,200);
    const key = (await pairing.json()).path.split("#")[1];
    const attempts = await Promise.all([
      fetchAuth("/connect",{token:key},""), fetchAuth("/connect",{token:key},""),
    ]);
    assert.deepEqual(attempts.map(r=>r.status).sort(),[200,401]);
    const pairedCookie = attempts.find(r=>r.status===200).headers.get("Set-Cookie").split(";")[0];
    assert.equal((await fetchAuth("/shopping",undefined,pairedCookie)).status,200);
    const names = ["чипсы","пельмени","пингви","буено"];
    for (const name of names) {
      assert.equal((await fetchAuth("/api/shopping",{action:"add",id:crypto.randomUUID(),name,qty:1000,unit:"auto"})).status,200);
    }
    const browser = new Window({url:host+"/shopping", settings:{enableJavaScriptEvaluation:true,suppressInsecureJavaScriptEnvironmentWarning:true}});
    try {
      const page = await (await fetchAuth("/shopping")).text();
      assert.match(page,/shopping-v16\.js/);
      browser.document.body.innerHTML = page.split("<body>")[1].split("</body>")[0];
      let lookupOnline = false;
      let forceLiveRetry = true;
      const priceRequests = [];
      browser.fetch = (path, options) => {
        if (path.startsWith("/api/shopping/price?")) {
          const params = new URL(path,host).searchParams;
          priceRequests.push({query:params.get("q"),quick:params.has("quick")});
          if (!lookupOnline || (forceLiveRetry && params.has("quick"))) {
            return Promise.resolve(Response.json({products:[], unavailable:!lookupOnline}));
          }
        }
        const body = options?.body ? JSON.parse(options.body) : undefined;
        return fetchAuth(path,body,pairedCookie);
      };
      browser.eval(module);
      const eventually = async test => {
        for (let i=0;i<100;i++) {
          if (await test()) return;
          await new Promise(resolve=>setTimeout(resolve,25));
        }
        assert.fail("Shopping UI did not settle");
      };
      const rows = () => [...browser.document.querySelectorAll(".shopping-row")];
      await eventually(() => rows().length===4&&rows().every(row=>row.textContent.includes("Магазины сейчас не отвечают")));
      lookupOnline = true;
      for (const row of rows()) { row.querySelector(".shopping-row-menu").open=true; row.querySelector('[data-action="retry-price"]').click(); }
      await eventually(() => rows().filter(row=>row.querySelector(".shopping-source-link")).length===3);
      await eventually(() => rows().find(row=>row.textContent.includes("Kinder Bueno")).textContent.includes("Точного совпадения"));
      await eventually(async () => {
        const {items} = await (await fetchAuth("/api/shopping")).json();
        return items.filter(item=>item.quote?.source==="green").length===3;
      });
      const persisted = (await (await fetchAuth("/api/shopping")).json()).items;
      for(const name of names.slice(0,3)) {
        const item = persisted.find(row=>row.name===name);
        assert.equal(item.qty,1000);
        assert.equal(item.quote?.source,"green");
        assert.equal(item.quote?.snapshot,false);
      }
      assert.equal(persisted.find(row=>row.name==="буено").quote,null);
      forceLiveRetry = false;
      const knownProducts = [
        { name:"Flash ягодный", source:"sosedi", priceCents:299 },
        { name:"Чипсы томат мегчипс", source:"green", priceCents:459 },
      ];
      for (const {name} of knownProducts) {
        assert.equal((await fetchAuth("/api/shopping",{
          action:"add",id:crypto.randomUUID(),name,qty:1000,unit:"auto",
        })).status,200);
      }
      browser.dispatchEvent(new browser.Event("focus"));
      await eventually(async () => {
        const {items} = await (await fetchAuth("/api/shopping")).json();
        return knownProducts.every(({name,source,priceCents}) =>
          items.some(item=>item.name===name && item.quote?.source===source &&
            item.quote?.priceCents===priceCents && item.quote?.snapshot));
      });
      for (const {name} of knownProducts) {
        assert.deepEqual(priceRequests.filter(entry=>entry.query===name),[{query:name,quick:true}]);
      }

    } finally {
      await browser.happyDOM.close();
    }
    console.log("PASS: authenticated shopping UI retries failed prices and saves three catalogue offers in D1.");

  }
} finally {
  await mf.dispose();
}
