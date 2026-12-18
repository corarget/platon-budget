// Run node rebuild/qa/compare.cjs path/to/Platon-Budget.html
const assert = require('node:assert/strict');
const {chromium} = require('playwright-core');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const file = pathToFileURL(path.resolve(process.argv[2])).href;

async function verify(browser, width, height) {
  const page = await browser.newPage({viewport:{width,height}, locale:'ru-RU', timezoneId:'Europe/Minsk',
    offline:true, hasTouch:width<600, isMobile:width<600, reducedMotion:'reduce'});
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console', m=>{ if(m.type()==='error')errors.push(m.text()); });
  page.on('request', r=>{if(!/^(file|about|data|blob):/.test(r.url()))errors.push(r.url())});
  await page.goto(file);
  const frame = page.frameLocator('iframe:visible');
  const select = i=>page.locator('nav button').nth(i).click();
  async function check(size) {
    await frame.locator('input').first().waitFor({state:'attached'});
    const values=await frame.locator('body').evaluate(b=>[b.clientWidth,b.ownerDocument.documentElement.scrollWidth,b.innerText.slice(0,400)]);
    assert.ok(values[0]<=size && values[1]<=size+1,JSON.stringify(values));
    assert.match(values[2],/Часы/i);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  for (let i=0;i<3;i++) {
    await select(i);
    await check(width);
    if(width>720){
      await page.click('#phone'); await check(390);
      await page.click('#phone'); await check(width);
    }
    const input=frame.locator('#start:visible').first();
    if(await input.count()){
      await input.fill('16:17');
      const value=await input.inputValue();
      assert.ok(value);
      await select((i+1)%3); await check(width); await select(i);
      assert.equal(await input.inputValue(),value);
    }
    await page.click('#reset'); await check(width);
    if(await input.count())assert.notEqual(await input.inputValue(),'16:17');
    if (width===390 || width===1440) {
      const flow=require('./flow.cjs');
      const subpage={
        locator:selector=>frame.locator(selector),
        evaluate:fn=>page.evaluate(fn),
        reload:async()=>{await page.click('#reset');await check(width)}
      };
      await flow({page:subpage,file:['diary','console','rhythm'][i]+'.html',mobile:width<600,checkpoint:()=>check(width)});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'all concepts, offline, switch and reset');
  await page.close();
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try { for(const size of [[360,800],[390,844],[768,1024],[1440,900]]) await verify(browser,...size); }
  finally {await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1;});
