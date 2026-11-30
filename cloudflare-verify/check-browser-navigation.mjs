import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium,webkit} from 'playwright';

const root=resolve('cloudflare-worker-ready/.cloudflare/output/v1/workers/default/assets');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 const target=['/','/shopping','/shopping/','/index.html'].includes(path)?'/index.html':path;
 const file=resolve(root,'.'+target);
 if(!file.startsWith(root+'/')){res.writeHead(403);res.end();return}
 try{const body=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(body)}
 catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Minsk'}).format(new Date()),month=date.slice(0,7);
const budget={revision:1,data:{months:{[month]:{salary:1000,categories:[{name:'Продукты',limit:200}]}},transactions:[]}};
const hours={connected:true,data:{schemaVersion:1,months:[{key:month,minutes:0,activeDays:0,sessions:0,categories:[],days:[]}],entries:[],taskTypes:[],writeEnabled:true,startEntryEnabled:true},recent:[]};
const items=Array.from({length:24},(_,i)=>({id:'test-'+i,name:'Продукт '+i,qty:1000,unit:'pack',checked:false,quote:{source:'manual',basis:'pack',priceCents:100}}));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 for(const [name,engine,viewport] of [['desktop Chromium',chromium,{width:1440,height:900}],['mobile WebKit',webkit,{width:390,height:844}]]){
  const browser=await engine.launch({headless:true});
  try{
   const context=await browser.newContext({viewport,serviceWorkers:'block',isMobile:name.includes('mobile'),hasTouch:name.includes('mobile')});
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/budget.ashx',async route=>{await delay(900);await route.fulfill({json:budget})});
   await page.route('**/hours.ashx*',async route=>{await delay(1100);await route.fulfill({json:hours})});
   await page.route('**/api/shopping',async route=>{await delay(1200);await route.fulfill({json:{items}})});
   await page.route('**/api/appearance',route=>route.fulfill({json:{revision:1,appearance:{}}}));
   await page.goto(url+'/#money',{waitUntil:'domcontentloaded'});
   await page.locator('.route-view:not([hidden]) h1').waitFor();
   await page.locator('#boot-splash').waitFor({state:'detached'});
   await page.evaluate(()=>{window.__navigationSentinel='same-document'});
   const nav=page.locator('.app-rail nav');
   const visible=page.locator('.route-view:not([hidden])');
   assert.equal(await visible.count(),1);
   await nav.getByRole('link',{name:'Покупки',exact:true}).click();
   await visible.getByRole('heading',{name:'Покупки',exact:true}).waitFor();
   await visible.getByText('Продукт 23',{exact:true}).waitFor();
   const input=visible.getByRole('textbox',{name:'Что купить?'});
   await input.fill('Черновик покупки');
   await page.evaluate(()=>window.scrollTo(0,450));
   const scroll=await page.evaluate(()=>window.scrollY);
   assert.ok(scroll>200,'Shopping list should be scrollable');
   await nav.getByRole('link',{name:'Время',exact:true}).click();
   await visible.getByRole('heading',{name:'Рабочее время',exact:true}).waitFor();
   await visible.getByRole('button',{name:'Все записи',exact:true}).click();
   await nav.getByRole('link',{name:'Время',exact:true}).click();
   assert.equal(await visible.getByRole('button',{name:'Все записи',exact:true}).getAttribute('aria-pressed'),'true');
   await nav.getByRole('link',{name:'Покупки',exact:true}).click();
   await visible.getByRole('heading',{name:'Покупки',exact:true}).waitFor();
   assert.equal(await input.inputValue(),'Черновик покупки');
   assert.ok(Math.abs((await page.evaluate(()=>window.scrollY))-scroll)<8,'Scroll position must be restored');
   assert.equal(await page.evaluate(()=>window.__navigationSentinel),'same-document');
   assert.equal(await page.locator('#boot-splash').count(),0);
   await page.goBack();
   await visible.getByRole('heading',{name:'Рабочее время',exact:true}).waitFor();
   assert.equal(await visible.getByRole('button',{name:'Все записи',exact:true}).getAttribute('aria-pressed'),'true');
   if(name.includes('mobile')){
    const box=await page.locator('.app-rail').boundingBox();
    assert.ok(box.height<=80&&box.y>viewport.height-120,'Mobile rail must stay at the bottom');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS:',name,'startup, SPA history, persistent drafts, scroll restoration and mobile geometry');
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
