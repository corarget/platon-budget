import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { parseCatalog, searchCatalogs } from "../cloudflare-pages-budget/src/shopping.mjs";
import { chooseOffers, parseProductRequest, productDisplayName, readFat } from "../cloudflare-pages-budget/src/catalog-match.mjs";
for (const [raw,title] of [
  ["греч йогурт","Греческий йогурт"],
  ["йогурт греч. teos","Греческий йогурт Teos"],
  ["манка","Манная крупа"],
  ["бананы","Бананы"],
  ["молоко литр","Молоко, 1 л"],
  ["творог 2пр","Творог 2%"],
  ["творог обезжир","Творог обезжиренный"],
  ["тварог обезж.","Творог обезжиренный"],
  ["молоко обезжир.","Молоко обезжиренное"],
  ["кефир обезжирен","Кефир обезжиренный"],
  ["творог Савушкин 2пр","Творог Савушкин 2%"],
  ["киндер буэно","Kinder Bueno"],
  ["киндер флеш","Kinder Choco Fresh"],
  ["Kinder чоко фрэш","Kinder Choco Fresh"],
  ["киндер пингви","Kinder Pingui"],
  ["флэш","Flash"],
]) assert.equal(productDisplayName(raw),title);
assert.equal(parseProductRequest("киндер буено").term,"kinder bueno");
assert.equal(chooseOffers(parseProductRequest("киндер буэно"),[{label:"Батончик Kinder Bueno"}]).length,1);
assert.equal(parseProductRequest("киндер флеш").term,"kinder choco fresh");
assert.deepEqual(chooseOffers(parseProductRequest("киндер флеш"),[
  {id:1,label:"Kinder Choco Fresh"}, {id:2,label:"Kinder Bueno"}, {id:3,label:"Flash Energy"},
]).map(p=>p.id),[1]);
assert.equal(chooseOffers(parseProductRequest("творог Savushkin"),[{label:"Творог Савушкин"}]).length,1);
assert.equal(chooseOffers(parseProductRequest("творог савушкин"),[{label:"Творог Savushkin"}]).length,1);
assert.deepEqual(parseProductRequest("творог обезжир"),{term:"творог",fat:0,pack:null});
const curdOptions = ["Творог обезжиренный", "Творог 0%", "Творог 9%"].map(label=>({label,fat:readFat(label)}));
assert.deepEqual(chooseOffers(parseProductRequest("творог обезжир"),curdOptions).map(offer=>offer.eligible),[true,true,false]);
const samples = JSON.parse(await readFile(new URL("./edostavka-samples.json",import.meta.url),"utf8"));
const html = products => '<script id="__NEXT_DATA__" type="application/json">' + JSON.stringify({props:{pageProps:{listing:{products}}}}) + '</script>';
const milk = parseCatalog(html(samples.milk));
assert.equal(milk[0].source,"edostavka");
assert.equal(milk[0].priceCents,242);
assert.deepEqual(milk[0].pack,{unit:"l",milli:900});
const bananas = parseCatalog(html(samples.bananas));
assert.equal(bananas[0].basis,"kg");
assert.equal(bananas[0].priceCents,529);
assert.equal(bananas[0].pack,null);
globalThis.fetch = async function(url) {
  if(url.origin!=="https://edostavka.by") return new Response("down",{status:503});
  assert.equal(url.pathname,"/search");
  assert.equal(url.searchParams.get("query"),"молоко");
  return new Response(html(samples.milk),{headers:{"Content-Type":"text/html"}});
};
const origin = new URL("https://example.test/api/shopping/price?q="+encodeURIComponent("молоко"));
const fromShop = await (await searchCatalogs(origin)).json();
assert.equal(fromShop.unavailable, false);
assert.equal(fromShop.products.find(product => !product.snapshot).priceCents, 242);
globalThis.fetch = async () => new Response("down",{status:503});
const lookup = async name => (await searchCatalogs(new URL("/api/shopping/price?q="+encodeURIComponent(name),origin))).json();
assert.equal((await lookup("киндер пингви")).products[0].id,19703);
assert.equal((await lookup("флеш")).products[0].id,2221489);
assert.deepEqual((await lookup("киндер флеш")).products,[]);

const quickCatalogFetches = [];
globalThis.fetch = async url => {
  quickCatalogFetches.push(url.href);
  return new Response("down", {status:503});
};
for (const [name, source, id, cents, pack] of [
  ["Flash ягодный", "sosedi", 300384823, 299, {unit:"l",milli:450}],
  ["Чипсы томат мегчипс", "green", 37038506, 459, {unit:"kg",milli:200}],
]) {
  const url = new URL("/api/shopping/price", origin);
  url.search = new URLSearchParams({q:name,quick:"1"});
  const result = await (await searchCatalogs(url)).json();
  const offer = result.products.find(product => product.source === source && product.id === id);
  assert.ok(offer?.eligible, name);
  assert.equal(offer.priceCents, cents);
  assert.deepEqual(offer.pack, pack);
  assert.ok(offer.snapshot);
}
assert.deepEqual(quickCatalogFetches, []);

globalThis.fetch = async url => {
  if (url.origin !== "https://edostavka.by") return new Response("down",{status:503});
  assert.equal(url.searchParams.get("query"),"kinder choco fresh");
  return new Response(html([
    {productId:1,productName:"Kinder Choco Fresh 41 г",quantityInfo:{measure:"шт"},price:{basePrice:2}},
    {productId:2,productName:"Kinder Pingui 30 г",quantityInfo:{measure:"шт"},price:{basePrice:1}},
  ]),{headers:{"Content-Type":"text/html"}});
};
assert.deepEqual((await lookup("Киндер флеш")).products.map(p=>p.id),[1]);
globalThis.fetch = async () => new Response("down",{status:503});
const fallback = await lookup("молок литр 2пр");
assert.equal(fallback.query, "молоко");
assert.equal(fallback.unavailable, true);
assert.equal(fallback.products[0].snapshot, true);
assert.equal(fallback.products[0].priceCents, 286);
assert.deepEqual(fallback.products[0].pack, {unit:"l",milli:1000});
assert.equal(fallback.products[0].difference,"2,2% вместо 2%");
const curd = (await lookup("творог 2пр")).products.find(p=>p.source==="edostavka");
assert.equal(curd.priceCents,207);
assert.equal(curd.fat,2);
assert.equal(curd.difference,"");
const yogurt = await lookup("греч йогурт");
assert.equal(yogurt.query,"греческий йогурт");
assert.match(yogurt.products[0].label,/Йогурт греческий/u);
assert.equal(yogurt.products[0].snapshot,true);
const banana = (await lookup("бананы")).products.find(p=>p.source==="edostavka");
assert.equal(banana.basis,"kg");
assert.equal(banana.priceCents,529);
assert.deepEqual((await lookup("космические печенюшки")).products,[]);
const brandRequests = [];
globalThis.fetch = async url => {
  brandRequests.push(url.href);
  return new Response("down", {status:503});
};
const iceCream = (await lookup("Каприз")).products;
assert.ok(brandRequests.includes("https://sosedi-dostavka.by/categories/morozhenoe"));
assert.equal(iceCream.find(p=>p.source==="edostavka").priceCents,240);
const sosediIceCream = iceCream.find(p=>p.source==="sosedi");
assert.equal(sosediIceCream.priceCents,223);
assert.deepEqual(sosediIceCream.pack,{unit:"kg",milli:90});
assert.equal(sosediIceCream.snapshot,true);
globalThis.fetch = async () => new Response("down",{status:503});
const semolina = await lookup("манка");
assert.equal(semolina.products.find(p=>p.source==="sosedi").priceCents,199);
assert.equal(semolina.query,"манная крупа");
assert.equal(semolina.products[0].id,220986);
assert.equal(semolina.products[0].priceCents,217);
assert.equal(semolina.products[0].snapshot,true);
assert.equal(semolina.products[0].basis,"pack");
const markets=await lookup("творог 2%");
for(const vendor of ["edostavka","green","sosedi"]){
 const offer=markets.products.find(p=>p.source===vendor && p.eligible);
 assert.ok(offer, vendor);
 assert.equal(offer.fat,2);
}
assert.equal((await lookup("бананы")).products.find(p=>p.source==="sosedi").priceCents,459);
const greenRaw=JSON.parse(await readFile(new URL("./green-curd.json",import.meta.url),"utf8")).items;
const sosediRaw=JSON.parse(await readFile(new URL("./sosedi-curd.json",import.meta.url),"utf8")).items;
const greenState={catalog:{data:[["selectedCategoryId",1],["productsByCategory",{data:[[1,{items:greenRaw}]]}]]}};
const greenHtml='<script id="__NEXT_DATA__">'+JSON.stringify({props:{initialState:JSON.stringify(greenState)}})+'</script>';
const sosediHtml='<script>window.SERVER_DATA='+JSON.stringify({darkstore:{id:1},category:[{},[{products:sosediRaw}]]})+'</script>';
globalThis.fetch=async url=>{
 const docs={"https://green-dostavka.by":greenHtml,"https://sosedi-dostavka.by":sosediHtml};
 return docs[url.origin] ? new Response(docs[url.origin],{headers:{"Content-Type":"text/html"}})
 : new Response("down",{status:503});
};
const live=await lookup("творог 2%");
for(const vendor of ["green","sosedi"]){
 const offer=live.products.find(p=>p.source===vendor && !p.snapshot);
 assert.ok(offer,vendor);
 assert.equal(offer.fat,2);
 assert.match(offer.url,/\/products?\//);
}
const real = JSON.parse(await readFile(new URL("./real-search-catalog.json",import.meta.url),"utf8"));
const wrap = obj => ({__iterable:"Map",data:Object.entries(obj)});
const shopSearchHtml = (searchValue,products) => {
 const raw = products.map(p=>wrap({...p,storeProduct:wrap(p.storeProduct)}));
 const state = {search:wrap({searchValue,productsCount:raw.length,products:{__iterable:"List",data:raw}})};
 return '<script id="__NEXT_DATA__">' + JSON.stringify({props:{initialState:JSON.stringify(state)}}) + "</script>";
};
const targets = [];
globalThis.fetch = async (url, options) => {
 targets.push(url);
 assert.equal(options.redirect,"manual");
 if (url.origin!=="https://green-dostavka.by" || url.pathname!=="/search/") return new Response("down",{status:503});
 const term = url.searchParams.get("search");
 return new Response(shopSearchHtml(term,real.green),{headers:{"Content-Type":"text/html"}});
};
for (const [query,expected,label] of [
 ["Чипсы","чипсы",/чипсы/i],["Пельмени","пельмени",/пельмени/i],["Пингви","kinder pingui",/kinder пингвин/i],
]) {
 const found = await lookup(query);
 assert.equal(found.query,expected);
 assert.equal(found.unavailable,false);
 assert.equal(found.products[0].source,"green");
 assert.equal(found.products[0].snapshot,undefined);
 assert.match(found.products[0].label,label);
 assert.match(found.products[0].url,/^https:\/\/green-dostavka\.by\/product\//);
}
assert.ok(targets.some(url=>url.pathname==="/categories/sneki-i-zakuski"));
assert.ok(targets.some(url=>url.pathname==="/categories/polufabrikati"));
const bueno = await lookup("Буено");
assert.equal(bueno.query,"kinder bueno");
assert.equal(bueno.unavailable,false);
assert.deepEqual(bueno.products,[]);

const miniflare = new Miniflare(convertV4MiniflareOptions({
  modules: true,
  script: "export default { fetch() { return new Response(); } };",
  d1Databases: ["DB"],
}));
try {
  const db = await miniflare.getD1Database("DB");
  const requests = [];
  globalThis.fetch = async url => {
    const term = url.searchParams.get("query") ?? url.searchParams.get("search") ?? "";
    requests.push({host:url.hostname,term});
    const tubes = {productId:912, productName:"Трубочки вафельные с варёной сгущёнкой, 350 г",
      quantityInfo:{measure:"шт"}, price:{basePrice:4.11}};
    return new Response(html(url.origin === "https://edostavka.by" && term.includes("вафельные трубочки") ? [tubes] : []),
      {headers:{"Content-Type":"text/html"}});
  };
  let calls = 0;
  const ai = {async run(model, options) {
    calls++;
    assert.equal(model, "@cf/qwen/qwen3.8-27b");
    assert.equal(options.response_format.type, "json_schema");
    assert.match(options.messages[1].content, /хрустяшки/);
    return {choices:[{message:{content:JSON.stringify({
      names:["Вафельные трубочки с варёной сгущёнкой","http://fake.invalid/мышеловка"],
      category:"печенье", priceCents:1,
    })}}]};
  }};
  const rewritten = async () => (await searchCatalogs(new URL(
    "/api/shopping/price?q="+encodeURIComponent("хрустяшки из вафель с варёнкой 350 г"), origin),
  ai,db)).json();
  const result = await rewritten();
  const offer = result.products.find(product=>product.id===912);
  assert.equal(offer.priceCents,411);
  assert.equal(offer.eligible,false);
  assert.match(offer.difference,/Похожий товар/);
  assert.deepEqual(offer.pack,{unit:"kg",milli:350});
  assert.equal(offer.snapshot,undefined);
  assert.ok(requests.every(request=>!request.term.includes("fake")));
  assert.equal(calls,1);
  assert.deepEqual((await rewritten()).products.map(p=>p.id),result.products.map(p=>p.id));
  assert.equal(calls,1);
  await db.prepare("UPDATE shopping_ai_quota SET used = 40").run();
  await (await searchCatalogs(new URL("/api/shopping/price?q=смесь+для+блинов",origin),ai,db)).json();
  assert.equal(calls,1);
} finally {
  await miniflare.dispose();
}
assert.equal(chooseOffers(parseProductRequest("помидоры черри"),[{label:"Томаты черри"}]).length,1);
assert.equal(chooseOffers(parseProductRequest("моолоко"),[{label:"Молоко 1М"}],1,true).length,1);
assert.equal(chooseOffers(parseProductRequest("вввв"),[{label:"Молоко 1М"}],1,true).length,0);
console.log("PASS: real product-card data, pack size, price per kilogram, and unavailable-source fallback.");
