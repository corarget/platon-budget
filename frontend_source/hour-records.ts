import type {HourRow} from './hour-outbox';
import {normalizeTime} from './time';

export function sameStart(a: HourRow, b: HourRow): boolean {
 const time = normalizeTime(a.start);
 return !!time && time === normalizeTime(b.start) && a.date === b.date
  && a.category.trim().toLowerCase() === b.category.trim().toLowerCase();
}

export function visibleHourRows(rows: HourRow[]): HourRow[] {
 const ids = new Set<string>();
 return rows.filter(row => {
  if (!row.end && rows.some(other => !!other.end && sameStart(row, other))) return false;
  if (row.requestId && ids.has(row.requestId)) return false;
  if (row.requestId) ids.add(row.requestId);
  return true;
 });
}
