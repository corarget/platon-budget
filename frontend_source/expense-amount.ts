export function normalizeExpenseAmount(value: string): string {
  const raw = value.replace(/\s/g, '');
  if (/^\d+$/.test(raw)) {
    const digits = raw.replace(/^0+(?=\d)/, '');
    if (raw.length <= 2) return (digits || '0') + ',00';
    const padded = digits.padStart(3, '0');
    return padded.slice(0, -2) + ',' + padded.slice(-2);
  }
  const decimal = /^(\d*)[,.](\d{0,2})$/.exec(raw);
  if (!decimal || (!decimal[1] && !decimal[2])) return value;
  return (decimal[1] || '0') + ',' + decimal[2].padEnd(2, '0');
}
