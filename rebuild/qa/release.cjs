// NODE_PATH must include playwright-core. Run against a disposable local fixture.
// node rebuild/qa/release.cjs (in-process) or pass a disposable local URL
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const url = new URL(process.argv[2] || 'https://127.0.0.1/connect#'+'A'.repeat(43));
assert(['http:','https:'].includes(url.protocol) && ['localhost','127.0.0.1','[::1]'].includes(url.hostname));

async function check(browser, width) {
  const mobile = width === 390;
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 900 }, isMobile: mobile, hasTouch: mobile,
    locale: 'ru-RU', timezoneId: 'Europe/Minsk', serviceWorkers: 'block'
  });
  const errors = [];
  const harness = process.argv[2] ? null : await import('./local.mjs');
  await context.route('**/*', async route => {
    const req = route.request();
    if (new URL(req.url()).origin !== url.origin) return route.abort();
    if (!harness) return route.continue();
    const headers = await req.allHeaders();
    const body = req.postDataBuffer() || undefined;
    if (req.method() === 'POST') {
      headers.origin = url.origin;
      headers['content-length'] = String(body?.length || 0);
    }
    if (process.env.PULT_HTML && req.url().endsWith('/today-feed.ashx')) return route.fulfill({json:{sources:[],items:[]}});
    if (process.env.PULT_HTML && req.url().endsWith('/today-marks.ashx')) return route.fulfill({json:{marks:[]}});
    const out = await harness.load().fetch(new Request(req.url(), {method:req.method(), headers, body}),
      harness.env, {waitUntil:p=>p.catch(e=>errors.push(e.message))});
    await route.fulfill({status:out.status,headers:Object.fromEntries(out.headers),body:Buffer.from(await out.arrayBuffer())});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => {
    if (r.status() >= 400 && ['fetch','xhr'].includes(r.request().resourceType()))
      errors.push(r.status() + ' ' + new URL(r.url()).pathname);
  });
  const field = selector => page.locator(selector).first();
  const click = selector => mobile ? field(selector).tap() : field(selector).click();
  const tab = key => click('nav [data-tab="' + key + '"]');
  const fill = (selector, value) => field(selector).fill(value);
  const read = selector => field(selector).inputValue();
  const fit = async () => assert(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow');
  const waitText = (selector, pattern) =>
    page.locator(selector).filter({hasText: pattern}).first().waitFor();
  const money = cents => (cents / 100).toFixed(2).replace('.', ',');
  try {
    await page.goto(url.href);
    await tab('money');
    await field('#chipsM button').waitFor();
    await fit();
    const initial = (await field('#totalM').innerText()).replace(/\s/g,'').match(/^(\d+),(\d{2})/);
    assert(initial, 'initial expense total');
    let total = Number(initial[1] + initial[2]);
    for (const [value, cents] of [['13',1300], ['13,50',1350]]) {
      const note = 'QA ' + width + ' ' + cents;
      await click('#chipsM button');
      await fill('#amount', value);
      await fill('#note', note);
      await tab('hours');
      await tab('money');
      assert.equal(await read('#amount'), value);
      assert.equal(await read('#note'), note);
      await click('#saveM');
      total += cents;
      await waitText('#totalM', money(total));
      await waitText('#recent', note);
      await page.reload();
      await tab('money');
      await waitText('#totalM', money(total));
      await waitText('#recent', note);
      await waitText('#recent', money(cents));
      await waitText('#details .row:first-child strong', money(total));
    }
    await tab('hours');
    await fit();
    await waitText('#totalH', /\d+\s*ч/);
    const minutes = async () => {
      const [,h,m] = (await field('#totalH').innerText()).match(/(\d+)\s*ч\s*(\d+)/);
      return Number(h)*60+Number(m);
    };
    const expected = await minutes() + 30;
    await click('#chipsH button');
    await fill('#end', '1330');
    await fill('#start', '13.00');
    await field('#start').blur();
    await tab('money');
    await tab('hours');
    assert.equal(await read('#end'), '13:30');
    assert.equal(await read('#start'), '13:00');
    await click('#saveH');
    await waitText('#recent', /13:00.*13:30/s);
    await page.reload();
    await tab('hours');
    await waitText('#recent', /13:00.*13:30/s);
    const duration = (await field('#totalH').innerText()).trim();
    assert.equal(await minutes(), expected);
    await waitText('#details .row:first-child strong', Math.floor(expected/60)+' ч '+expected%60+' мин');
    await tab('home');
    await fit();
    await waitText('#totalM', money(total));
    await waitText('#totalH', duration);
    await page.goto(url.href);
    await waitText('#totalM', money(total));
    await waitText('#totalH', duration);
    assert.deepEqual(errors, []);
    console.log('PASS', width, money(total), duration);
  } catch (e) {
    console.error(width, errors, await page.locator('body').innerText().catch(() => ''));
    throw e;
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({channel: 'chrome', headless: true});
  try {
    for (const width of [390,1440]) {
      try { await check(browser, width); }
      catch (e) { console.error(e); process.exitCode = 1; }
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
