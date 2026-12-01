import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
let inserted=0,writes=0,values=null;const properties=new Map([['WRITE_TOKEN','fixture-only']]);
const clock=n=>String(Math.floor(Math.round(n*1440)/60)).padStart(2,'0')+':'+String(Math.round(n*1440)%60).padStart(2,'0');
const shown=()=>values?['18.11.2026',clock(values[1]),values[2]===''?'':clock(values[2]),values[2]===''?'':'1:15',values[4]]:['','','','',''];
const sheet={getLastRow:()=>4,getMaxRows:()=>100,insertRowsBefore:()=>{inserted++},getRange:(row,col,count,width)=>({
 getDisplayValues:()=>col===4?(count>1?Array.from({length:count},(_,i)=>i===2?shown():['','','','','']):[shown()]):[['November'],[''],[''],['']],
 setValues:rows=>{assert.equal(row,3);if(col===6)values.splice(2,2,...rows[0]);else {assert.equal(col,4);values=[...rows[0],...values?.slice(rows[0].length)||[]];}writes++;return {clearNote:()=>{}}},
 setNumberFormat:()=>{},setDataValidation:()=>{},clearNote:()=>{},setFormula:()=>({setNumberFormat:()=>{}})
})};
const context={SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush:()=>{},newDataValidation:()=>({requireValueInRange:()=>({setAllowInvalid:()=>({build:()=>({})})})})},LockService:{getScriptLock:()=>({waitLock:()=>{},releaseLock:()=>{}})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>properties.get(k),setProperty:(k,v)=>properties.set(k,v),getProperties:()=>Object.fromEntries(properties),deleteProperty:k=>properties.delete(k)})},CacheService:{getScriptCache:()=>({remove:()=>{}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:text=>({setMimeType:()=>JSON.parse(text)})}};
vm.createContext(context);vm.runInContext(fs.readFileSync('../google-script/Code.gs','utf8'),context);
context.allowedTypes=()=>['Docs'];context.currentHours=()=>({schemaVersion:1,entries:[],months:[]});context.ensureTypeValidation=()=>{};context.updateMonthTotal=()=>{};context.planInsertion=()=>({header:1,row:3,newHeader:false,exemplar:0});
const token=vm.runInContext('WRITE_TOKEN',context),entry={requestId:'open-write-12345',date:'2026-11-18',start:'14:00',end:'',category:'Docs',token};
const post=body=>context.doPost({postData:{contents:JSON.stringify(body)}});
const start=post(entry);assert.equal(start.saved,true,JSON.stringify(start));assert.equal(values[2],'');assert.equal(values[3],'');assert.equal(values[4],'Docs');assert.equal(inserted,1);assert.equal(writes,1);
assert.equal(post(entry).duplicate,true);assert.equal(inserted,1);assert.equal(writes,1);
const edit={...entry,mode:'edit',operationId:'fixture-edit-1',end:'15:15',originalRow:'3',originalDate:entry.date,originalStart:entry.start,originalEnd:'',originalCategory:entry.category};
const finish=post(edit);
assert.equal(finish.saved,true,JSON.stringify(finish));assert.equal(finish.edited,true);assert.equal(inserted,1);assert.equal(writes,2);assert.equal(values[2],(15*60+15)/1440);assert.equal(values[3],'=F3-E3');
assert.equal(post(edit).duplicate,true);
assert.equal(post({...edit,end:'15:20'}).code,'hours_conflict');
assert.equal(post({...edit,operationId:'fixture-edit-2',end:'15:20'}).code,'hours_conflict');
assert.equal(inserted,1);
assert.equal(writes,2);
console.log('PASS: start writes blank end/duration, retry inserts no duplicate, completion updates original row.');
