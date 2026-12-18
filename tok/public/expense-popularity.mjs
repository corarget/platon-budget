import {today} from './model.mjs';

const keyOf = name => typeof name === 'string'
  ? name.trim().normalize('NFC').toLocaleLowerCase('ru-RU')
  : '';

/** Snapshot of confirmed recorded expense counts. Recompute only when opening a form. */
export function expensePopularity(state, through = today()) {
  const count = new Map(), seen = new Set();
  for (const row of state?.records || []) {
    if (row?.kind !== 'expense' || row.pending || row.deleted || row.deletedAt
      || row.status === 'deleted' || row.day > through || !Number.isSafeInteger(row.cents) || row.cents <= 0) continue;
    const key = keyOf(row.category);
    if (!key || (row.id != null && seen.has(row.id))) continue;
    if (row.id != null) seen.add(row.id);
    count.set(key, (count.get(key) || 0) + 1);
  }
  return count;
}

/** Preserve current labels, availability, and configured order for ties. Does not mutate inputs. */
export function orderExpenseCategories(categories, count = new Map()) {
  return categories.map((name, original) => ({name, original, used: count?.get(keyOf(name)) || 0}))
    .sort((a, b) => b.used - a.used || a.original - b.original)
    .map(x => x.name);
}
