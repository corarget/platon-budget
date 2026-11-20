export function normalizeExpenseAmount(value: string): string {
  const raw = value.replace(/\s/g, '');
  if (/^(?:\d|[1-9]\d)$/.test(raw)) return raw + ',00';
  if (/^\d+$/.test(raw)) {
    const digits = raw.replace(/^0+(?=\d)/, '').padStart(3, '0');
    return digits.slice(0, -2) + ',' + digits.slice(-2);
  }
  const decimal = /^(\d*)[,.](\d{0,2})$/.exec(raw);
  if (!decimal || (!decimal[1] && !decimal[2])) return value;
  return (decimal[1] || '0') + ',' + decimal[2].padEnd(2, '0');
}
