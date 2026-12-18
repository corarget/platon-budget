// Presentation-independent Platon Budget domain logic. Source: corarget/platon-budget @ 31f6554.
const explicitCount = /(?<![\p{L}\d.,])(\d+(?:[.,]\d{1,3})?)\s*(?:шт(?:ук[аи]?)?|уп(?:ак(?:ов(?:ка|ки|ок|ку))?)?|пачк[аиу]|пачек|бутылк[аиу]|бутылок)\.?(?![\p{L}\d])/iu;
const trailingMultiplier = /[×хx*]\s*(\d+)(?:\s*(?:шт(?:ук[аи]?)?|уп(?:ак(?:ов(?:ка|ки|ок|ку))?)?|пачк[аиу]|пачек|бутылк[аиу]|бутылок)\.?)?$/iu;
const packageMultiplier = /(?<![\p{L}\d.,])(\d+)\s*[×хx*]\s*(?=\d+(?:[.,]\d{1,3})?\s*(?:кг|килограмм(?:а|ов)?|г(?:р(?:амм(?:а|ов)?)?)?|мл|миллилитр(?:а|ов)?|л(?:итр(?:а|ов)?)?)(?![\p{L}\d]))/iu;
export const measuredAmount = /(?<![\p{L}\d.,])(\d+(?:[.,]\d{1,3})?)\s*(кг|килограмм(?:а|ов)?|г(?:р(?:амм(?:а|ов)?)?)?|мл|миллилитр(?:а|ов)?|л(?:итр(?:а|ов)?)?)\.?(?![\p{L}\d])/iu;
export function parseProductLine(text, packageSize) {
    const packages = text.match(trailingMultiplier) ?? text.match(packageMultiplier) ?? text.match(explicitCount);
    const count = packages ?? text.match(/(?<![№#])\s+(\d+)$/u);
    const metric = text.match(measuredAmount);
    const measure = count || metric?.[0] === packageSize ? null : metric;
    const leadingCount = count || metric ? null : text.match(/^(\d+)\s+(?=[\p{L}])(?!проц\b|процент|пр(?:\.|\s|$))/iu);
    const found = count ?? measure ?? leadingCount;
    if (!found) return {
        name: text
    };
    const index = found.index ?? 0;
    const name = (text.slice(0, index) + ' ' + text.slice(index + found[0].length)).replace(/^[\s,;]+|[\s,;]+$/g, '').replace(/\s{2,}/g, ' ');
    if (!/\p{L}/u.test(name)) return {
        name: text
    };
    const value = Number(found[1].replace(',', '.'));
    if (!measure) return {
        name,
        value,
        unit: packages ? 'pack' : undefined
    };
    const measureName = measure[2].toLowerCase();
    const liquid = /^(?:л|мл|миллилитр)/u.test(measureName);
    const small = /^(?:г|мл|миллилитр)/u.test(measureName);
    return {
        name,
        value: small ? value / 1000 : value,
        unit: liquid ? 'l' : 'kg'
    };
}
