import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = path => fs.readFileSync(path,'utf8');
const desk = read('desk.css');
const appearance = read('AppearanceEditor.tsx');
const appearanceCore = read('appearance-core.ts');
const themeCss = read('glassy-theme.css');
const freshApp = read('FreshApp.tsx');
const freshHours = read('FreshHours.tsx');
const shoppingCss = read('../cloudflare-worker-ready/shopping/shopping.css');
const main = read('main.tsx');
const shoppingPage = read('ShoppingPage.tsx');
const worker = read('../cloudflare-pages-budget/src/worker.mjs');
const build = read('../build.mjs');
const serviceWorker = read('public/sw.js');
const notifications = read('notifications.ts');

assert.match(desk,/--accent-contrast/);
assert.match(desk,/--space-9:\s*128px/);
assert.match(desk,/@media\s*\(max-width:\s*650px\)[\s\S]*?position:\s*fixed/);
assert.match(desk,/min-height:\s*48px/);
assert.match(appearanceCore,/appearance\.v2/);
assert.match(appearanceCore,/appearance\.violet/);
assert.match(appearanceCore,/const THEMES/);
const themeDefinitions=appearanceCore.slice(appearanceCore.indexOf('const THEMES'),appearanceCore.indexOf('const BACKGROUNDS'));
assert.equal((themeDefinitions.match(/\{id:'[^']+'/g)||[]).length,10);
for(const id of ['asphalt','ink','petrol','pine','copper','plum','espresso','mono','paper','fog'])assert.match(appearanceCore,new RegExp("id:'"+id+"'"));
assert.match(appearance,/THEMES.length/);
assert.ok(desk.includes('font-family: "Inter"'));
assert.ok(desk.includes('font-family: "Manrope"'));

const defaultTheme=appearanceCore.match(/export const DEFAULT:Appearance=\{([\s\S]*?)\n\};/)[1];
const themeLines=themeDefinitions.split('\n').filter(line=>/\{id:'/.test(line));
function linear(hex){const v=parseInt(hex,16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
function relativeLuminance(hex){const v=hex.slice(1);return .2126*linear(v.slice(0,2))+.7152*linear(v.slice(2,4))+.0722*linear(v.slice(4,6))}
function contrast(a,b){const values=[relativeLuminance(a),relativeLuminance(b)].sort((x,y)=>y-x);return (values[0]+.05)/(values[1]+.05)}
for(const line of themeLines){
 const id=line.match(/\{id:'([^']+)'/)[1];
 const value=line.includes('canvasColor:DEFAULT.canvasColor')?defaultTheme:line.slice(line.indexOf('value:{')+7,line.lastIndexOf('}'));
 const color=key=>value.match(new RegExp(key+":'(#(?:[0-9a-fA-F]{6}))'"))[1];
 const canvas=color('canvasColor'),panel=color('panelColor'),ink=color('textColor'),muted=color('mutedColor'),accent=color('accentColor');
 const buttonInk=relativeLuminance(accent)>.18?'#20231f':'#f2f1eb';
 assert.ok(contrast(canvas,ink)>=4.5,id+' body text on canvas');
 assert.ok(contrast(panel,ink)>=4.5,id+' body text on panels');
 assert.ok(contrast(canvas,muted)>=4.5,id+' secondary text on canvas');
 assert.ok(contrast(panel,muted)>=4.5,id+' secondary text on panels');
 assert.ok(contrast(canvas,accent)>=4.5,id+' accent on canvas');
 for(const surface of [panel,color('surfaceColor'),color('inputColor')]){
  for(const foreground of [ink,muted,accent])assert.ok(contrast(surface,foreground)>=4.5,id+' foreground on '+surface);
 }
 assert.ok(contrast(accent,buttonInk)>=4.5,id+' button text on accent');
}

assert.doesNotMatch(themeDefinitions,/violet|#8b5cf6|#a78bfa/i);
assert.doesNotMatch(desk,/#8b5cf6|#a78bfa|#f78cb5|#f285ad|#3e2d42/i);
assert.doesNotMatch(themeCss,/#8b5cf6|#a78bfa|#f78cb5|#f285ad/i);
assert.match(freshApp,/settings-state/);
assert.match(shoppingCss,/\.shopping-row-buttons button\s*\{[^}]*min-height:44px/s);
assert.match(desk,/body::before[^}]*z-index:\s*0/);
assert.match(desk,/body::after[^}]*z-index:\s*0/);
assert.match(desk,/body > \* \{ position: relative; z-index: 1; \}/);
assert.match(desk,/backdrop-filter:\s*blur\(var\(--panel-blur/);
assert.match(shoppingCss,/var\(--shadow-opacity/);
assert.match(shoppingPage,/shopping\/shopping\.css/);
assert.match(freshApp,/function routePage/);
assert.match(freshApp,/history\.pushState/);
assert.doesNotMatch(freshApp,/<ShoppingPage active=/);
assert.match(freshApp,/<FreshHours budget=/);
assert.match(shoppingPage,/useState/);
assert.match(shoppingPage,/localStorage\.setItem/);
assert.match(shoppingPage,/attempt<3/);
assert.match(shoppingPage,/Promise\.all/);
assert.match(shoppingPage,/notify\(/);
assert.match(notifications,/platon:notify/);
assert.match(worker,/const shell = new Set/);
assert.match(worker,/\/shopping/);
assert.doesNotMatch(worker,/shoppingPage/);
assert.match(freshApp,/lazy\(\(\)=>import\('\.\/MoneyPage'\)\)/);
assert.doesNotMatch(freshApp,/lazy\(\(\)=>import\('\.\/ShoppingPage'\)\)/);
assert.doesNotMatch(freshApp,/visited\.shopping/);
assert.match(freshApp,/Suspense/);
const html=read('index.html');
assert.match(freshApp,/function StartupReady\(\)/);
assert.match(freshApp,/platon:startup-ready/);
assert.equal((freshApp.match(/<StartupReady\/>/g)||[]).length,3);
assert.doesNotMatch(freshApp,/ProgressDashboard|visited\.progress|#progress/);
assert.match(freshHours,/import WorkReports/);
assert.doesNotMatch(freshHours,/\['work-reports','Отчёты'\]/);
assert.match(freshHours,/Показать дни[\s\S]*?\{active&&<WorkReports\/>\}/);
assert.match(freshHours,/<WorkReports key=\{date\} date=\{date\}\/>/);
assert.doesNotMatch(freshApp,/requestAnimationFrame/);
assert.doesNotMatch(freshApp,/boot-complete/);
assert.match(html,/id="boot-splash"/);
assert.match(html,/src="\/brand-mark\.svg\?v=4"/);
assert.match(html,/preload[^>]+brand-mark\.svg/);
assert.match(html,/platon:startup-ready/);
assert.match(html,/data-startup-ready/);
assert.match(html,/minimumVisibleTime/);
assert.match(html,/boot-error/);
assert.match(html,/},8000\);/);
assert.doesNotMatch(html,/<svg\b/);
assert.match(freshApp,/global-notice/);
assert.match(freshApp,/platon:notify/);
assert.match(appearance,/\/api\/appearance/);
assert.match(appearance,/pullRemote/);
assert.match(appearanceCore,/startAppearanceSync/);
assert.match(appearanceCore,/setInterval\(refresh,45_000\)/);
assert.match(appearanceCore,/platon:appearance-updated/);
assert.match(worker,/handleAppearance/);
assert.match(worker,/\/api\/appearance/);
assert.match(build,/cssCodeSplit:\s*true/);
assert.match(build,/frontend\.output\.find/);
assert.match(serviceWorker,/cache\.put\(request,response\.clone\(\)\)/);
assert.match(serviceWorker,/brand-mark\.svg\?v=4/);
assert.match(main,/appearance-core/);
assert.doesNotMatch(main,/AppearanceEditor/);

console.log('PASS: neutral theme, legacy-theme migration, responsive navigation, touch targets, settings recovery and retired shopping navigation.');

assert.match(freshApp,/scrollPositions\.current/);
assert.match(freshApp,/history\.scrollRestoration='manual'/);
assert.match(freshApp,/if\(section===currentPage\.current\)return/);
assert.match(freshApp,/if\(!dataRef\.current\)setBudgetLoading\(true\)/);
assert.match(shoppingPage,/lastRead\.current/);
assert.match(shoppingPage,/void estimateRef\.current\(rows\)/);
assert.match(html,/boot-reveal/);
assert.match(html,/platon\.appearance\.v2/);
assert.match(serviceWorker,/fonts\/inter-variable\.ttf/);

assert.match(shoppingPage,/function applyLocalChange/);
assert.match(shoppingPage,/appliedSequence.current=sequence/);
assert.match(shoppingPage,/activeRef.current&&document.visibilityState/);
assert.match(shoppingPage,/Нет связи. Список доступен только для просмотра/);
assert.match(freshHours,/if\(!active\)return/);


assert.ok(desk.includes('@media (prefers-reduced-motion: reduce)'));
assert.ok(desk.includes('animation-duration: .01ms'));

assert.match(freshHours,/parseDuration\(duration\)/);
assert.match(freshHours,/elapsedSession\(/);
assert.match(read('MoneyPage.tsx'),/salaryPeriodLimit\(data,today\(\)\)/);
assert.match(appearance,/Системная/);
assert.match(appearance,/Эффект стекла/);
assert.doesNotMatch(worker,/importApplePay|manageApplePay|handleShopping|searchCatalogs/);
assert.match(worker,/410/);
