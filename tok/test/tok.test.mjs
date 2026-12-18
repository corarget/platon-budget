import {test} from 'node:test';
import assert from 'node:assert/strict';
import {today,totals,validate,offset} from '../public/model.mjs';
import {normalize} from '../public/private.mjs';
import {formView,diary,archive,results} from '../public/views.mjs';
import {hours} from '../public/platon-hours.mjs';
import {seed} from '../public/demo.mjs';
import {inspectWorkClocks} from '../public/tok-hours.mjs';
import {parseDate,shiftMonth,calendar} from '../public/tok-core.mjs';
const date=today(), clean=seed(date), ui={selectedDay:date,periodDay:date,cap:{write:true,edit:true,complete:true},limit:80};
test('real normalizer retains validated duration-only history without inventing timestamps or edit capability',()=>{
 const old={date,start:'',end:'',minutes:37,category:'Поддержка',sourceRow:4},work={date,start:'09:00',end:'11:00',minutes:120,category:'Поддержка'},open={date,start:'22:00',end:'',minutes:25,category:'Поддержка',unfinished:true};
 const state=normalize({b:{revision:1,data:{months:{},transactions:[]}},h:{connected:true,data:{schemaVersion:1,entries:[old,work,open],months:[{key:date.slice(0,7),minutes:157}],allowedTypes:['Поддержка'],writeEnabled:true,editAllEnabled:true,editReceiptsEnabled:true}},f:null,m:{marks:[]}});
 assert.equal(state.records.length,3);assert.equal(totals(state.records,date,date).mins,157);
 const historical=state.records.find(r=>r.id.startsWith('legacy-work:'));assert.equal(historical.canEdit,false);assert.equal(historical.open,false);assert.equal(historical.start,'');
 const markup=archive(state,ui);assert.match(markup,/0:37/);assert.doesNotMatch(markup,/data-edit="legacy-work/);assert.doesNotThrow(()=>validate({kind:'work',day:date,start:'11:00',end:'12:00',category:'Поддержка'},state.records));assert.equal((hours(state,{...ui,hoursView:'journal'},{formView}).match(/data-close-work/g)||[]).length,1)
});
test('all primary controls inline: no timer, browser date input, system list or dialog',()=>{
 const work={kind:'work',day:date,start:'22:00',end:'01:30',category:'Работа'},markup=formView(clean,{...ui,form:work,tokFormDate:true})+diary(clean,ui)+archive(clean,ui)+results(clean,ui);
 assert.doesNotMatch(markup,/<select|<dialog|type="(?:time|date|month)"|withoutEnd|data-running-id|таймер|Начать смену/i);
 assert.match(markup,/name="start" inputmode="numeric"/);
 assert.match(markup,/конец на следующий день/);
 assert.equal(inspectWorkClocks({start:'2200',end:'130'}).minutes,210);
 assert.equal(parseDate('29.02.2028'),'2028-02-29');assert.equal(parseDate('29.02.2027'),'');assert.equal(shiftMonth('2026-01',-1),'2025-12');assert.match(calendar('diary',date,{}),/data-pickday/);
});
test('creation has no delete action and expense edit uses inline explicit confirmation',()=>{
 const form={kind:'expense',day:date,amount:'15,45',category:'Продукты'};
 assert.doesNotMatch(formView(clean,{...ui,form}),/data-act="tok-delete-expense"/);
 assert.match(formView(clean,{...ui,form:{...form,id:'example-0'}}),/<details class="tok-delete">[\s\S]*data-act="tok-delete-expense"/);
});
