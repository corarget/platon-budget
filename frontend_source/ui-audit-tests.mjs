import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = path => fs.readFileSync(path,'utf8');
const desk = read('desk.css');
const appearance = read('AppearanceEditor.tsx');
const themeCss = read('glassy-theme.css');
const freshApp = read('FreshApp.tsx');
const shoppingCss = read('../cloudflare-worker-ready/shopping/shopping.css');
const shoppingJs = read('../cloudflare-worker-ready/shopping/shopping.js');

assert.match(desk,/--accent-contrast/);
assert.match(desk,/--space-9:\s*128px/);
assert.match(desk,/@media\s*\(max-width:\s*650px\)[\s\S]*?position:\s*fixed/);
assert.match(desk,/min-height:\s*48px/);
assert.match(appearance,/appearance\.v2/);
assert.match(appearance,/appearance\.violet/);
assert.match(appearance,/const THEMES/);
const themeDefinitions=appearance.slice(appearance.indexOf('const THEMES'),appearance.indexOf('const BACKGROUNDS'));
assert.doesNotMatch(themeDefinitions,/violet|#8b5cf6|#a78bfa/i);
assert.doesNotMatch(desk,/#8b5cf6|#a78bfa|#f78cb5|#f285ad|#3e2d42/i);
assert.doesNotMatch(themeCss,/#8b5cf6|#a78bfa|#f78cb5|#f285ad/i);
assert.match(freshApp,/settings-state/);
assert.match(shoppingCss,/\.shopping-row-buttons button\s*\{[^}]*min-height:44px/s);
assert.match(shoppingJs,/platon\.appearance\.v2/);
assert.match(shoppingJs,/platon\.appearance\.violet/);

console.log('PASS: neutral theme, legacy-theme migration, responsive navigation, touch targets, settings recovery and shopping parity.');
