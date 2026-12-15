import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthForecast, HOURLY_EUR, earningsForMinutes} from './hours-forecast.ts';
const d=(day,minutes,categories=[])=>({day,minutes,categories});

test('counts weekdays and weekends separately, including zero days, and ignores future entries',()=>{
 const forecast=monthForecast([d(1,600),d(2,600),d(7,9000)],'2026-06-06');
 // June 1–5 were weekdays, June 6 was Saturday: 240 min per weekday × 22.
 assert.equal(forecast.minutes,5280);
 assert.equal(forecast.eur,264);
 assert.equal(HOURLY_EUR,3);
});
test('projects task types using their observed split, without losing uncategorized work',()=>{
 const forecast=monthForecast([d(1,600,[{name:'Партнёры',minutes:300}]),d(2,600)],'2026-06-06');
 assert.equal(forecast.categories.find(x=>x.name==='Партнёры').minutes,1320);
 assert.equal(forecast.categories.find(x=>x.name==='Без типа').minutes,3960);
});
test('handles a month with no observed weekend yet and never applies another rate',()=>{
 assert.equal(monthForecast([d(1,120)],'2026-06-01').minutes,3600);
 assert.deepEqual(monthForecast([d(31,91)],'2026-12-31'),{minutes:91,eur:4.55,categories:[{name:'Без типа',minutes:91}]});
 assert.equal(monthForecast([],'2026-12-12'),null);
});

test('accrued earnings use actual minutes, not rounded whole hours',()=>{
 assert.equal(earningsForMinutes(91),4.55);
 assert.equal(earningsForMinutes(30),1.5);
 assert.equal(earningsForMinutes(0),0);
});
