import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium,webkit} from 'playwright';

const root=resolve('cloudflare-worker-ready/.cloudflare/output/v1/workers/default/assets');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.ttf':'font/ttf'};
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 const target=['/','/shopping','/shopping/','/index.html'].includes(path)?'/index.html':path;
 const file=resolve(root,'.'+target);
 if(!file.startsWith(root+sep)){res.writeHead(403);res.end();return}
 try{const body=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(body)}
 catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Minsk'}).format(new Date()),month=date.slice(0,7);
let budgetRevision=1,budgetSalary=1000,budgetCash=null,budgetCategories=[{name:'Продукты',limit:200}],periodLimit=null;
let lifeRevision=0;
const makeLifeData=()=>({schemaVersion:1,areas:[
 {id:'time',name:'Свобода времени',score:null,baseline:7,baselineDate:'2026-11-29',note:'',updatedAt:null},
 {id:'physical',name:'Физическое состояние',score:null,baseline:8,baselineDate:'2026-11-29',note:'',updatedAt:null},
 {id:'psychological',name:'Психологическое состояние',score:null,baseline:3,baselineDate:'2026-11-29',note:'',updatedAt:null},
 {id:'finances',name:'Финансы',score:null,baseline:3,baselineDate:'2026-11-29',note:'',updatedAt:null},
 {id:'career',name:'Карьера',score:null,baseline:4,baselineDate:'2026-11-29',note:'',updatedAt:null},
 {id:'relationships',name:'Отношения',score:null,baseline:6,baselineDate:'2026-11-29',note:'',updatedAt:null},
 {id:'discipline',name:'Дисциплина',score:null,baseline:4,baselineDate:'2026-11-29',note:'',updatedAt:null},
 {id:'satisfaction',name:'Удовлетворённость жизнью',score:null,baseline:3,baselineDate:'2026-11-29',note:'',updatedAt:null}
],direction:{antiVision:'',vision:'',identity:'',yearGoal:'',constraints:[]},campaign:{title:'AI-агент поддержки Playfood',outcome:'Рабочая демоверсия агента.',startDate:date,endDate:date,nextStep:'Выбрать сценарий',progress:0},daily:{[date]:{quests:[{id:'main',kind:'main',title:'Выбрать один сценарий для демо агента',done:false},{id:'operations',kind:'operations',title:'Закрыть одну давно висящую задачу',done:false},{id:'personal',kind:'personal',title:'Выделить 20 минут на личный план',done:false}],checkins:{avoidance:'',result:'',waste:''},review:''}}});
let lifeData=makeLifeData();
const budgetResponse=()=>({revision:budgetRevision,data:{months:{[month]:{salary:budgetSalary,categories:budgetCategories}},transactions:[],periodLimit,...(budgetCash?{cash:budgetCash}:{})}});
const hours={connected:true,data:{schemaVersion:1,months:[{key:month,minutes:0,activeDays:0,sessions:0,categories:[],days:[]}],entries:[],taskTypes:[],writeEnabled:true,startEntryEnabled:true},recent:[]};
const initialItems=Array.from({length:24},(_,i)=>({id:'test-'+i,name:'Продукт '+i,qty:1000,unit:'pack',checked:false,quote:{source:'manual',basis:'pack',priceCents:100}}));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 for(const [name,engine,viewport,reducedMotion=false] of [['desktop Chromium',chromium,{width:1440,height:900}],['mobile WebKit',webkit,{width:390,height:844}],['narrow Chromium',chromium,{width:320,height:740}],['tablet Chromium',chromium,{width:768,height:900}],['reduced-motion Chromium',chromium,{width:390,height:844},true]]){
  const browser=await engine.launch({headless:true});
  try{
   budgetRevision=1;budgetSalary=1000;budgetCash=null;periodLimit=null;budgetCategories=[{name:'Продукты',limit:200}];
   lifeRevision=0;lifeData=makeLifeData();
   const mobile=viewport.width<=650;
   const context=await browser.newContext({viewport,serviceWorkers:'block',isMobile:mobile,hasTouch:mobile,reducedMotion:reducedMotion?'reduce':'no-preference'});
   const page=await context.newPage(),errors=[];
   let hourRow={date,start:'09:00',end:'10:00',category:'Документы',sourceRow:12},hourPosts=0,hourConflict=false,offlineHoursRead=false;
   let shoppingItems=[...initialItems],shoppingReadFailures=0;
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(()=>{
    window.addEventListener('platon:startup-ready',()=>{
     window.__budgetPendingAtStartup=!window.__budgetResolved;
    },{once:true});
   });
   await page.route('**/budget.ashx',async route=>{
    if(route.request().method()==='POST'){
     periodLimit=route.request().postDataJSON().data.periodLimit;
     budgetRevision++;
     await route.fulfill({json:budgetResponse()});return;
    }
    await delay(900);
    await page.evaluate(()=>{window.__budgetResolved=true}).catch(()=>{});
    await route.fulfill({json:budgetResponse()});
   });
   await page.route('**/hours.ashx*',async route=>{
    const editing=route.request().method()==='POST';
    if(editing){
     const payload=route.request().postDataJSON();
     assert.equal(payload.action,'edit');
     assert.equal(payload.originalRow,'12');
     assert.equal(payload.originalEnd,hourRow.end);
     assert.match(payload.operationId,/^[A-Za-z0-9_-]{10,100}$/);
     hourPosts++;
     if(hourConflict){hourConflict=false;await route.fulfill({status:409,json:{error:'Исходная строка уже изменена. Загрузи актуальные данные.'}});return}
     hourRow={...hourRow,end:payload.end};
    }else if(offlineHoursRead){
     await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Свежие данные недоступны.'})});return;
    }else await delay(1100);
    await route.fulfill({json:{...hours,saved:editing,data:{...hours.data,editAllEnabled:true,editReceiptsEnabled:true,allowedTypes:['Документы'],entries:[hourRow]}}});
   });
   await page.route('**/api/shopping',async route=>{
    if(route.request().method()==='POST'){
     const body=JSON.parse(route.request().postData()||'{}');
     if(body.action==='add'&&!shoppingItems.some(item=>item.id===body.id)){
      shoppingItems.unshift({id:body.id,name:body.name,qty:body.qty,unit:body.unit==='kg'||body.unit==='l'?body.unit:'pack',checked:false,quote:null,autoUnit:body.unit==='auto'});
     }
     await route.fulfill({json:{saved:true}});return;
    }
    if(shoppingReadFailures>0){shoppingReadFailures--;await route.fulfill({status:503,json:{error:'Временная ошибка чтения'}});return}
    await delay(1200);await route.fulfill({json:{items:shoppingItems}});
   });
   await page.route('**/api/shopping/price',route=>route.fulfill({json:{products:[],unavailable:true}}));
   await page.route('**/api/appearance',async route=>{
    if(route.request().method()==='POST'){await route.fulfill({json:{saved:true,revision:2}});return}
    await route.fulfill({json:{revision:1,appearance:{}}});
   });
   await page.route('**/life.ashx',async route=>{
    if(route.request().method()==='POST'){
     const update=route.request().postDataJSON();
     assert.equal(update.revision,lifeRevision);
     lifeData=update.data;lifeRevision++;
     await route.fulfill({json:{revision:lifeRevision}});return;
    }
    await route.fulfill({json:{revision:lifeRevision,data:lifeData}});
   });
   await page.goto(url+'/#money',{waitUntil:'domcontentloaded'});
   await page.locator('.route-view:not([hidden]) h1').waitFor();
   await page.waitForFunction(()=>document.documentElement.dataset.startupReady==='true');
   assert.equal(await page.evaluate(()=>window.__budgetPendingAtStartup),true,'Splash must hand off after the initial route shell commits, without waiting for remote budget data');
   await page.locator('#boot-splash').waitFor({state:'detached'});
   assert.equal(await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),reducedMotion,'Operating-system reduced-motion preference must be respected');
   const loadedFonts=await page.evaluate(async()=>{
    await Promise.all([document.fonts.load('400 16px "Inter"'),document.fonts.load('700 16px "Manrope"')]);
    return [...document.fonts].map(face=>({family:face.family.replace(/["']/g,''),status:face.status}));
   });
   assert.ok(loadedFonts.some(face=>face.family==='Inter'&&face.status==='loaded'),'Inter variable font must load');
   assert.ok(loadedFonts.some(face=>face.family==='Manrope'&&face.status==='loaded'),'Manrope variable font must load');
   await page.evaluate(()=>{window.__navigationSentinel='same-document'});
   const jsRequests=new Set();page.on('request',request=>{if(/\/assets\/.*\.js$/.test(new URL(request.url()).pathname))jsRequests.add(request.url())});
   const nav=page.locator('.app-rail nav'),visible=page.locator('.route-view:not([hidden])');
   assert.equal(await visible.count(),1);
   await visible.getByRole('link',{name:'Задать общий лимит'}).waitFor();
   if(mobile){
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
    const form=await visible.locator('#expense-form').boundingBox();
    const summary=await visible.locator('.quick-metrics').boundingBox();
    assert.ok(form.y+form.height<=summary.y+1 && await fits());
    for(const name of ['Все расходы','Статистика']){
     await visible.locator('h1').evaluate(el=>{
      for(const [type,x] of [['touchstart',240],['touchend',85]]){
       const event=new Event(type,{bubbles:true});
       Object.assign(event,{touches:type==='touchstart'?[{clientX:x,clientY:100}]:[],changedTouches:[{clientX:x,clientY:100}]});
       el.dispatchEvent(event);
      }
     });
     await page.waitForFunction(label=>document.querySelector('.route-view:not([hidden]) .local-nav .selected')?.textContent===label,name);
     assert.ok(await fits());
    }
    await visible.locator('.calendar-day:enabled').first().click();
    await visible.locator('#money-day-detail').waitFor();
    assert.ok(await fits());
    await visible.getByRole('button',{name:'Сегодня',exact:true}).first().click();
   }
   await nav.getByRole('link',{name:'Покупки',exact:true}).click();
   await visible.getByRole('heading',{name:'Покупки',exact:true}).waitFor();
   await visible.getByText('Продукт 23',{exact:true}).waitFor();
   assert.ok(jsRequests.size>0,'Shopping route should load a separate JavaScript chunk after the initial page');
   const input=visible.getByRole('textbox',{name:'Что купить?'});
   await input.fill('Черновик покупки');
   await page.evaluate(()=>window.scrollTo(0,450));
   const scroll=await page.evaluate(()=>window.scrollY);
   assert.ok(scroll>200,'Shopping list should be scrollable');
   await nav.getByRole('link',{name:'Время',exact:true}).click();
   await visible.getByRole('heading',{name:'Рабочее время',exact:true}).waitFor();
   await visible.getByRole('button',{name:'Все записи',exact:true}).click();
   const editButton=visible.getByRole('button',{name:'Изменить запись 09:00–10:00, Документы',exact:true});
   await editButton.press('Enter');
   const startField=visible.getByRole('textbox',{name:'Начало работы'});
   assert.equal(await startField.evaluate(field=>field===document.activeElement),true);
   await startField.press('Tab');
   const endField=visible.getByRole('textbox',{name:'Конец работы'});
   assert.equal(await endField.evaluate(field=>field===document.activeElement),true);
   await endField.press('Escape');
   await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Изменить запись 09:00–10:00, Документы');
   assert.equal(await editButton.getAttribute('aria-expanded'),'false');
   await editButton.click();
   await visible.getByRole('textbox',{name:'Конец работы'}).fill('10:45');
   await visible.getByRole('button',{name:'Сохранить изменения'}).click();
   await visible.getByText('09:00–10:45',{exact:true}).waitFor();
   assert.equal(hourPosts,1);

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

   await nav.getByRole('link',{name:'Покупки',exact:true}).click();
   await visible.getByRole('heading',{name:'Покупки',exact:true}).waitFor();
   await visible.getByText('Продукт 23',{exact:true}).waitFor();
   shoppingReadFailures=3;
   await input.fill('Сохранённая позиция');
   await visible.getByRole('button',{name:'Добавить',exact:true}).click();
   await visible.getByText('Сохранённая позиция',{exact:true}).waitFor();
   await visible.getByText(/Изменение сохранено\. Не удалось обновить список/).waitFor();
   assert.equal(await visible.getByRole('button',{name:'Добавить',exact:true}).isDisabled(),true,'Offline shopping must be read-only');
   assert.equal(await page.locator('.global-notice.error').count(),0,'A confirmed write must not become a failed-write notification');

   await nav.getByRole('link',{name:'Настройки',exact:true}).click();
   await visible.getByRole('heading',{name:'Настройки',exact:true}).waitFor();
   assert.equal(await visible.getByRole('heading',{name:'Apple Pay'}).count(),0);
   const periodLimitInput=visible.getByRole('textbox',{name:'Лимит от зарплаты до зарплаты, BYN'});
   assert.equal(await periodLimitInput.inputValue(),'');
   await periodLimitInput.fill('500,50');
   const limitWrite=page.waitForResponse(response=>response.url().endsWith('/budget.ashx')&&response.request().method()==='POST');
   await visible.getByRole('button',{name:'Сохранить лимит',exact:true}).click();
   await limitWrite;
   assert.equal(periodLimit,500.5);
   await nav.getByRole('link',{name:'Деньги',exact:true}).click();
   await visible.getByRole('region',{name:'Лимит зарплатного периода'}).getByText(/500,50/).waitFor();
   await nav.getByRole('link',{name:'Настройки',exact:true}).click();
   const settingsNav=visible.getByRole('group',{name:'Разделы настроек'});
   await settingsNav.getByRole('button',{name:'Оформление',exact:true}).click();
   await visible.locator('.appearance-theme').first().waitFor();
   assert.equal(await visible.locator('.appearance-theme').count(),10,'All ten theme presets must render');
   await visible.getByRole('button',{name:/Бумага/}).click();
   await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()==='#e7d8bd');
   assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'light');
   assert.equal(await visible.locator('.appearance-background').count(),7);
   const backdrop=visible.getByRole('button',{name:'Пергамент',exact:true});
   await backdrop.click();
   assert.equal(await backdrop.getAttribute('aria-pressed'),'true');
   await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--appearance-background-image').includes('#eadcc2'));
   const customBackground=visible.getByRole('textbox',{name:'Ссылка на изображение'});
   await customBackground.fill('https://example.com/background.jpg');
   await visible.getByRole('button',{name:/Лагуна/}).click();
   assert.equal(await customBackground.inputValue(),'https://example.com/background.jpg','Choosing a theme must preserve the custom background');
   assert.equal(await visible.getByRole('button',{name:/Лагуна/}).getAttribute('aria-pressed'),'true');
   assert.equal(await visible.getByRole('button',{name:/Бумага/}).evaluate(button=>getComputedStyle(button).backgroundColor),'rgb(241, 229, 206)','Theme cards must preview their own palette');
   await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()==='#11231f');
   assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark');

   await settingsNav.getByRole('button',{name:'Бюджет',exact:true}).click();
   await visible.locator('summary').filter({hasText:'План и ожидаемое окно'}).click();
   const salaryInput=visible.getByRole('spinbutton',{name:'Плановая зарплата, BYN'});
   await salaryInput.fill('1100');
   budgetRevision++;budgetSalary=1200;
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await visible.getByText(/План изменился на другом устройстве/).waitFor();
   assert.equal(await visible.getByRole('button',{name:'Сохранить план'}).isDisabled(),true,'Stale salary plan must not overwrite remote changes');
   await visible.getByRole('button',{name:'Загрузить актуальные значения'}).click();
   assert.equal(await salaryInput.inputValue(),'1200','Salary plan must reload the latest remote value');

   await settingsNav.getByRole('button',{name:'Данные',exact:true}).click();
   await visible.locator('summary').filter({hasText:'Деньги до первой зарплаты'}).click();
   const openingInput=visible.getByRole('spinbutton',{name:'Сумма, BYN'});
   await openingInput.fill('50');
   budgetRevision++;budgetCash={openingDate:date,openingBalance:80,incomes:[]};
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await visible.getByText(/Начальный баланс изменился на другом устройстве/).waitFor();
   assert.equal(await visible.getByRole('button',{name:'Сохранить сумму'}).isDisabled(),true,'Stale opening balance must not overwrite remote changes');
   await visible.getByRole('button',{name:'Загрузить актуальные значения'}).click();
   assert.equal(await openingInput.inputValue(),'80','Opening balance must reload the latest remote value');

   await settingsNav.getByRole('button',{name:'Бюджет',exact:true}).click();
   const categoryPanel=visible.locator('.settings-budget');
   await categoryPanel.getByRole('button',{name:/Добавить категорию/}).click();
   await categoryPanel.getByRole('textbox',{name:'Название категории новой'}).fill('Транспорт');
   budgetRevision++;budgetCategories=[{name:'Продукты',limit:200},{name:'Транспорт',limit:100}];
   await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
   await categoryPanel.getByText(/Категории изменились на другом устройстве/).waitFor();
   assert.equal(await categoryPanel.getByRole('button',{name:'Сохранить категории'}).isDisabled(),true,'Stale categories must not overwrite remote changes');
   await categoryPanel.getByRole('button',{name:'Загрузить актуальные категории'}).click();
   await categoryPanel.getByRole('textbox',{name:'Название категории Транспорт'}).waitFor();

   await nav.getByRole('link',{name:'Прогресс',exact:true}).click();
   await visible.getByRole('heading',{name:'Мой прогресс',exact:true}).waitFor();
   assert.equal(await nav.locator('a').count(),5,'The mobile and desktop rail should expose five destinations');
   await visible.getByText('AI-агент поддержки Playfood',{exact:true}).waitFor();
   const firstQuest=visible.getByRole('checkbox',{name:'Выполнено: Выбрать один сценарий для демо агента'});
   const lifeWrite=page.waitForResponse(response=>response.url().endsWith('/life.ashx')&&response.request().method()==='POST');
   await firstQuest.check();
   await lifeWrite;
   assert.equal(lifeData.daily[date].quests[0].done,true,'Daily quest completion must persist to the life dashboard API');
   await visible.getByRole('button',{name:'Оценить'}).first().click();
   await visible.getByRole('heading',{name:'Свобода времени',exact:true}).waitFor();
   await visible.getByLabel('Текущая оценка').selectOption('8');
   const areaWrite=page.waitForResponse(response=>response.url().endsWith('/life.ashx')&&response.request().method()==='POST');
   await visible.getByRole('button',{name:'Сохранить',exact:true}).click();
   await areaWrite;
   assert.equal(lifeData.areas[0].score,8,'Life audit scores must persist independently from the budget');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow at any tested width');
   if(name==='mobile WebKit'){
    await nav.getByRole('link',{name:'Время',exact:true}).click();
    await visible.getByRole('heading',{name:'Рабочее время',exact:true}).waitFor();
    await visible.getByRole('button',{name:'Все записи',exact:true}).click();
    await visible.getByRole('button',{name:'Изменить запись 09:00–10:45, Документы',exact:true}).click();
    await visible.getByRole('textbox',{name:'Конец работы'}).fill('11:00');
    hourConflict=true;
    await visible.getByRole('button',{name:'Сохранить изменения'}).click();
    await visible.getByRole('button',{name:'Загрузить актуальные данные'}).waitFor();
    offlineHoursRead=true;
    await visible.getByRole('button',{name:'Загрузить актуальные данные'}).click();
    await visible.getByText(/Свежие данные недоступны/).waitFor();
    assert.equal(await visible.locator('.outbox-row.failed').count(),1);
    offlineHoursRead=false;
    await visible.getByRole('button',{name:'Загрузить актуальные данные'}).click();
    await page.getByText('Данные обновлены. Открой запись и внеси изменения заново.',{exact:true}).first().waitFor();
    assert.equal(await visible.getByRole('button',{name:'Изменить запись 09:00–10:45, Документы',exact:true}).count(),1);
    assert.equal(await visible.locator('.outbox-row.failed').count(),0);
   }
   if(mobile){
    const box=await page.locator('.app-rail').boundingBox();
    assert.ok(box.height<=80&&box.y>viewport.height-120,'Mobile rail must stay at the bottom');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS:',name,'fonts, ten themes, SPA history, scroll restoration, confirmed-write recovery and responsive geometry');
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
