// From the repository root: node rebuild/qa/smoke.cjs --flow=rebuild/qa/flow.cjs
const assert = require('node:assert/strict');
const path = require('node:path');

const demos = {
  diary: {
    tab: key => '#nav button:has-text("' + ({home: 'Главная', hours: 'Часы', money: 'Деньги'})[key] + '")',
    hours: '#hh', money: '#mm', date: '#date', edit: '#rows .exp',
    saveWork: '#save', saveSpend: '#save',
  },
  console: {
    tab: key => `nav [data-tab="${key}"]`,
    hours: '#totalH', money: '#totalM', date: '#date',
    workCategory: '#chipsH button', spendCategory: '#chipsM button',
    saveWork: '#saveH', saveSpend: '#saveM',
    editNote: '#editNote', editAmount: '#editAmount', saveEdit: '#modal .save',
  },
  rhythm: {
    tab: key => '#' + key,
    hours: '#workTotal', money: '#spendTotal', date: '#entryDate',
    workCategory: '[data-cat]', spendCategory: '[data-cat]',
    saveWork: '#save', saveSpend: '#save',
  },
};

module.exports = async ({ page, file, mobile, checkpoint }) => {
  const key = path.basename(file, '.html');
  const ui = demos[key];
  assert.ok(ui, 'No flow for ' + key);
  const visible = selector => page.locator(selector).filter({visible: true}).first();
  const activate = locator => mobile ? locator.tap() : locator.click();
  const press = selector => activate(visible(selector));
  const tab = section => press(ui.tab(section));
  const fill = (selector, value) => visible(selector).fill(value);
  const read = async selector => (await visible(selector).innerText()).replace(/\s/g, '');
  const choose = selector => selector ? press(selector) : visible('#category').selectOption({index: 1});

  async function totals(hours, amount) {
    assert.match(await read(ui.hours), new RegExp(`^0?${hours}(ч|:)35`));
    assert.match(await read(ui.money), new RegExp(`^${amount}(?![0-9])`));
  }

  async function expense(value, note) {
    await tab('money');
    await choose(ui.spendCategory);
    await fill('#amount', value);
    await fill('#note', note);
    if (value === '13,50') {
      await tab('hours');
      await tab('money');
      assert.equal(await visible('#amount').inputValue(), value);
      assert.equal(await visible('#note').inputValue(), note);
    }
    await press(ui.saveSpend);
    await tab('home');
  }

  await totals(2, '24,50');
  await tab('hours');
  const end = await visible('#end').inputValue();
  const now = await page.evaluate(() => [Date.now(), Date.now() - 60000]
    .map(t => new Date(t).toTimeString().slice(0, 5)));
  assert.ok(now.includes(end), `Expected current Minsk time ${now[0]}, got ${end}`);
  const date = visible(ui.date);
  const today = await date.inputValue();
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  await fill(ui.date, yesterday);
  await choose(ui.workCategory);
  assert.equal(await date.inputValue(), yesterday);
  await fill(ui.date, today);
  await fill('#start', '13:00');
  await fill('#end', '14:00');
  await tab('money');
  await tab('hours');
  assert.equal(await visible('#start').inputValue(), '13:00');
  assert.equal(await visible('#end').inputValue(), '14:00');
  assert.equal(await date.inputValue(), today);
  await checkpoint('hours');
  await press(ui.saveWork);
  await tab('home');
  await totals(3, '24,50');
  await expense('13', 'QA whole');
  await totals(3, '37,50');
  await expense('13,50', 'QA fraction');
  await totals(3, '51,00');
  await tab('money');
  await checkpoint('money');
  await tab('hours');
  await tab('home');
  await totals(3, '51,00');
  await checkpoint('updated');
  await expense('150', 'QA cents');
  await totals(3, '52,50');
  await tab('money');
  const edited = page.locator(ui.edit || '[data-edit]').filter({hasText: 'QA cents'});
  await activate(edited);
  assert.equal(await visible(ui.editNote || '#note').inputValue(), 'QA cents');
  await fill(ui.editAmount || '#amount', '2,50');
  await press(ui.saveEdit || ui.saveSpend);
  await tab('home');
  await totals(3, '53,50');
  await page.reload();
  await totals(2, '24,50');
};
