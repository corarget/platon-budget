// Presentation-independent Platon Budget domain logic. Source: corarget/platon-budget @ 31f6554.
import { budgetMonth, cashLedger, cents, shiftDate, sum } from './domain.mjs';
const shift = (month, offset)=>{
    const d = new Date(month + '-01T12:00:00Z');
    d.setUTCMonth(d.getUTCMonth() + offset);
    return d.toISOString().slice(0, 7);
};
export const workedMonthForPayDate = (date)=>shift(date.slice(0, 7), -1);
export function payoutWindow(data, workedMonth) {
    const c = data.months[workedMonth];
    return {
        month: shift(workedMonth, 1),
        start: c?.payStart || 5,
        end: c?.payEnd || 15
    };
}
export function spendingPeriods(data, asOf) {
    const cash = data.cash;
    if (!cash || cash.openingDate > asOf) return calendarSpendingPeriods(data, asOf);
    const dates = [
        ...new Set([
            cash.openingDate,
            ...cash.incomes.filter((item)=>item.countInBalance !== false).map((item)=>item.date)
        ])
    ].filter((date)=>date >= cash.openingDate && date <= asOf).sort().reverse();
    return dates.map((start, index)=>({
            start,
            end: index === 0 ? asOf : shiftDate(dates[index - 1], -1),
            kind: 'salary'
        }));
}
export function payCycle(data, date) {
    const first = spendingPeriods(data, date)[0];
    const start = first?.kind === 'salary' ? first.start : null;
    const key = (start || date).slice(0, 7), config = data.months[key] || data.months[shift(key, -1)];
    const next = start ? shift(key, 1) : key, target = next + '-' + String(config?.payEnd || 15).padStart(2, '0');
    const days = Math.max(1, Math.ceil((Date.parse(target + 'T12:00Z') - Date.parse(date + 'T12:00Z')) / 86400000) + 1);
    const { balance, saved } = cashLedger(data, date);
    const rows = start ? data.transactions.filter((t)=>t.date >= start && t.date <= date) : [];
    return {
        start,
        target,
        windowStart: next + '-' + String(config?.payStart || 5).padStart(2, '0'),
        days,
        overdue: target < date,
        balance,
        saved,
        spent: sum(rows),
        rows,
        safe: balance === null ? null : Math.max(0, balance) / days
    };
}
export function recordSalary(data, income) {
    const openingDate = data.transactions.reduce((earliest, item)=>item.date < earliest ? item.date : earliest, income.date);
    const current = data.cash;
    const cash = current ? {
        ...current,
        openingDate: current.openingBalance ? current.openingDate : [
            current.openingDate,
            openingDate
        ].sort()[0]
    } : {
        openingDate,
        openingBalance: 0,
        incomes: []
    };
    if (!Number.isFinite(income.amount) || income.amount <= 0) throw Error('Укажи сумму зарплаты больше нуля');
    if (income.date < cash.openingDate) throw Error('Поступление раньше начала учёта');
    const paymentMonth = income.date.slice(0, 7);
    const byMonth = cash.incomes.find((item)=>item.date.slice(0, 7) === paymentMonth);
    const byId = cash.incomes.find((item)=>item.id === income.id);
    if (byId && byMonth && byId.id !== byMonth.id) throw Error('За этот месяц уже записана другая выплата.');
    const existing = byId || byMonth;
    const next = {
        ...income,
        id: existing?.id || income.id,
        month: paymentMonth,
        countInBalance: income.date === cash.openingDate && cash.openingBalance > 0 ? false : income.countInBalance
    };
    const months = data.months[paymentMonth] ? data.months : {
        ...data.months,
        [paymentMonth]: budgetMonth(data.months, paymentMonth)
    };
    return {
        ...data,
        months,
        cash: {
            ...cash,
            incomes: [
                ...cash.incomes.filter((item)=>item.id !== next.id),
                next
            ]
        }
    };
}
export function periodBalance(data, period, spent) {
    if (period.kind !== 'salary') return null;
    const { balance } = cashLedger(data, period.end);
    if (balance === null) return null;
    const nextDay = shiftDate(period.end, 1);
    const next = data.cash?.incomes.find((item)=>item.date === nextDay && item.countInBalance !== false);
    return {
        available: (cents(balance) + cents(spent)) / 100,
        balance,
        closed: !!next,
        saved: next ? cashLedger(data, nextDay).setAside.get(next.id) || 0 : 0
    };
}
export function calendarSpendingPeriods(data, asOf) {
    return Object.keys(data.months).filter((key)=>key <= asOf.slice(0, 7)).sort().reverse().map((key)=>{
        const last = new Date(key + '-01T12:00:00Z');
        last.setUTCMonth(last.getUTCMonth() + 1, 0);
        return {
            start: key + '-01',
            end: key === asOf.slice(0, 7) ? asOf : last.toISOString().slice(0, 10),
            kind: 'calendar'
        };
    });
}
export function salaryPeriodLimit(data, asOf) {
    const lastPayment = data.cash?.incomes.filter((item)=>item.date <= asOf).reduce((latest, item)=>!latest || item.date > latest ? item.date : latest, null) ?? null;
    const start = lastPayment || (data.cash?.openingDate && data.cash.openingDate <= asOf ? data.cash.openingDate : null);
    const rows = data.transactions.filter((row)=>row.date <= asOf && (!start || row.date >= start));
    const spent = sum(rows);
    const remaining = data.periodLimit == null ? null : (cents(data.periodLimit) - cents(spent)) / 100;
    const workedMonth = lastPayment?.slice(0, 7) ?? workedMonthForPayDate(asOf);
    const config = budgetMonth(data.months, workedMonth);
    const hasPlan = config.payEnd != null || config.payStart != null || config.salary > 0;
    const expected = hasPlan ? shift(workedMonth, 1) + '-' + String(config.payEnd ?? 15).padStart(2, '0') : null;
    const days = expected ? (Date.parse(expected) - Date.parse(asOf)) / 86400000 : 0;
    const guide = remaining !== null && days > 0 ? Math.max(0, remaining) / days * Math.min(7, days) : null;
    const guideUntil = guide === null ? null : shiftDate(asOf, Math.min(7, days));
    return {
        lastPayment,
        rows,
        spent,
        remaining,
        expected,
        guide,
        guideUntil
    };
}
