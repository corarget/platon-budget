// Presentation-independent Platon Budget domain logic. Source: corarget/platon-budget @ 31f6554.
export function normalizeTime(value) {
    const raw = value.trim();
    let hours, minutes;
    const separated = raw.match(/^(\d{1,2})[:.\s](\d{1,2})$/);
    if (separated) {
        hours = separated[1];
        minutes = separated[2];
    } else if (/^\d{3,4}$/.test(raw)) {
        hours = raw.slice(0, -2);
        minutes = raw.slice(-2);
    } else if (/^\d{1,2}$/.test(raw)) {
        hours = raw;
        minutes = '00';
    } else return null;
    if (Number(hours) > 23 || Number(minutes) > 59) return null;
    return hours.padStart(2, '0') + ':' + minutes.padStart(2, '0');
}
