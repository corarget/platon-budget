// Presentation-independent Platon Budget domain logic. Source: corarget/platon-budget @ 31f6554.
const HOURLY_EUR = 3;
export const earningsForMinutes = (minutes)=>Math.round(minutes * HOURLY_EUR / 60 * 100) / 100;
export function monthForecast(days, asOf) {
    const [year, month, day] = asOf.split('-').map(Number);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    if (!Number.isInteger(day) || day < 1 || day > daysInMonth || !Number.isFinite(daysInMonth)) return null;
    const groups = Array.from({
        length: 2
    }, ()=>({
            elapsed: 0,
            total: 0,
            categories: new Map()
        }));
    const weekend = (d)=>Number([
            0,
            6
        ].includes(new Date(Date.UTC(year, month - 1, d)).getUTCDay()));
    for(let d = 1; d <= day; d++)groups[weekend(d)].elapsed++;
    for (const record of days){
        if (!Number.isInteger(record.day) || record.day < 1 || record.day > day || !Number.isFinite(record.minutes) || record.minutes <= 0) continue;
        const g = groups[weekend(record.day)];
        g.total += record.minutes;
        const valid = (record.categories || []).filter((c)=>c.name.trim() && Number.isFinite(c.minutes) && c.minutes > 0);
        const known = valid.reduce((sum, c)=>sum + c.minutes, 0);
        const factor = known > record.minutes ? record.minutes / known : 1;
        for (const entry of valid)g.categories.set(entry.name, (g.categories.get(entry.name) || 0) + entry.minutes * factor);
        if (known < record.minutes) g.categories.set('Без типа', (g.categories.get('Без типа') || 0) + record.minutes - known);
    }
    const observed = groups.reduce((sum, g)=>sum + g.total, 0);
    if (!observed) return null;
    const totals = new Map();
    const add = (sources, weight)=>{
        for (const [name, value] of sources)totals.set(name, (totals.get(name) || 0) + value * weight);
    };
    for (const g of groups)add(g.categories, 1);
    for(let d = day + 1; d <= daysInMonth; d++){
        const g = groups[weekend(d)];
        if (g.elapsed) add(g.categories, 1 / g.elapsed);
        else for (const other of groups)add(other.categories, 1 / day);
    }
    const projected = [
        ...totals.values()
    ].reduce((sum, value)=>sum + value, 0);
    const minutes = Math.round(projected);
    const ranked = [
        ...totals
    ].map(([name, value])=>({
            name,
            minutes: Math.floor(value),
            fraction: value % 1
        })).sort((a, b)=>b.fraction - a.fraction);
    const leftover = minutes - ranked.reduce((sum, x)=>sum + x.minutes, 0);
    const categories = ranked.map(({ name, minutes }, i)=>({
            name,
            minutes: minutes + Number(i < leftover)
        })).filter((c)=>c.minutes > 0).sort((a, b)=>b.minutes - a.minutes || a.name.localeCompare(b.name, 'ru'));
    return {
        minutes,
        eur: Math.round(projected * HOURLY_EUR / 60 * 100) / 100,
        categories
    };
}
