import test from 'node:test';
import assert from 'node:assert/strict';
import {monthHours,weekHours,hoursRate,hours} from '../public/platon-hours.mjs';
import {initialWorkDraft,inspectWorkClocks,rankWorkTypes,workFields} from '../public/tok-hours.mjs';
import {today,offset} from '../public/model.mjs';
const occ=(day,start,end,x={})=>({kind:'work',day,start,end,category:'Поддержка',...x});
test('Minsk prefill crosses UTC midnight without fixed 09/18; edits and explicit drafts never overwritten',()=>{
 const now=new Date('2026-12-31T21:04:17Z'),opts={now};
 assert.equal(initialWorkDraft({start:'',end:''},opts).end,'00:04');
 assert.equal(initialWorkDraft({start:'',end:'00:05',endAutofilled:true},{...opts,resuming:true}).end,'00:04');
 assert.equal(initialWorkDraft({start:'',end:'17:17',endAutofilled:false},{...opts,resuming:true}).end,'17:17');
 assert.equal(initialWorkDraft({start:'',end:'',endAutofilled:false},{...opts,resuming:true}).end,'');
 assert.equal(initialWorkDraft({id:'42',end:'21:17'},{...opts,record:{id:'42'}}).end,'21:17');
 assert.equal(initialWorkDraft({id:'42',end:''},opts).end,'');
 assert.equal(initialWorkDraft({end:'17:17'},{...opts,resuming:true}).end,'17:17');
 assert.match(workFields(initialWorkDraft({},opts)),/name="end"[^>]*value="00:04"/);
 assert.doesNotMatch(workFields(),/placeholder=|type="(?:time|date|month)"/);
 assert.equal(inspectWorkClocks({start:'21:45',end:'00:04'}).minutes,139);
 assert.equal(inspectWorkClocks({start:'0000',end:'00:00'}).field,'end');
});
test('ranking by confirmed count, case-insensitive, stable on ties and zero; future and pending ignored',()=>{
 const high=[occ('2026-12-13','10:00','13:00',{category:'Разработка'}),occ('2026-12-14','10:00','10:03',{category:' поддержка '}),occ('2026-12-15','10:00','10:09'),occ('2026-12-17','10:00','10:04',{category:'Тесты'}),occ('2026-12-17','10:00','10:10',{category:'Тесты',pending:true}),occ('2027-01-03','10:00','10:15',{category:'Тесты'})];
 assert.deepEqual(rankWorkTypes(['Тесты','Разработка','Поддержка','Встречи'],high,'2026-12-18'),['Поддержка','Тесты','Разработка','Встречи']);
 assert.deepEqual(rankWorkTypes(['Встречи','Тесты'],[],'2026-12-18'),['Встречи','Тесты']);
});
test('day aggregate authoritative, duration-only history retained, future and partial runs excluded; correct earnings rounding',()=>{
 const s={mode:'private',rateByMonth:{'2026-12':300},hourMonths:[{key:'2026-12',minutes:1276,activeDays:3,days:[{day:12,minutes:89,categories:[{name:'Работа',minutes:89}]},{day:18,minutes:1100,categories:[]}]}],records:[occ('2026-12-12','10:00','18:00'),occ('2026-12-11','','',{minutes:1,open:false}),occ('2026-12-12','22:00','',{minutes:25,open:true}),occ('2026-12-14','11:00','13:00',{pending:true})]};
 const m=monthHours(s,'2026-12','2026-12-12');assert.equal(m.days.length,12);assert.equal(m.days.at(-1).minutes,89);assert.equal(m.minutes,90);
 assert.equal(m.eur,600);assert.equal(m.activeDays,2);assert.equal(m.average,45);assert.deepEqual(m.categories.map(x=>x.minutes),[89,1]);assert.ok(m.forecast.minutes>=90);
 assert.equal(monthHours({...s,records:[]},'2026-12','2026-12-12').eur,300);
});
test('weekly total crosses year seam; an overnight interval counts on start day; legacy row only contributes once',()=>{
 const s={mode:'private',rateByMonth:{'2026-12':300,'2027-01':400},hourMonths:[{key:'2026-12',days:[{day:31,minutes:35}]}],records:[occ('2026-12-31','','',{minutes:35,open:false}),occ('2027-01-01','22:00','01:30'),occ('2027-01-03','09:00','13:00')]};
 assert.equal(weekHours(s,'2027-01-01','2027-01-01'),245);
 assert.equal(monthHours(s,'2026-12','2027-01-01').minutes,35);
 assert.equal(monthHours(s,'2027-01','2027-01-01').days[0].minutes,210);
 assert.equal(monthHours(s,'2027-01','2027-01-01').eur,1600);
});
test('history uses effective rate before later raise even without authoritative zero-month; offline remains unknown',()=>{
 const s={mode:'private',rateCents:500,hourlyRates:[{from:'2026-12-01',cents:300},{from:'2027-01-01',cents:500}],records:[occ('2026-12-22','10:00','11:30')]};
 assert.equal(hoursRate(s,'2026-12','2027-01-01'),300);
 assert.equal(monthHours(s,'2026-12','2027-01-01').eur,600);
 assert.equal(monthHours(s,'2026-11','2027-01-01').eur,0);
 assert.equal(monthHours({...s,unavailable:['budget']},'2026-12','2027-01-01').eur,null);
 assert.equal(monthHours({...s,unavailable:['hours']},'2026-12','2027-01-01').minutes,null);
 assert.equal(weekHours({...s,unavailable:['hours']},'2027-01-01','2027-01-01'),null);
});
test('zero minutes and historical summary-only; view gives seven week slots, explicit old open edit and no picker',()=>{
 const d=today(),key=d.slice(0,7),before=offset(key+'-01',-1).slice(0,7);
 const s={mode:'private',apiCaps:{hours:true,edit:true},rateByMonth:{[key]:300,[before]:300},hourMonths:[{key:before,minutes:90,activeDays:2,categories:[{name:'Работа',minutes:90}]}],records:[occ(d,'','',{minutes:0,id:'legacy-zero',canEdit:false}),occ(d,'12:00','',{open:true,id:'open-old'}),occ(d,'','',{open:false,minutes:37,id:'legacy-37',canEdit:false})]};
 const m=monthHours(s,before,d);assert.equal(m.eur,600);assert.equal(m.average,45);assert.equal(m.days.length>=28,true);
 const h=hours(s,{cap:{},hoursView:'today'});assert.equal((h.match(/data-hours-over-day=/g)||[]).length,7);assert.match(h,/data-close-work="open-old"/);assert.match(h,/37 мин/);assert.doesNotMatch(h,/data-edit="legacy-|<select|<dialog|type="(?:date|time|month)"|Начать смену|таймер/);
 assert.equal(monthHours({mode:'demo',rateCents:300},key,d).eur,0);
});
