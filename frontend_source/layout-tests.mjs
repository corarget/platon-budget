import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function load(file, stubs = {}) {
  const context = {
    exports: {},
    require: (name) => {
      if (Object.hasOwn(stubs, name)) return stubs[name];
      throw new Error('Unexpected import in test: ' + name);
    },
  };
  const source = fs.readFileSync(file, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(output, context, { filename: file });
  return context.exports;
}

const { spacingScale } = load('appearance.ts');
assert.deepEqual([...spacingScale], [4, 8, 12, 16, 24, 40, 56, 88, 128]);

const { adjacentMovable, layoutGroups } = load('personalization.ts', {
  './stat-cards': {
    isStatScreen: () => false,
    readStatLayouts: () => ({}),
    statTitle: () => '',
    statWidgetId: (id) => id,
  },
  './appearance': { spacingScale },
});

assert.equal(layoutGroups.hoursMonth.some(([id]) => id === 'earnings'), false);
assert.equal(layoutGroups.hoursFigures.some(([id]) => id === 'earnings'), false);

const cases = [
  ['moneyEntry', ['journal', 'today', 'lastWeek'], 'today', 'up', null],
  ['moneyEntry', ['journal', 'today', 'lastWeek'], 'today', 'down', 'lastWeek'],
  ['moneyHistory', ['count', 'total', 'dayTotal'], 'total', 'up', 'count'],
  ['moneyHistory', ['count', 'total', 'dayTotal'], 'total', 'down', null],
  ['hoursBreakdown', ['total', 'chart', 'breakdown'], 'chart', 'up', null],
  ['hoursBreakdown', ['total', 'chart', 'breakdown'], 'chart', 'down', 'breakdown'],
  ['planningGoals', ['deadline', 'progress', 'weekly'], 'progress', 'up', null],
  ['planningGoals', ['deadline', 'progress', 'weekly'], 'progress', 'down', 'weekly'],
  ['moneyEntry', ['journal', 'today'], 'journal', 'down', null],
];

for (const [group, visible, id, direction, expected] of cases) {
  assert.equal(adjacentMovable(group, visible, id, direction), expected);
}

console.log('PASS: layout movement skips fixed cards; all supported spacing values remain selectable.');
