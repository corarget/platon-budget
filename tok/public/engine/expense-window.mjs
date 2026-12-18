// Presentation-independent Platon Budget domain logic. Source: corarget/platon-budget @ 31f6554.
import { calendarWeekStart, sum } from './domain.mjs';
export function expenseSummary(data, date) {
    const start = calendarWeekStart(date), month = date.slice(0, 7);
    const rows = data.transactions.filter((row)=>row.date <= date);
    return {
        today: sum(rows.filter((row)=>row.date === date)),
        week: sum(rows.filter((row)=>row.date >= start)),
        month: sum(rows.filter((row)=>row.date.startsWith(month)))
    };
}
export function expenseWindow(data, date) {
    const shift = (offset)=>{
        const day = new Date(date + 'T12:00:00Z');
        day.setUTCDate(day.getUTCDate() + offset);
        return day.toISOString().slice(0, 10);
    };
    const start = shift(-6), previousStart = shift(-13), previousEnd = shift(-7);
    const rows = data.transactions.filter((row)=>row.date >= start && row.date <= date);
    const first = [
        data.cash?.openingDate,
        ...data.transactions.map((row)=>row.date)
    ].reduce((earliest, current)=>current && (!earliest || current < earliest) ? current : earliest, undefined);
    const days = Array.from({
        length: 7
    }, (_, i)=>{
        const day = shift(i - 6);
        return {
            date: day,
            amount: sum(rows.filter((row)=>row.date === day))
        };
    });
    const completed = days.filter((day)=>first && day.date >= first && day.date < date);
    return {
        start,
        end: date,
        total: sum(rows),
        days,
        previousTracked: !!first && first <= previousStart,
        previousTotal: sum(data.transactions.filter((row)=>row.date >= previousStart && row.date <= previousEnd)),
        completedDays: completed.length,
        quietDays: completed.filter((day)=>day.amount === 0).length
    };
}
