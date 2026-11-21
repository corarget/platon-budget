import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Window } from "happy-dom";
import { productDisplayName } from "../../cloudflare-pages-budget/src/catalog-match.mjs";
const browser = new Window({ url:"https://tracker.test/shopping",settings:{enableJavaScriptEvaluation:true,suppressInsecureJavaScriptEnvironmentWarning:true} });
const doc = browser.document;
const wait = () => new Promise(resolve => setTimeout(resolve, 30));
const actions = [];
const queries = [];
const searchModes = [];
let items = [{id:crypto.randomUUID(),name:"молок литр 2пр",qty:2000,unit:"l",quote:null,checked:false}];
let retryAvailable = false;
const offer = {source:"edostavka",id:1328028,label:"Молоко, 0.9 л",priceCents:242,basis:"pack",pack:{unit:"l",milli:900},brand:"Рогачевъ",manufacturer:"Тестовый производитель",checkedAt:"2026-11-19T10:00:00Z",snapshot:true,difference:"0,9 л вместо 1 л"};
const greenOffer={...offer,source:"green",id:3,priceCents:220,path:"/product/moloko-3/",url:"https://green-dostavka.by/product/moloko-3/"};
const sosediOffer={...offer,source:"sosedi",id:4,priceCents:225,path:"/products/moloko-4",url:"https://sosedi-dostavka.by/products/moloko-4"};
const banana = {source:"edostavka",id:2,label:"Банан",priceCents:529,basis:"kg",pack:null,snapshot:true};
browser.fetch = async (path, init) => {
  if (path.startsWith("/api/shopping/price")) {
    const params = new URL(path,browser.location.origin).searchParams;
    queries.push(params.get("q"));
    searchModes.push(params.has("quick") ? "quick" : "live");
    const query = queries.at(-1);
    return Response.json({unavailable:!retryAvailable,products:query==="без цены" ? (retryAvailable ? [greenOffer] : [])
      : query==="хрустяшки" ? [{...banana,eligible:false,difference:"Похожий товар"}]
      : query.includes("банан") ? [banana] : [offer,greenOffer,sosediOffer]});
  }
  if (!init?.body) return Response.json({items:items.map(item=>({...item,displayName:productDisplayName(item.name)}))});
  const command = JSON.parse(init.body);
  actions.push(command.action);
  const item = items.find(x=>x.id===command.id);
  if (command.action==="add") items.unshift({...command,unit:command.unit==="auto"?"pack":command.unit,autoUnit:command.unit==="auto",checked:false,quote:null});
  if (command.action==="estimate" && !item.quote) {
    if (command.inferUnit) item.unit=command.quote.basis;
    Object.assign(item,{quote:command.quote,autoUnit:false,legacyDefault:false});
  }
  if (command.action==="edit") Object.assign(item,{name:command.name,qty:command.qty,unit:command.unit,quote:command.quote});
  if (command.action==="toggle") item.checked=command.checked;
  if (command.action==="delete") items = items.filter(x=>x.id!==command.id);
  if (command.action==="clear") items = items.filter(x=>!command.ids.includes(x.id));
  return Response.json({saved:true});
};
const source = new URL("../shopping/",import.meta.url);
const markup = await readFile(new URL("shopping.html",source),"utf8");
doc.body.innerHTML=markup.split("<body>")[1].split("</body>")[0];
browser.eval(await readFile(new URL("shopping.js",source),"utf8"));
await wait();
assert.deepEqual(actions,["estimate"]);
assert.deepEqual(searchModes,["quick"]);
const row=doc.querySelector(".shopping-row");
assert.deepEqual([...row.querySelectorAll("button")].map(button=>button.textContent),["Купил","Редактировать","Удалить"]);
const actionMenu=row.querySelector(".shopping-row-menu");
actionMenu.open=true;
actionMenu.dispatchEvent(new browser.Event("toggle",{bubbles:true}));
browser.dispatchEvent(new browser.Event("focus"));
await wait();
assert.equal(row.querySelector(".shopping-row-menu").open,true);
row.querySelector(".shopping-row-menu").open=false;
row.querySelector(".shopping-row-menu").dispatchEvent(new browser.Event("toggle",{bubbles:true}));
assert.match(row.textContent,/3 уп\./);
assert.equal(row.querySelector("strong").textContent,"Молоко 2%, 1 л");
assert.equal(row.querySelector(".shopping-product-specs").textContent,"Рогачевъ · 900 мл");
assert.doesNotMatch(row.querySelector(".shopping-detail").textContent,/Молоко, 0.9 л/);
assert.match(row.textContent,/Е-доставка · сохранённая цена/);
assert.match(row.textContent,/Близкий вариант:/);
assert.match(doc.querySelector("#shopping-total").textContent,/7,26\s+BYN/);

const dialog=doc.getElementById("shopping-editor-dialog");
row.querySelector(".shopping-row-menu").open=true;
row.querySelector('[data-action="edit"]').click();
const editor = dialog.querySelector("form");
assert.equal(dialog.open,true);
browser.dispatchEvent(new browser.Event("focus"));
await wait();
assert.equal(dialog.querySelector("form"),editor);
assert.equal(editor.elements.name.value, "молок литр 2пр");
assert.equal(editor.elements.amount.value, "2");
assert.equal(editor.elements.unit.value, "l");
assert.equal(editor.elements.price.value, "");
assert.match(editor.querySelector(".shopping-edit-quote").textContent,/Молоко, 0.9 л/);
editor.querySelector('[data-action="find"]').click();
await wait();
assert.match(editor.querySelector('[data-action="select"]').textContent, /2,42/);
assert.match(editor.querySelector(".shopping-options").textContent,/Green/);
assert.match(editor.querySelector(".shopping-options").textContent,/Соседи/);
editor.querySelector('[data-action="select"]').click();
assert.match(editor.querySelector(".shopping-edit-quote").textContent, /2,42/);
editor.elements.name.value = "Кефир <тест>";
editor.elements.amount.value = "3";
editor.elements.unit.value = "pack";
editor.elements.price.value = "3,50";
editor.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
await wait();
assert.deepEqual(actions,["estimate","edit"]);
assert.equal(dialog.open,false);
assert.equal(dialog.querySelector("form"),null);
assert.equal(row.querySelector("strong").textContent,"Кефир <тест>");
assert.match(doc.querySelector("#shopping-total").textContent,/10,50\s+BYN/);
row.querySelector('[data-action="toggle"]').click();
await wait();
assert.equal(row.querySelector('[data-action="toggle"]').getAttribute("aria-pressed"),"true");
assert.match(doc.querySelector("#shopping-left").textContent,/0,00 BYN/);
row.querySelector(".shopping-row-menu").open=true;
row.querySelector('[data-action="delete"]').click();
await wait();
assert.equal(doc.querySelector(".shopping-row"),null);
const add = doc.getElementById("shopping-add");
assert.equal(add.querySelector("select"),null);
assert.deepEqual([...add.querySelectorAll("input")].map(input=>input.name),["name"]);
assert.equal(add.elements.name.getAttribute("placeholder"),null);
add.elements.name.value="Молоко 2 л";
add.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
await wait();
assert.deepEqual(actions,["estimate","edit","toggle","delete","add","estimate"]);
assert.match(doc.querySelector("#shopping-total").textContent,/7,26\s+BYN/);
for (const [line,name,value,unit] of [
  ["творог 2пр 4", "творог 2пр", 4, null],
  ["творог 2 процента 4", "творог 2 процента", 4, null],
  ["творог 2% 180 г × 3", "творог 2% 180 г", 3, "pack"],
  ["творог 2% 3х180 г", "творог 2% 180 г", 3, "pack"],
  ["греч йогурт 2 уп.", "греч йогурт", 2, "pack"],
  ["молок литр 2пр 3", "молок литр 2пр", 3, null],
  ["бананы 500гр.", "бананы", 0.5, "kg"],
  ["0,75 кг яблок", "яблок", 0.75, "kg"],
  ["молоко 1,5 л", "молоко", 1.5, "l"],
  ["молоко 2,5%", "молоко 2,5%", null, null],
  ["творог 2,5", "творог 2,5", null, null],
  ["айран № 2", "айран № 2", null, null],
]) {
  const result = browser.eval("parseProductLine(" + JSON.stringify(line) + ")");
  assert.deepEqual([result.name,result.value ?? null,result.unit ?? null],[name,value,unit],line);
}
function input(field, value) {
  field.value = value;
  field.dispatchEvent(new browser.Event("input",{bubbles:true}));
}
input(add.elements.name,"творог 2пр 4");
add.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
await wait();
assert.equal(items[0].name,"творог 2пр");
assert.equal(items[0].qty,4000);
assert.equal(queries.at(-1),"творог 2пр");
assert.equal(add.elements.name.value,"");
const curdRow=doc.querySelector(".shopping-row");
curdRow.querySelector(".shopping-row-menu").open=true;
curdRow.querySelector('[data-action="edit"]').click();
const curdEditor=dialog.querySelector("form");
input(curdEditor.elements.name,"творог 2пр 5");
assert.equal(curdEditor.elements.amount.value,"5");
input(curdEditor.elements.amount,"6");
curdEditor.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
await wait();
assert.equal(items[0].qty,6000);
assert.equal(items[0].name,"творог 2пр");

for (const [line,expectedQty,expectedUnit,expectedSubtotal] of [
  ["бананы",1000,"kg",/5,29/],
  ["бананы 2",2000,"kg",/10,58/],
  ["бананы 500 г",500,"kg",/2,65/],
  ["бананы 1 штука",1000,"pack",/—/],
]) {
  input(add.elements.name,line);
  add.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
  await wait();
  assert.equal(items[0].qty,expectedQty,line);
  assert.equal(items[0].unit,expectedUnit,line);
  assert.match(doc.querySelector(".shopping-subtotal").textContent,expectedSubtotal,line);
}
const legacy={id:crypto.randomUUID(),name:"бананы",qty:1000,unit:"pack",quote:null,checked:false,legacyDefault:true};
items.unshift(legacy);
browser.dispatchEvent(new browser.Event("focus"));
await wait();
assert.equal(legacy.unit,"kg");
assert.equal(legacy.quote.priceCents,529);
assert.match(doc.querySelector(".shopping-row").textContent,/1 кг/);
assert.equal(doc.querySelector(".shopping-row .shopping-product-specs").textContent,"Весовой товар");
const namedProducts = [
  { name:"чипсы", label:"Чипсы Лэйс Сметана И Лук 70г", brand:undefined, manufacturer:"Фрито Лей Мануфактуринг ООО", pack:{unit:"kg",milli:70}, expected:"Лейс · 70 г" },
  { name:"молоко", label:"Молоко Савушкин Продукт 1л", brand:"Савушкин Продукт", manufacturer:"ОАО «Савушкин продукт»", pack:{unit:"l",milli:1000}, expected:"Савушкин · 1 л" },
  { name:"пельмени", label:"Пельмени Бабушка Аня", brand:"Бабушка Аня", manufacturer:"СП «Санта Бремор» ООО", pack:{unit:"kg",milli:430}, expected:"Бабушка Аня · 430 г" },
].map(({name,expected,...quote})=>({id:crypto.randomUUID(),name,qty:1000,unit:"pack",checked:false,quote:{...offer,...quote},expected}));
items.unshift(...namedProducts);
browser.dispatchEvent(new browser.Event("focus"));
await wait();
for (const {id,expected} of namedProducts) {
  assert.equal(doc.querySelector('[data-id="'+id+'"] .shopping-product-specs').textContent,expected);
}
input(add.elements.name,"без цены");
add.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
await wait();
assert.match(doc.querySelector(".shopping-row").textContent,/Магазины сейчас не отвечают/);
const retryId = items[0].id;
retryAvailable = true;
doc.querySelector('.shopping-row').querySelector(".shopping-row-menu").open=true;
doc.querySelector('.shopping-row').querySelector('[data-action="retry-price"]').click();
await wait();
assert.equal(items[0].id,retryId);
assert.equal(items[0].quote?.source,"green");
assert.match(doc.querySelector(".shopping-row .shopping-subtotal").textContent,/2,20 BYN/);
assert.equal(doc.querySelector('.shopping-row').querySelector('[data-action="retry-price"]') === null,true);
input(add.elements.name,"хрустяшки");
add.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
await wait();
assert.equal(items[0].quote,null);
const searches = queries.length;
const optionsRow = doc.querySelector(".shopping-row");
optionsRow.querySelector(".shopping-row-menu").open=true;
optionsRow.querySelector('[data-action="show-options"]').click();
const optionsEditor=dialog.querySelector("form");
assert.match(optionsEditor.querySelector(".shopping-options").textContent,/Похожий товар/);
assert.equal(queries.length,searches);
optionsEditor.querySelector('[data-action="select"]').click();
optionsEditor.dispatchEvent(new browser.Event("submit",{bubbles:true,cancelable:true}));
await wait();
assert.equal(items[0].quote.priceCents,529);
const clear = doc.getElementById("shopping-clear");
assert.ok(clear.matches(".shopping-cart > .shopping-summary + button"));
assert.equal(clear.disabled,false);
assert.equal(clear.hidden,false);
browser.confirm = () => false;
clear.click();
await wait();
assert.notEqual(actions.at(-1),"clear");
assert.ok(doc.querySelectorAll(".shopping-row").length>0);
browser.confirm = () => true;
clear.click();
await wait();
assert.equal(actions.at(-1),"clear");
assert.equal(items.length,0);
assert.equal(doc.querySelectorAll(".shopping-row").length,0);
assert.equal(clear.disabled,true);
assert.equal(clear.hidden,false);
assert.match(doc.querySelector("#shopping-total").textContent,/0,00 BYN/);
await browser.happyDOM.close();
console.log("PASS: existing and new item estimates, one inline editor, manual total, bought filter, and delete.");
