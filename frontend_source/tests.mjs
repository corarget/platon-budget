import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import ts from 'typescript';
function module(file){const c={exports:{},require:name=>module(name.slice(2)+'.ts')};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,c);return c.exports}
const {cashAt,salaryHorizon,parseAmount}=module('domain.ts'),{normalizeTime}=module('time.ts');
const sample={months:{'2026-11':{salary:1560,payStart:5,payEnd:15,categories:[]},'2026-12':{salary:1700,categories:[]}},transactions:[{date:'2026-11-01',amount:20},{date:'2026-11-14',amount:50},{date:'2026-12-01',amount:10}],cash:{openingBalance:100,openingDate:'2026-11-01',incomes:[]}};
assert.equal(cashAt(sample,'2026-11-13'),80);assert.equal(cashAt(sample,'2026-11-15'),30);sample.cash.incomes.push({id:'i',month:'2026-11',date:'2026-11-15',amount:1560});assert.equal(cashAt(sample,'2026-11-14'),30);assert.equal(cashAt(sample,'2026-11-15'),1560);assert.equal(cashAt(sample,'2026-12-01'),1550);assert.equal(cashAt({...sample,cash:{...sample.cash,incomes:[{id:'status',month:'2026-11',date:'2026-11-06',amount:1560,countInBalance:false}]}},'2026-11-15'),30);assert.equal(cashAt({...sample,cash:null},'2026-11-15'),null);assert.equal(salaryHorizon(sample,'2026-11-16').date,'2026-12-15');assert.equal(salaryHorizon({...sample,cash:{...sample.cash,incomes:[]}},'2026-11-16').overdue,true);assert.equal(parseAmount('12,50'),12.5);assert.equal(parseAmount('1.234'),null);assert.equal(parseAmount(''),null);
for(const [raw,expected] of [['1530','15:30'],['930','09:30'],['15:30','15:30'],['15.30','15:30'],['9','09:00'],['00:00','00:00'],['2359','23:59'],['2400',null],['12:65',null],['',null]])assert.equal(normalizeTime(raw),expected);
const {normalizeExpenseAmount}=module('expense-amount.ts');
for(const [raw,expected] of [['144','1,44'],['14','14,00'],['1','1,00'],['14400','144,00'],['176','1,76'],['1767','17,67'],['5','5,00'],['50','50,00'],['00144','1,44'],['1.44','1,44'],['1,4','1,40'],['0,99','0,99'],['',''],['1.234','1.234']]){
 assert.equal(normalizeExpenseAmount(raw),expected);
}
assert.equal(parseAmount('144'),144);assert.equal(parseAmount(normalizeExpenseAmount('5')),5);assert.equal(parseAmount(normalizeExpenseAmount('1767')),17.67);
console.log('PASS: actual versus planned income, status-only salary, balance reset, future dates, pay window, legacy unknown balance, currency precision and time entry.');

const {salaryPeriodLimit,calendarSpendingPeriods}=module('paycycle.ts');
const limited={...sample,periodLimit:150};
let cycle=salaryPeriodLimit(limited,'2026-12-01');
assert.equal(cycle.spent,10);
assert.equal(cycle.remaining,140);
assert.equal(cycle.expected,'2026-12-15');
assert.equal(cycle.guide,70);
assert.equal(cycle.guideUntil,'2026-12-08');
assert.equal(salaryPeriodLimit({...limited,periodLimit:null},'2026-12-01').remaining,null);
const updated={...limited,transactions:[...sample.transactions,{date:'2026-12-02',amount:200}]};
assert.equal(salaryPeriodLimit(updated,'2026-12-03').remaining,-60);
cycle=salaryPeriodLimit(updated,'2026-12-16');
assert.equal(cycle.lastPayment,'2026-11-15');
assert.equal(cycle.guide,null);
const paid={...updated,cash:{...sample.cash,incomes:[...sample.cash.incomes,{date:'2026-12-17',amount:900}]}};
assert.equal(salaryPeriodLimit(paid,'2026-12-17').remaining,150);
assert.equal(calendarSpendingPeriods(paid,'2026-12-17')[0].start,'2026-12-01');

const {expenseSummary}=module('expense-window.ts');
const spendingSample={months:{},transactions:[
 {date:'2026-11-29',amount:100},
 {date:'2026-11-30',amount:12.45},
 {date:'2026-12-01',amount:2.55},
 {date:'2026-12-02',amount:4.20},
 {date:'2026-12-03',amount:999}
]};
const spending=expenseSummary(spendingSample,'2026-12-02');
assert.equal(spending.today,4.20);
assert.equal(spending.week,19.20);
assert.equal(spending.month,6.75);
const emptySpending=expenseSummary({months:{},transactions:[]},'2026-12-02');
assert.equal(emptySpending.today,0);
assert.equal(emptySpending.week,0);
assert.equal(emptySpending.month,0);
