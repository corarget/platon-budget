import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const context={};vm.createContext(context);vm.runInContext(fs.readFileSync('../google-script/Code.gs','utf8'),context);
const rows=[['November','','','','','',''],['','','18.11.2026','09:00','10:30','','Support'],['','','18.11.2026','11:00','12:00','0:15','Docs'],['','','19.11.2026','23:30','00:15','','Support'],['','','01.12.2026','09:00','09:30','','New type'],['','','31.11.2026','09:00','10:00','','Invalid']];
let a=context.aggregateHours(rows);assert.equal(a.months[0].minutes,195);assert.equal(a.months[0].days[0].minutes,150);assert.equal(a.entries.length,4);assert.equal(a.months[1].key,'2026-12');assert.equal(a.months[1].minutes,30);
rows[1][4]='11:00';a=context.aggregateHours(rows);assert.equal(a.months[0].minutes,225);
rows.splice(2,1);a=context.aggregateHours(rows);assert.equal(a.months[0].minutes,165);
console.log('PASS: manual rows without formulas, start/end override stale totals, edits, deletion, month from date, midnight and invalid dates.');
