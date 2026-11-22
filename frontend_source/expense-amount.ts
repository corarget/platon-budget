export function normalizeExpenseAmount(value: string): string {
  const raw = value.trim().replace(/\s/g, '').replace(',', '.');
  if (/^\d+$/.test(raw)) {
    const whole = raw.replace(/^0+(?=\d)/, '') || '0';
    return whole + ',00';
  }
  const decimal = /^(\d*)\.(\d{0,2})$/.exec(raw);
  if (!decimal || (!decimal[1] && !decimal[2])) return value;
  const whole = (decimal[1] || '0').replace(/^0+(?=\d)/, '') || '0';
  return whole + ',' + decimal[2].padEnd(2, '0');
}
