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
let budgetRevision=1,budgetSalary=1000,budgetCash=null,budgetCategories=[{name:'Продукты',limit:200}],periodLimit=null,budgetTransactions=[];
const yesterday=new Date(Date.parse(date+'T12:00Z')-86400000).toISOString().slice(0,10);
const budgetResponse=()=>({revision:budgetRevision,data:{months:{[month]:{salary:budgetSalary,categories:budgetCategories}},transactions:budgetTransactions,periodLimit,...(budgetCash?{cash:budgetCash}:{})}});
const hours={connected:true,data:{schemaVersion:1,months:[{key:month,minutes:0,activeDays:0,sessions:0,categories:[],days:[]}],entries:[],taskTypes:[],writeEnabled:true,startEntryEnabled:true},recent:[]};
const initialItems=Array.from({length:24},(_,i)=>({id:'test-'+i,name:'Продукт '+i,qty:1000,unit:'pack',checked:false,quote:{source:'manual',basis:'pack',priceCents:100}}));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 for(const [name,engine,viewport,reducedMotion=false] of [['desktop Chromium',chromium,{width:1440,height:900}],['mobile WebKit',webkit,{width:390,height:844}],['narrow Chromium',chromium,{width:320,height:740}],['tablet Chromium',chromium,{width:768,height:900}],['reduced-motion Chromium',chromium,{width:390,height:844},true]]){
  const browser=await engine.launch({headless:true});
  try{
   budgetRevision=1;budgetSalary=1000;budgetCash=null;periodLimit=null;budgetCategories=[{name:'Продукты',limit:200}];budgetTransactions=[];
   const mobile=viewport.width<=650;
   const context=await browser.newContext({viewport,serviceWorkers:'block',isMobile:mobile,hasTouch:mobile,reducedMotion:reducedMotion?'reduce':'no-preference'});
   const page=await context.newPage(),errors=[];
   let hourRow={date,start:'09:00',end:'10:00',category:'Документы',sourceRow:12},hourPosts=0,hourConflict=false,offlineHoursRead=false;
   let hourRows=[hourRow],expenseFailure=false;const hoursMinutes=(row)=>{if(!row.end)return 0;const m=t=>Number(t.slice(0,2))*60+Number(t.slice(-2));return (m(row.end)-m(row.start)+1440)%1440};
   page.on('pageerror',error=>errors.push(error.message));
   await page.addInitScript(()=>{
    window.addEventListener('platon:startup-ready',()=>{
     window.__budgetPendingAtStartup=!window.__budgetResolved;
    },{once:true});
   });
   await page.route('**/budget.ashx',async route=>{
    if(route.request().method()==='POST'){
     const payload=route.request().postDataJSON();if(payload.revision!==budgetRevision){await route.fulfill({status:409,json:{error:'Бюджет изменён'}});return}
     if(expenseFailure&&payload.data.transactions.length>budgetTransactions.length){expenseFailure=false;await route.fulfill({status:503,json:{error:'Тестовый сбой сохранения'}});return}
     periodLimit=payload.data.periodLimit;budgetTransactions=payload.data.transactions;
     if(payload.data.cash)budgetCash=payload.data.cash;
     budgetCategories=payload.data.months[month]?.categories||budgetCategories;budgetSalary=payload.data.months[month]?.salary??budgetSalary;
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
     if(payload.action==='entry'){
      if(!hourRows.some(row=>row.requestId===payload.requestId))hourRows.push({...payload,sourceRow:20+hourRows.length});
     }else{
      assert.equal(payload.action,'edit');
      const original=hourRows.find(row=>String(row.sourceRow)===payload.originalRow||row.requestId===payload.requestId);
      assert.ok(original,'Edit must target an existing row');
      assert.equal(payload.originalEnd,original.end);
      assert.match(payload.operationId,/^[A-Za-z0-9_-]{10,100}$/);
      if(original.sourceRow===12)hourPosts++;
      if(hourConflict){hourConflict=false;await route.fulfill({status:409,json:{error:'Исходная строка уже изменена. Загрузи актуальные данные.'}});return}
      Object.assign(original,{date:payload.date,start:payload.start,end:payload.end,category:payload.category});
     }
    }else if(offlineHoursRead){
     await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Свежие данные недоступны.'})});return;
    }else await delay(1100);
    const grouped=new Map();
    for(const row of hourRows){const key=row.date.slice(0,7),day=Number(row.date.slice(-2));if(!grouped.has(key))grouped.set(key,new Map());const group=grouped.get(key);group.set(day,(group.get(day)||0)+hoursMinutes(row))}
    const months=[...grouped].map(([key,group])=>{const days=[...group].map(([day,minutes])=>({day,minutes,categories:[{name:'Документы',minutes}],sessions:1}));return {key,days,minutes:days.reduce((n,d)=>n+d.minutes,0),activeDays:days.length,sessions:days.length,categories:[{name:'Документы',minutes:days.reduce((n,d)=>n+d.minutes,0)}]}});
    await route.fulfill({json:{...hours,saved:editing,recent:hourRows,data:{...hours.data,months,editAllEnabled:true,editReceiptsEnabled:true,allowedTypes:['Документы'],entries:hourRows}}});
   });
   await page.route('**/api/appearance',async route=>{
    if(route.request().method()==='POST'){await route.fulfill({json:{saved:true,revision:2}});return}
    await route.fulfill({json:{revision:1,appearance:{}}});
   });
   await page.route('**/api/work-reports*',route=>{
    const reportDate=new URL(route.request().url()).searchParams.get('date');
    return route.fulfill({json:{reports:reportDate&&reportDate!==date?[]:[
     {kind:'morning',date},{kind:'evening',date},{kind:'weekly',date}
    ]}});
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
    assert.ok(await visible.locator('.figma-hero').isVisible() && await fits());
    await visible.getByRole('button',{name:'+ Расход',exact:true}).click();
    const drawer=visible.getByRole('dialog',{name:'Новый расход'});
    const form=await drawer.boundingBox();
    assert.ok(form&&form.y+form.height<=viewport.height+1&&form.width<=viewport.width+1,'Mobile drawer fits the viewport');
    await drawer.getByRole('button',{name:'Закрыть форму'}).click();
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
   assert.equal(await nav.getByRole('link',{name:'Покупки',exact:true}).count(),0);
   await visible.getByRole('button',{name:'+ Расход',exact:true}).click();
   let expenseDrawer=visible.getByRole('dialog',{name:'Новый расход'});
   await expenseDrawer.getByRole('textbox',{name:'Сумма, BYN'}).fill('12,50');
   await expenseDrawer.getByRole('button',{name:'Продукты',exact:true}).click();
   await expenseDrawer.getByRole('button',{name:'Вчера',exact:true}).click();
   expenseFailure=true;
   await expenseDrawer.getByRole('button',{name:'Сохранить',exact:true}).click();
   await expenseDrawer.waitFor({state:'hidden'});
   await visible.locator('.outbox-row.failed').waitFor();
   await visible.locator('.outbox-row.failed').getByRole('button',{name:'Повторить'}).click();
   await visible.locator('.outbox-row').waitFor({state:'detached'});
   assert.equal(budgetTransactions.length,1);
   assert.equal(budgetTransactions[0].date,yesterday);
   assert.equal(budgetTransactions[0].amount,12.5);
   await visible.getByRole('button',{name:'+ Расход',exact:true}).click();
   await expenseDrawer.getByRole('textbox',{name:'Сумма, BYN'}).fill('9');
   await expenseDrawer.getByRole('button',{name:'Закрыть форму'}).click();
   await nav.getByRole('link',{name:'Часы',exact:true}).click();
   await visible.getByRole('heading',{name:'Часы',exact:true}).waitFor();
   assert.ok(jsRequests.size>0,'Hours load a separate JavaScript chunk');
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

   await nav.getByRole('link',{name:'Часы',exact:true}).click();
   assert.equal(await visible.getByRole('button',{name:'Все записи',exact:true}).getAttribute('aria-pressed'),'true');
   await nav.getByRole('link',{name:'Деньги',exact:true}).click();
   await visible.getByRole('button',{name:'+ Расход',exact:true}).click();
   expenseDrawer=visible.getByRole('dialog',{name:'Новый расход'});
   assert.equal(await expenseDrawer.getByRole('textbox',{name:'Сумма, BYN'}).inputValue(),'9,00');
   await expenseDrawer.getByRole('button',{name:'Закрыть форму'}).click();
   assert.equal(await page.evaluate(()=>window.__navigationSentinel),'same-document');
   assert.equal(await page.locator('#boot-splash').count(),0);
   await page.goBack();
   await visible.getByRole('heading',{name:'Часы',exact:true}).waitFor();
   assert.equal(await visible.getByRole('button',{name:'Все записи',exact:true}).getAttribute('aria-pressed'),'true');

   await visible.getByRole('button',{name:'Сегодня',exact:true}).click();
   await visible.getByRole('button',{name:'+ Часы',exact:true}).click();
   let hourDrawer=visible.getByRole('dialog',{name:'Внести часы'});
   await hourDrawer.getByRole('textbox',{name:'Часы и минуты'}).fill('6:30');
   await hourDrawer.getByRole('button',{name:'Вчера',exact:true}).click();
   await hourDrawer.getByRole('button',{name:'Сохранить',exact:true}).click();
   await hourDrawer.waitFor({state:'hidden'});
   await visible.locator('.outbox-row').waitFor({state:'detached'});
   assert.ok(hourRows.some(row=>row.date===yesterday&&row.start==='00:00'&&row.end==='06:30'));
   await visible.getByRole('button',{name:'Начать сессию',exact:true}).click();
   await hourDrawer.getByRole('button',{name:'Начать сессию',exact:true}).click();
   await hourDrawer.waitFor({state:'hidden'});
   await visible.getByRole('button',{name:/Завершить сессию/}).waitFor();
   const session=hourRows.find(row=>!row.end);
   assert.ok(session);
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('#boot-splash').waitFor({state:'detached'});
   await visible.getByRole('button',{name:/Завершить сессию/}).click();
   hourDrawer=visible.getByRole('dialog',{name:'Внести часы'});
   const endM=(Number(session.start.slice(0,2))*60+Number(session.start.slice(-2))+1)%1440;
   const endTime=String(Math.floor(endM/60)).padStart(2,'0')+':'+String(endM%60).padStart(2,'0');
   await hourDrawer.getByRole('textbox',{name:'Конец работы'}).fill(endTime);
   const sessionWrite=page.waitForResponse(response=>response.url().includes('/hours.ashx')&&response.request().method()==='POST'&&response.request().postDataJSON().action==='edit');
   await hourDrawer.getByRole('button',{name:'Завершить запись',exact:true}).click();
   const sessionResponse=await sessionWrite;
   assert.equal(sessionResponse.status(),200);
   const sessionPayload=sessionResponse.request().postDataJSON();
   assert.equal(sessionPayload.requestId,session.requestId,'Session completion must edit the same request ID');
   assert.equal(sessionPayload.end,endTime,'Session completion must send the chosen end time');
   assert.equal((await sessionResponse.json()).saved,true);
   await hourDrawer.waitFor({state:'hidden'});
   await visible.getByRole('button',{name:'Начать сессию',exact:true}).waitFor();
   assert.equal(hourRows.filter(row=>row.requestId===session.requestId).length,1);
   await visible.locator('.outbox-row').waitFor({state:'detached'});
   assert.equal(hourRows.find(row=>row.requestId===session.requestId)?.end,endTime);

   await nav.getByRole('link',{name:'Настройки',exact:true}).click();
   await visible.getByRole('heading',{name:'Настройки',exact:true}).waitFor();
   assert.equal(await visible.getByRole('heading',{name:'Apple Pay'}).count(),0);
   await visible.getByRole('button',{name:'Период зарплаты и лимит'}).click();
   const periodLimitInput=visible.getByRole('textbox',{name:'Лимит от зарплаты до зарплаты, BYN'});
   assert.equal(await periodLimitInput.inputValue(),'');
   await periodLimitInput.fill('500,50');
   const limitWrite=page.waitForResponse(response=>response.url().endsWith('/budget.ashx')&&response.request().method()==='POST');
   await visible.getByRole('button',{name:'Сохранить лимит',exact:true}).click();
   await limitWrite;
   assert.equal(periodLimit,500.5);
   await nav.getByRole('link',{name:'Деньги',exact:true}).click();
   await visible.getByRole('region',{name:'Лимит зарплатного периода'}).getByText(/488,00/).waitFor();
   await nav.getByRole('link',{name:'Настройки',exact:true}).click();
   const settingsNav=visible.getByRole('group',{name:'Разделы настроек'});
   await settingsNav.getByRole('button',{name:'Оформление',exact:true}).click();
   await visible.getByRole('button',{name:'Светлая',exact:true}).click();
   await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()==='#f3f4ec');
   await visible.getByRole('button',{name:'Тёмная',exact:true}).click();
   await page.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim()==='#152c25');
   await visible.getByRole('button',{name:'Системная',exact:true}).click();
   await visible.locator('summary').filter({hasText:'Дополнительное оформление'}).click();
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

   assert.equal(await nav.getByRole('link',{name:'Прогресс',exact:true}).count(),0,'Life Reset must not have a navigation item');
   assert.equal(await nav.locator('a').count(),3,'The mobile and desktop rail should expose three destinations');
   await nav.getByRole('link',{name:'Часы',exact:true}).click();
   assert.equal(await visible.getByRole('button',{name:'Отчёты',exact:true}).count(),0,'Reports must not have a dedicated hours tab');
   if(await visible.getByRole('button',{name:'Сегодня',exact:true}).count())await visible.getByRole('button',{name:'Сегодня',exact:true}).first().click();
   await visible.locator('#hour-form form').waitFor({state:'attached'});
   const reports=visible.getByRole('complementary',{name:'Сводка времени'}).getByRole('region',{name:'Отчёты Playfood'});
   await reports.waitFor();
   assert.ok(await reports.evaluate(node=>Boolean(document.querySelector('#hour-form').compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING)),'Latest reports follow the hour entry');
   const morning=reports.getByRole('link',{name:/Утренние приоритеты/});
   await morning.waitFor();
   assert.equal(await morning.getAttribute('href'),'/api/work-reports/open?kind=morning');
   assert.equal(await reports.getByRole('link',{name:/Итоги недели/}).count(),1);
   await visible.getByRole('button',{name:/Показать дни/}).click();
   assert.equal(await reports.count(),0,'Latest reports belong to Today, not the monthly statistics view');
   const selectedDay=visible.locator('.calendar-day:enabled').nth(Number(date.slice(-2))-1);
   await selectedDay.click();
   const dailyReports=visible.getByRole('region',{name:'Отчёты за выбранный день'});
   const evening=dailyReports.getByRole('link',{name:/Вечерние итоги/});
   await evening.waitFor();
   assert.equal(await evening.getAttribute('href'),'/api/work-reports/open?date='+date+'&kind=evening');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow at any tested width');
   if(name==='mobile WebKit'){
    await nav.getByRole('link',{name:'Часы',exact:true}).click();
    await visible.getByRole('heading',{name:'Часы',exact:true}).waitFor();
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
   console.log('PASS:',name,'fonts, theme modes, three tabs, duration, sessions, expenses, SPA history, scroll restoration, confirmed-write recovery and responsive geometry');
  }finally{await browser.close()}
 }
}finally{await new Promise(resolve=>server.close(resolve))}
