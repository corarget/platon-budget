import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import ts from 'typescript';
function module(file){const c={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,c);return c.exports}
const {cashAt,salaryHorizon,parseAmount}=module('domain.ts'),{normalizeTime}=module('time.ts');
const sample={months:{'2026-11':{salary:1560,payStart:5,payEnd:15,categories:[]},'2026-12':{salary:1700,categories:[]}},transactions:[{date:'2026-11-01',amount:20},{date:'2026-11-14',amount:50},{date:'2026-12-01',amount:10}],cash:{openingBalance:100,openingDate:'2026-11-01',incomes:[]}};
assert.equal(cashAt(sample,'2026-11-13'),80);assert.equal(cashAt(sample,'2026-11-15'),30);sample.cash.incomes.push({id:'i',month:'2026-11',date:'2026-11-15',amount:1560});assert.equal(cashAt(sample,'2026-11-14'),30);assert.equal(cashAt(sample,'2026-11-15'),1560);assert.equal(cashAt(sample,'2026-12-01'),1550);assert.equal(cashAt({...sample,cash:{...sample.cash,incomes:[{id:'status',month:'2026-11',date:'2026-11-06',amount:1560,countInBalance:false}]}},'2026-11-15'),30);assert.equal(cashAt({...sample,cash:null},'2026-11-15'),null);assert.equal(salaryHorizon(sample,'2026-11-16').date,'2026-12-15');assert.equal(salaryHorizon({...sample,cash:{...sample.cash,incomes:[]}},'2026-11-16').overdue,true);assert.equal(parseAmount('12,50'),12.5);assert.equal(parseAmount('1.234'),null);assert.equal(parseAmount(''),null);
for(const [raw,expected] of [['1530','15:30'],['930','09:30'],['15:30','15:30'],['15.30','15:30'],['9','09:00'],['00:00','00:00'],['2359','23:59'],['2400',null],['12:65',null],['',null]])assert.equal(normalizeTime(raw),expected);
const {normalizeExpenseAmount}=module('expense-amount.ts');
for(const [raw,expected] of [['144','144,00'],['13','13,00'],['14','14,00'],['99','99,00'],['100','100,00'],['1000','1000,00'],['0,13','0,13'],['1','1,00'],['6','6,00'],['0','0,00'],['06','6,00'],['14400','14400,00'],['00144','144,00'],['1.44','1,44'],['1,4','1,40'],['0,99','0,99'],['.5','0,50'],[',5','0,50'],['1,','1,00'],['',''],['1.234','1.234']]){
 assert.equal(normalizeExpenseAmount(raw),expected);
}
assert.equal(parseAmount('144'),144);
assert.equal(parseAmount(normalizeExpenseAmount('144')),144);
assert.equal(parseAmount(normalizeExpenseAmount('1,44')),1.44);
console.log('PASS: actual versus planned income, status-only salary, balance reset, future dates, pay window, legacy unknown balance, currency precision and time entry.');
