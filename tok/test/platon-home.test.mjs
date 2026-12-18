import {test} from 'node:test';
import assert from 'node:assert/strict';
import {today,weekStart,monStart,offset} from '../public/model.mjs';
import {diary,expenses,frame} from '../public/views.mjs';
const date=today(),week=weekStart(date),month=monStart(date),make=(id,day,cents,note)=>({id,day,cents,note,category:'Дом',kind:'expense'});
const state={mode:'private',records:[make('a',date,3100,'первый за день'),make('b',offset(week,-1),9100,'до понедельника'),make('c',offset(month,-1),8700,'в прошлом месяце'),make('d',date,1545,'новейшая запись'),make('e',offset(date,1),2000,'завтрашняя запись')],cash:null,apiCaps:{budget:true}};
const ui={route:'home',selectedDay:date,cap:{},limit:80,query:''};
test('three primary labels, active canonical tab, secondary disclosure and compatible classic entry',()=>{
 for(const route of ['home','hours','expenses','today','journal','tools']){
  const html=frame(state,{...ui,route},'test'),main=html.match(/<nav aria-label="Основные разделы"[^>]*>.*?<\/nav>/)??html.match(/<nav class="tok-nav" aria-label="Основные разделы">.*?<\/nav>/);
  assert.ok(main);const nav=main[0];
  assert.deepEqual([...nav.matchAll(/>(Главная|Часы|Траты)<\/a>/g)].map(x=>x[1]),['Главная','Часы','Траты']);
  assert.equal((nav.match(/aria-current="page"/g)||[]).length,['home','hours','expenses'].includes(route)?1:0);
  assert.match(html,/<details class="platon-more">.*href="#today".*href="#journal".*href="#tools".*href="\/\?classic=1"/);
  assert.match(html,/Платон/);assert.doesNotMatch(html,/>ТОК/);
 }
});
test('calendar totals visible, no future records, newest same-date private expense first',()=>{
 const html=diary(state,ui);let recent=html.split('id="platon-expense-preview"').at(-1);
 assert.match(html,/id="platon-spent-today"[^>]+>46,45/);
 assert.match(html,/id="platon-spent-week"[^>]+>46,45/);
 assert.match(html,/id="platon-spent-month"/);
 assert.ok(recent.indexOf('новейшая запись')<recent.indexOf('первый за день'));
 assert.doesNotMatch(recent,/завтрашняя запись/);
 const roll={...ui,expenseView:'stats'};assert.match(expenses(state,roll),/<h1>Траты<\/h1>/);assert.match(expenses(state,roll),/data-spend-span="30"/);
});
