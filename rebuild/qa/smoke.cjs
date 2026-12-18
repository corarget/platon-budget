// node rebuild/qa/smoke.cjs [demo.html ...] [--flow=steps.cjs]
// Optional CommonJS steps export async ({page, file, mobile, checkpoint}) => { ... }.
// Requires installed Chrome and playwright-core (local or via NODE_PATH).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const sizes = [{ width: 390, height: 844 }, { width: 1440, height: 900 }];

async function check(browser, file, viewport, output, flow) {
  const mobile = viewport.width < 768;
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, locale: 'ru-RU', timezoneId: 'Europe/Minsk',
    offline: true, serviceWorkers: 'block', acceptDownloads: false, reducedMotion: 'reduce',
  });
  const failures = new Set();
  const report = message => failures.add(message);
  const prefix = path.join(output, String(viewport.width));
  const isLocal = url => /^(file:\/\/\/|data:|blob:|about:)/i.test(url);
  context.setDefaultTimeout(10000);
  context.on('weberror', event => report(String(event.error())));
  context.on('console', message => {
    if (message.type() === 'error') report(message.text());
  });
  context.on('requestfailed', request => report(`${request.failure()?.errorText} ${request.url()}`));
  context.on('request', request => {
    if (!isLocal(request.url())) report('Network attempt ' + request.url());
  });
  await context.route('**/*', route =>
    isLocal(route.request().url()) ? route.continue() : route.abort('blockedbyclient'));
  await context.routeWebSocket('**/*', socket => {
    report('WebSocket attempt ' + socket.url());
    return socket.close();
  });
  const page = await context.newPage();
  const checkpoint = async name => {
    if (!/^[\w-]+$/.test(name)) throw new Error('Bad checkpoint name: ' + name);
    await page.evaluate(() => document.fonts.ready.then(() => null));
    await page.screenshot({path: `${prefix}-${name}.png`, animations: 'disabled', fullPage: true});
    const dimensions = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
      text: document.body.innerText.trim().length,
    }));
    if (!dimensions.text) report(name + ': empty page');
    if (dimensions.width !== viewport.width || dimensions.content > dimensions.width + 1) {
      report(`${name}: expected ${viewport.width}px, viewport ${dimensions.width}px, content ${dimensions.content}px`);
    }
  };
  try {
    await page.goto(pathToFileURL(file).href);
    await checkpoint('start');
    if (flow) await flow({ page, file, mobile, checkpoint });
  } catch (error) {
    report(error.stack);
    await page.screenshot({path: prefix + '-error.png'}).catch(() => {});
  } finally {
    await context.close();
  }
  console.log(failures.size ? 'FAIL' : 'PASS', file, viewport.width);
  for (const failure of failures) console.error(' ', failure);
  if (failures.size) process.exitCode = 1;
}

async function main(args) {
  const flowArg = args.find(arg => arg.startsWith('--flow='));
  const flow = flowArg && require(path.resolve(flowArg.slice(7)));
  const files = args.filter(arg => arg !== flowArg).map(arg => path.resolve(arg));
  const demos = path.resolve(__dirname, '../concepts');
  if (!files.length) {
    for (const entry of fs.readdirSync(demos, {recursive: true, withFileTypes: true})) {
      if (entry.isFile() && /\.html$/i.test(entry.name)) files.push(path.join(entry.parentPath, entry.name));
    }
  }
  if (!files.length) throw new Error('No HTML concepts found');
  // Windows shell sandboxes discard their process-specific TEMP after each command.
  const temp = process.platform === 'win32' && os.tmpdir().includes('#!sandbox.')
    ? path.join(os.homedir(), 'AppData', 'Local', 'Temp') : os.tmpdir();
  const output = fs.mkdtempSync(path.join(temp, 'budget-smoke-'));
  console.log('Screenshots', output);
  const browser = await chromium.launch({
    channel: 'chrome', headless: true,
    args: ['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND'],
  });
  try {
    for (const [i, file] of files.entries()) {
      const directory = path.join(output, `${i + 1}-${path.basename(file, '.html')}`);
      for (const viewport of sizes) await check(browser, file, viewport, directory, flow);
    }
  } finally {
    await browser.close();
  }
}

main(process.argv.slice(2)).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
