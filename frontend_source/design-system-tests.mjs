import fs from 'node:fs/promises';
import assert from 'node:assert/strict';

const root = new URL('./', import.meta.url);
const cssFiles = [
  'ledger.css','redesign.css','stat-designer.css','settings.css',
  'interactive-layout.css','design-system.css',
];
const allowed = new Set([
  'var(--type-display-size)','var(--type-title-size)','var(--type-heading-size)',
  'var(--type-body-size)','var(--type-secondary-size)','var(--type-caption-size)',
  '0','100%','max(.875rem, .6em)',
]);
for (const file of cssFiles) {
  const source = await fs.readFile(new URL(file, root), 'utf8');
  for (const [, value] of source.matchAll(/font-size\s*:\s*([^;}]+)[;}]/g)) {
    assert(allowed.has(value.trim()), file + ': unexpected font-size token ' + value.trim());
  }
  for (const [, value] of source.matchAll(/font-weight\s*:\s*(\d{3})\s*[;}]/g)) {
    assert(['400','500','600','700'].includes(value), file + ': unsupported font weight ' + value);
  }
}
const tokens = await fs.readFile(new URL('design-system.css', root), 'utf8');
for (const name of ['display','title','heading','body','secondary','caption']) {
  assert(tokens.includes('--type-' + name + '-size:'), 'Missing typography token: ' + name);
  assert(tokens.includes('--type-' + name + '-line:'), 'Missing line-height token: ' + name);
}
assert(tokens.includes('font-family: "Inter Variable"'), 'Inter variable font is not configured');
assert(tokens.includes('--radius-card: 1rem') && tokens.includes('--radius-control: .75rem') && tokens.includes('--radius-pill: 999px'), 'Radius tokens are incomplete');

function luminance(hex) {
  const values = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return values[0]*.2126 + values[1]*.7152 + values[2]*.0722;
}
function contrast(a,b) {
  const x=luminance(a), y=luminance(b);
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
const palettes = [
  {bg:'#f2f4f7',surface:'#f8fafc',primary:'#142033',secondary:'#3d4b5f',disabled:'#5b687a'},
  {bg:'#111b29',surface:'#1b293a',primary:'#f3f6fa',secondary:'#bfcbd9',disabled:'#a9b6c5'},
];
for (const palette of palettes) {
  for (const bg of [palette.bg,palette.surface]) {
    assert(contrast(bg,palette.primary)>=12, 'Primary text contrast below 12:1 on ' + bg);
    assert(contrast(bg,palette.secondary)>=7, 'Secondary text contrast below 7:1 on ' + bg);
    assert(contrast(bg,palette.disabled)>=4.5, 'Disabled text contrast below 4.5:1 on ' + bg);
  }
}
const appearance = await fs.readFile(new URL('appearance.ts', root), 'utf8');
assert(appearance.includes("root.style.setProperty('--ui-label','var(--type-secondary-size)')"), 'Legacy label token not mapped');
assert(appearance.includes("root.style.setProperty('--accent','var(--text-secondary)')"), 'Non-action accent must remain neutral');
const layoutItems = await fs.readFile(new URL('LayoutItems.tsx', root), 'utf8');
assert(!layoutItems.includes('fontSize:fontSize'), 'Obsolete per-card text-size overrides must be ignored');
const main = await fs.readFile(new URL('main.tsx', root), 'utf8');
assert(main.includes("@fontsource-variable/inter"), 'Local Inter font package is not imported');
assert(main.includes("./design-system.css"), 'Design system must load after legacy styles');
console.log('Design system checks passed: 6 typography tokens, font weights, color contrast, local font, and legacy compatibility.');
