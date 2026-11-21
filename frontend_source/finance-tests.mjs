import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {validateBudget} from '../cloudflare-pages-budget/src/validation.mjs';

const modules=new Map();
function load(name) {
 if(modules.has(name))return modules.get(name);
 const file=readFileSync(new URL(name+'.ts',import.meta.url),'utf8');
 const {outputText}=ts.transpileModule(file,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
 const context={exports:{},require:specifier=>load(specifier.replace('./',''))};
 runInNewContext(outputText,context);
 modules.set(name,context.exports);
 return context.exports;
}

const {financeOverview,expenseOverview,filterExpenses,emptyFilter}=load('finance');
const category='Продукты';
const transaction=(date,amount,note='')=>({id:date+note,date,amount,category,note});
const data={
 months:{'2026-11':{salary:1000,payEnd:15,categories:[{name:category,limit:200}]}},
 transactions:[],
 cash:{openingDate:'2026-11-14',openingBalance:1450,incomes:[]},
 finance:{reserve:200,bills:350,payDate:'2026-12-09'},
};
const current=financeOverview(data,'2026-11-21');
assert.equal(current.available,900);
assert.equal(current.days,18);
assert.equal(current.safeToday,50);
assert.equal(current.income,0);
const spent=financeOverview({...data,transactions:[transaction('2026-11-21',13)]},'2026-11-21');
assert.equal(spent.available,887);
assert.equal(spent.safeToday,37);
assert.equal(financeOverview(data,'2026-12-10').safeToday,null);
assert.equal(financeOverview({...data,cash:null},'2026-11-21').safeToday,null);
assert.equal(financeOverview({...data,finance:undefined},'2026-11-21').payDate,'2026-12-15');
const zeroHistory=expenseOverview({...data,cash:null},'2026-11-21');
assert.equal(zeroHistory.daily,null);
assert.equal(zeroHistory.monthForecast,null);
const expenses=[
 transaction('2026-11-21',13,'Хлеб'),
 transaction('2026-11-20',5,'Молоко'),
 transaction('2026-10-26',20,'Хлеб'),
];
assert.deepEqual(Array.from(filterExpenses(expenses,{...emptyFilter,query:'хЛеБ',from:'2026-11-01',to:'2026-11-21',min:'10',max:'15'})),[expenses[0]]);
const asOf=new Date('2026-11-21T12:00:00Z');
assert.equal(validateBudget({data,revision:0},asOf),null);
assert.match(validateBudget({data:{...data,finance:{reserve:-1,bills:0}},revision:0},asOf),/резерв/);
assert.match(validateBudget({data:{...data,finance:{reserve:0,bills:0,payDate:'2026-11-31'}},revision:0},asOf),/дату/);
console.log('PASS: spendable balance, safe limit before and after a purchase, overdue payday, insufficient data, filters and finance validation.');
