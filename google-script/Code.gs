// Reads and appends hours only in Platon 2026; allowed types come from all Config rows and existing time entries.
const SOURCE_ID = PropertiesService.getScriptProperties().getProperty('SOURCE_ID');
const SOURCE_SHEET = PropertiesService.getScriptProperties().getProperty('SOURCE_SHEET') || 'Platon 2026';
const WRITE_TOKEN = PropertiesService.getScriptProperties().getProperty('WRITE_TOKEN');
function durationMinutes(value) {
  const match = String(value || '').trim().match(/^(\d+):([0-5]\d)(?::([0-5]\d))?$/);
  return match ? Math.round(Number(match[1])*60 + Number(match[2]) + Number(match[3] || 0)/60) : null;
}
function aggregateHours(rows) {
  const months={},entries=[];
  rows.forEach((r,index)=>{
    const raw=String(r[2]||'').trim(),match=raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if(!match)return;
    const day=Number(match[1]),mo=Number(match[2]),year=Number(match[3]),check=new Date(Date.UTC(year,mo-1,day));
    if(check.getUTCFullYear()!==year||check.getUTCMonth()!==mo-1||check.getUTCDate()!==day)return;
    const key=year+'-'+String(mo).padStart(2,'0'),date=key+'-'+String(day).padStart(2,'0');
    const parseClock=v=>{const m=String(v||'').trim().match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/);return m&&Number(m[1])<24?Number(m[1])*60+Number(m[2]):null};
    const start=parseClock(r[3]),end=parseClock(r[4]);
    if(start!==null&&!String(r[4]||'').trim()){
      if(!months[key])months[key]={key,minutes:0,sessions:0,categories:{},days:{},warnings:0,sheetMinutes:null};
      const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
      entries.push({sourceRow:index+1,date,start:clock(start),end:'',minutes:0,category:String(r[6]||'').trim()||'Без типа',unfinished:true});
      return;
    }
    // A manually added row may not contain a duration formula yet.
    const time=start!==null&&end!==null?(end-start+1440)%1440:durationMinutes(r[5]);
    if(time===null||time<=0)return;
    const category=String(r[6]||'').trim()||'Без типа',m=months[key]||(months[key]={key,minutes:0,sessions:0,categories:{},days:{},warnings:0,sheetMinutes:null});
    m.minutes+=time;m.sessions++;m.categories[category]=(m.categories[category]||0)+time;
    const d=m.days[day]||(m.days[day]={day,minutes:0,sessions:0,categories:{}});d.minutes+=time;d.sessions++;d.categories[category]=(d.categories[category]||0)+time;
    const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
    entries.push({sourceRow:index+1,date,start:start===null?String(r[3]||''):clock(start),end:end===null?String(r[4]||''):clock(end),minutes:time,category});
  });
  const cats=v=>Object.entries(v).map(([name,minutes])=>({name,minutes})).sort((a,b)=>b.minutes-a.minutes);
  return {schemaVersion:1,sourceSheet:SOURCE_SHEET,generatedAt:new Date().toISOString(),entries:entries.sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)),months:Object.values(months).map(m=>({...m,activeDays:Object.keys(m.days).length,categories:cats(m.categories),days:Object.values(m.days).map(d=>({...d,categories:cats(d.categories)})).sort((a,b)=>a.day-b.day)})).sort((a,b)=>a.key.localeCompare(b.key))};
}
function doGet() {
  let output;
  try {
    const sheet = SpreadsheetApp.openById(SOURCE_ID).getSheetByName(SOURCE_SHEET);
    if (!sheet) throw new Error('Missing source sheet');
    const lastRow = Math.max(2, sheet.getLastRow());
    output = JSON.stringify(currentHours(sheet));
  } catch (e) { output = JSON.stringify({error:'Не удалось прочитать Platon 2026. Проверь доступ владельца скрипта к таблице.'}); }
  return ContentService.createTextOutput(output).setMimeType(ContentService.MimeType.JSON);
}

function allowedTypes(book) {
  const config = book.getSheetByName('Config');
  if (!config) throw new Error('Не найдена вкладка Config');
  const configured=config.getLastRow()>1?config.getRange(2,1,config.getLastRow()-1,1).getDisplayValues().flat():[];
  const source=book.getSheetByName(SOURCE_SHEET);
  const used=source?source.getRange(1,4,Math.max(1,source.getLastRow()),5).getDisplayValues().filter(r=>/^\d{2}\.\d{2}\.\d{4}$/.test(String(r[0]).trim())).map(r=>r[4]):[];
  return [...new Set([...configured,...used].map(v=>String(v).trim()).filter(Boolean))];
}
function currentHours(sheet) {
  const data = aggregateHours(sheet.getRange(1,2,Math.max(2,sheet.getLastRow()),7).getDisplayValues());
  data.allowedTypes = allowedTypes(sheet.getParent());
  data.writeEnabled = true;
  data.typeCreationEnabled = true;
  data.editAllEnabled = true;
  data.startEntryEnabled = true;
  data.scriptVersion = '2026-11-18-v11-open-entries';
  return data;
}
function ensureTypeValidation(sheet,row,book,category){
  const cell=sheet.getRange(row,8),rule=cell.getDataValidation();
  if(!rule)return;
  const kind=rule.getCriteriaType(),values=rule.getCriteriaValues();
  if(kind===SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE){
    if(values[0].getDisplayValues().flat().some(v=>String(v).trim()===category))return;
    cell.setDataValidation(rule.copy().requireValueInRange(book.getSheetByName('Config').getRange('A2:A'),true).build());
  }else if(kind===SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST && !values[0].includes(category)){
    cell.setDataValidation(rule.copy().requireValueInList([...values[0],category],true).build());
  }
}
function displayDate(iso) { return String(iso || '').split('-').reverse().join('.'); }
function rowMatches(display, body) {
  return !!display && display[0] === displayDate(body.originalDate) &&
    display[1] === body.originalStart && display[2] === body.originalEnd &&
    display[4] === body.originalCategory;
}
function findEditRow(sheet, body, stored) {
  const last = Math.max(2, sheet.getLastRow());
  const originalRow=Number(body.originalRow);
  if(Number.isInteger(originalRow)&&originalRow>=1&&originalRow<=last){
    const candidate=sheet.getRange(originalRow,4,1,5).getDisplayValues()[0];
    if(rowMatches(candidate,body))return originalRow;
  }
  if (stored && stored.row >= 1 && stored.row <= last) {
    const candidate = sheet.getRange(stored.row,4,1,5).getDisplayValues()[0];
    if (rowMatches(candidate, body)) return stored.row;
  }
  const rows = sheet.getRange(1,4,last,5).getDisplayValues(), matches=[];
  rows.forEach((row,index)=>{ if(rowMatches(row,body)) matches.push(index+1); });
  if (matches.length !== 1) throw new Error(matches.length ? 'Найдено несколько одинаковых строк. Исправь эту запись в таблице.' : 'Исходная строка уже изменена или удалена. Обнови данные.');
  return matches[0];
}
function updateMonthTotal(sheet, row) {
  const names=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const column=sheet.getRange(1,2,Math.max(2,sheet.getLastRow()),1).getDisplayValues();
  let header=0,end=column.length;
  for(let i=row-1;i>=0;i--){if(names.some(v=>v.toLowerCase()===String(column[i][0]||'').trim().toLowerCase())){header=i+1;break;}}
  if(!header)throw new Error('Не найден заголовок месяца для строки');
  for(let i=header;i<column.length;i++){if(names.some(v=>v.toLowerCase()===String(column[i][0]||'').trim().toLowerCase())){end=i;break;}}
  sheet.getRange(header,3).setFormula('=SUM(G'+(header+1)+':G'+Math.max(header+1,end)+')').setNumberFormat('[h]:mm');
}
function validateEntry(body, types) {
  if (!body || typeof body.requestId !== 'string' || !/^[A-Za-z0-9_-]{10,100}$/.test(body.requestId)) throw new Error('Некорректный идентификатор записи');
  if (!/^2026-\d{2}-\d{2}$/.test(body.date || '')) throw new Error('Выбери дату 2026 года');
  const parts=body.date.split('-').map(Number), date=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  if(date.toISOString().slice(0,10)!==body.date)throw new Error('Некорректная дата');
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.start||'') || (body.end!=='' && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.end||'')))throw new Error('Укажи время начала и конца');
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const unfinished=body.end==='';
  const duration=unfinished?0:(minutes(body.end)-minutes(body.start)+1440)%1440;
  if(!unfinished&&duration===0)throw new Error('Начало и конец не могут совпадать');
  if(!types.includes(body.category))throw new Error('Выбери тип задачи из Config');

  return {month:parts[1], serial:date.getTime()/86400000+25569, start:minutes(body.start)/1440, end:unfinished?'':minutes(body.end)/1440, duration, unfinished};
}
function planInsertion(rows, month) {
  const names=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const headers=rows.flatMap((r,i)=>{const n=names.findIndex(v=>v.toLowerCase()===String(r[0]||'').trim().toLowerCase());return n<0?[]:[{month:n+1,row:i+1}]});
  const own=headers.find(x=>x.month===month), next=headers.find(x=>x.month>month);
  if(own){
    const stop=(headers.find(x=>x.row>own.row)||{row:rows.length+1}).row;
    let last=own.row;
    for(let row=own.row+1;row<stop;row++){const r=rows[row-1]||[];if(r.some(v=>String(v||'').trim()))last=row;}
    let exemplar=0;for(let i=own.row;i<last;i++)if(/^\d{2}\.\d{2}\.\d{4}$/.test(String((rows[i]||[])[2]||'')))exemplar=i+1;
    return {header:own.row,row:last+1,newHeader:false,exemplar};
  }
  let row=next?next.row:rows.reduce((last,r,i)=>r.some(v=>String(v||'').trim())?i+2:last,3);
  return {header:row,row:row+1,newHeader:true,exemplar:rows.findIndex(r=>/^\d{2}\.\d{2}\.\d{4}$/.test(String(r[2]||'')))+1};
}
function doPost(e) {
  const reply=value=>ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
  let lock;
  try {
    if(!e||!e.postData||e.postData.contents.length>10000)throw new Error('Некорректный запрос');
    const body=JSON.parse(e.postData.contents);
    if(!WRITE_TOKEN || body.token!==WRITE_TOKEN)throw new Error('Неверный ключ записи. Загрузи matching hours.ashx и обнови версию скрипта.');
    const book=SpreadsheetApp.openById(SOURCE_ID),sheet=book.getSheetByName(SOURCE_SHEET);
    if(!sheet)throw new Error('Не найдена Platon 2026');
    if(body.mode==='addType'){
      const name=String(body.category||'').trim();
      if(!name||name.length>80||/[\r\n]/.test(name)||/^[=+@-]/.test(name))throw new Error('Укажи название типа до 80 символов без специальных знаков в начале');
      lock=LockService.getScriptLock();lock.waitLock(20000);
      const existing=allowedTypes(book).find(t=>t.toLowerCase()===name.toLowerCase());
      if(!existing){
        const config=book.getSheetByName('Config');
        const column=config.getRange(1,1,Math.max(2,config.getLastRow()),1).getDisplayValues();
        let last=1;column.forEach((r,i)=>{if(String(r[0]).trim())last=i+1});
        if(last>=config.getMaxRows())config.insertRowsAfter(config.getMaxRows(),1);
        config.getRange(last+1,1).setValue(name);
        SpreadsheetApp.flush();
      }
      return reply({...currentHours(sheet),saved:true,typeAdded:existing||name});
    }
    const values=validateEntry(body,allowedTypes(book));
    lock=LockService.getScriptLock();lock.waitLock(20000);
    const properties=PropertiesService.getScriptProperties(),receiptKey='hours-request:'+body.requestId;
    const storedText=properties.getProperty(receiptKey), editMode=body.mode==='edit';
    if(editMode){
      if(!/^2026-\d{2}-\d{2}$/.test(body.originalDate||'') || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.originalStart||'') || (body.originalEnd!=='' && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.originalEnd||'')))throw new Error('Не удалось проверить исходную запись');
      if(body.date.slice(0,7)!==body.originalDate.slice(0,7))throw new Error('Перенос между месяцами пока недоступен. Удали строку в таблице и создай новую.');
      const stored=storedText?JSON.parse(storedText):null,row=findEditRow(sheet,body,stored);
      const formula=values.unfinished?'':values.end>=values.start?'=F'+row+'-E'+row:'=MOD(F'+row+'-E'+row+',1)';
      ensureTypeValidation(sheet,row,book,body.category);
      sheet.getRange(row,4,1,5).setValues([[values.serial,values.start,values.end,formula,body.category]]).clearNote();
      updateMonthTotal(sheet,row);SpreadsheetApp.flush();
      const verified=sheet.getRange(row,4,1,5).getDisplayValues()[0];
      if(verified[0]!==displayDate(body.date) || durationMinutes(verified[3])!==(values.unfinished?null:values.duration) || verified[4]!==body.category)throw new Error('Изменение отправлено, но проверка не пройдена. Проверь строку '+row+' в таблице.');
      properties.setProperty(receiptKey,JSON.stringify({row,at:Date.now(),date:body.date,start:body.start,end:body.end,category:body.category}));
      CacheService.getScriptCache().remove('hours-summary-v5');
      CacheService.getScriptCache().remove('hours-summary-v8');
      return reply({...currentHours(sheet),saved:true,edited:true,row});
    }
    if(storedText)return reply({...currentHours(sheet),saved:true,duplicate:true});
    const rows=sheet.getRange(1,2,Math.max(2,sheet.getLastRow()),7).getDisplayValues();
    const plan=planInsertion(rows,values.month), count=plan.newHeader?2:1;
    if(plan.header>sheet.getMaxRows())sheet.insertRowsAfter(sheet.getMaxRows(),plan.header-sheet.getMaxRows());
    if(plan.newHeader)sheet.insertRowsBefore(plan.header,count);
    else sheet.insertRowsBefore(plan.row,1);
    const row=plan.row;
    let example=plan.exemplar;
    const insertAt=plan.newHeader?plan.header:plan.row;
    if(example>=insertAt)example+=count;
    if(example>0){
      // Copy the nearest native row in full: this preserves dropdown chip presentation.
      sheet.getRange(example,4,1,5).copyTo(sheet.getRange(row,4,1,5),SpreadsheetApp.CopyPasteType.PASTE_NORMAL,false);
      sheet.setRowHeight(row,sheet.getRowHeight(example));
    }
    if(plan.newHeader){
      const names=['January','February','March','April','May','June','July','August','September','October','November','December'];
      sheet.getRange(plan.header,2).setValue(names[values.month-1]).setFontWeight('bold');
    }
    const formula=values.unfinished?'':values.end>=values.start?'=F'+row+'-E'+row:'=MOD(F'+row+'-E'+row+',1)';
    ensureTypeValidation(sheet,row,book,body.category);
    sheet.getRange(row,4,1,5).setValues([[values.serial,values.start,values.end,formula,body.category]]);
    // Do not rebuild a native dropdown: that resets the chip display style.
    if(!example){
      sheet.getRange(row,4).setNumberFormat('dd"."mm"."yyyy');
      sheet.getRange(row,5,1,2).setNumberFormat('hh:mm');
      sheet.getRange(row,7).setNumberFormat('h":"mm');
      const rule=SpreadsheetApp.newDataValidation().requireValueInRange(book.getSheetByName('Config').getRange('A2:A'),true).setAllowInvalid(false).build();
      sheet.getRange(row,8).setDataValidation(rule);
    }
    sheet.getRange(row,4,1,5).clearNote(); // No service notes, including notes copied from the template.
    // Recalculate just this section, preserving other months and adjacent cells.
    const after=sheet.getRange(1,2,Math.max(sheet.getLastRow(),row),1).getDisplayValues();
    const monthNames=['January','February','March','April','May','June','July','August','September','October','November','December'];
    let end=after.length;
    for(let i=plan.header;i<after.length;i++)if(monthNames.some(v=>v.toLowerCase()===String(after[i][0]).trim().toLowerCase())){end=i;break;}
    sheet.getRange(plan.header,3).setFormula('=SUM(G'+(plan.header+1)+':G'+Math.max(row,end)+')').setNumberFormat('[h]:mm');
    SpreadsheetApp.flush();
    const verified=sheet.getRange(row,4,1,5).getDisplayValues()[0];
    const expectedDate=body.date.split('-').reverse().join('.');
    if(verified[0]!==expectedDate || durationMinutes(verified[3])!==(values.unfinished?null:values.duration) || verified[4]!==body.category)throw new Error('Строка записана, но проверка значений не пройдена. Проверь строку '+row+' в таблице перед повтором.');
    properties.setProperty(receiptKey,JSON.stringify({row,at:Date.now(),date:body.date,start:body.start,end:body.end,category:body.category}));
    const receipts=Object.entries(properties.getProperties()).filter(([k])=>k.startsWith('hours-request:')).sort((a,b)=>JSON.parse(a[1]).at-JSON.parse(b[1]).at);
    receipts.slice(0,Math.max(0,receipts.length-300)).forEach(([k])=>properties.deleteProperty(k));
    CacheService.getScriptCache().remove('hours-summary-v5');
    CacheService.getScriptCache().remove('hours-summary-v8');
    return reply({...currentHours(sheet),saved:true,row});
  } catch(error) {return reply({error:String(error.message||error)});}
  finally {if(lock)lock.releaseLock();}
}
