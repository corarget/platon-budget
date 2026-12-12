import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthForecast, HOURLY_EUR} from './hours-forecast.ts';

test('projects calendar-month hours from pace to date, including days without entries',()=>{
 assert.deepEqual(monthForecast(1200,'2026-12-10'),{minutes:3720,eur:186});
 assert.equal(HOURLY_EUR,3);
});
test('uses the right month length, counting today once and retaining fractional hours',()=>{
 assert.deepEqual(monthForecast(600,'2028-02-10'),{minutes:1740,eur:87});
 assert.deepEqual(monthForecast(91,'2026-12-31'),{minutes:91,eur:4.55});
});
test('has no forecast without any recorded work',()=>{
 assert.equal(monthForecast(0,'2026-12-12'),null);
});
