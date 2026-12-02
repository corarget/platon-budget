// Reads and appends hours only in Platon 2026; allowed types come from all Config rows and existing time entries.
const SOURCE_ID = PropertiesService.getScriptProperties().getProperty('SOURCE_ID');
const SOURCE_SHEET = PropertiesService.getScriptProperties().getProperty('SOURCE_SHEET') || 'Platon 2026';
const WRITE_TOKEN = PropertiesService.getScriptProperties().getProperty('WRITE_TOKEN');
function durationMinutes(value) {
  const match = String(value || '').trim().match(/^(\d+):([0-5]\d)(?::([0-5]\d))?$/);
  return match ? Math.round(Number(match[1])*60 + Number(match[2]) + Number(match[3] || 0)/60) : null;
}
function readDate(value) {
  const match=String(value||'').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if(!match)return '';
  const [,day,month,year]=match;
  const date=new Date(Date.UTC(Number(year),Number(month)-1,Number(day)));
  const iso=year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
  return date.toISOString().slice(0,10)===iso?iso:'';
}
function readClock(value) {
  const match=String(value||'').trim().match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?$/);
  return match&&Number(match[1])<24?match[1].padStart(2,'0')+':'+match[2]:null;
}
function readCategory(value) { return String(value||'').trim()||'Без типа'; }
function matchesClock(value,expected) {
  return expected===''?!String(value||'').trim():readClock(value)===expected;
}
function aggregateHours(rows) {
  const months={},entries=[];
  rows.forEach((r,index)=>{
    const date=readDate(r[2]);
    if(!date)return;
    const key=date.slice(0,7),day=Number(date.slice(8));
    const start=readClock(r[3]),end=readClock(r[4]);
    const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
    if(start!==null&&!String(r[4]||'').trim()){
      if(!months[key])months[key]={key,minutes:0,sessions:0,categories:{},days:{},warnings:0,sheetMinutes:null};
      entries.push({sourceRow:index+1,date,start:start,end:'',minutes:0,category:readCategory(r[6]),unfinished:true});
      return;
    }
    // A manually added row may not contain a duration formula yet.
    const time=start!==null&&end!==null?(minutes(end)-minutes(start)+1440)%1440:durationMinutes(r[5]);
    if(time===null||time<=0)return;
    const category=readCategory(r[6]),m=months[key]||(months[key]={key,minutes:0,sessions:0,categories:{},days:{},warnings:0,sheetMinutes:null});
    m.minutes+=time;m.sessions++;m.categories[category]=(m.categories[category]||0)+time;
    const d=m.days[day]||(m.days[day]={day,minutes:0,sessions:0,categories:{}});d.minutes+=time;d.sessions++;d.categories[category]=(d.categories[category]||0)+time;
    entries.push({sourceRow:index+1,date,start:start===null?String(r[3]||''):start,end:end===null?String(r[4]||''):end,minutes:time,category});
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
  const used=source?source.getRange(1,4,Math.max(1,source.getLastRow()),5).getDisplayValues().filter(r=>readDate(r[0])).map(r=>r[4]):[];
  return [...new Set([...configured,...used].map(v=>String(v).trim()).filter(Boolean))];
}
function currentHours(sheet) {
  const data = aggregateHours(sheet.getRange(1,2,Math.max(2,sheet.getLastRow()),7).getDisplayValues());
  data.allowedTypes = allowedTypes(sheet.getParent());
  data.writeEnabled = true;
  data.typeCreationEnabled = true;
  data.editAllEnabled = true;
  data.startEntryEnabled = true;
  data.editReceiptsEnabled = true;
  data.scriptVersion = '2026-12-02-v13-edit-receipts';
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
function rowMatches(display, body) {
  return !!display && readDate(display[0])===body.originalDate &&
    matchesClock(display[1],body.originalStart) && matchesClock(display[2],body.originalEnd) &&
    readCategory(display[4])===body.originalCategory;
}
function editedValuesMatch(display, body, values) {
  return rowMatches(display,{originalDate:body.date,originalStart:body.start,originalEnd:body.end,originalCategory:body.category}) &&
    durationMinutes(display[3])===(values.unfinished?null:values.duration);
}
function matchingHourRows(sheet, matches) {
  const last = sheet.getLastRow();
  if (!last) return [];
  return sheet.getRange(1,4,last,5).getDisplayValues().flatMap((row,index)=>matches(row)?[index+1]:[]);
}
function hourConflict(message) {
  return Object.assign(new Error(message), {code:'hours_conflict'});
}
function findEditRow(sheet, body) {
  const matches = matchingHourRows(sheet, row=>rowMatches(row,body));
  if (matches.length !== 1) throw hourConflict(matches.length ? 'Найдено несколько одинаковых строк. Уточни нужную запись в таблице.' : 'Исходная строка уже изменена или удалена. Обнови данные и открой её снова.');
  return matches[0];
}
function editSignature(body) {
  return JSON.stringify([body.requestId,body.originalDate,body.originalStart,body.originalEnd,body.originalCategory,body.date,body.start,body.end,body.category]);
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
function validateEntry(body, types, finishOnly) {
  if (!body || typeof body.requestId !== 'string' || !/^[A-Za-z0-9_-]{10,100}$/.test(body.requestId)) throw new Error('Некорректный идентификатор записи');
  if (!/^2026-\d{2}-\d{2}$/.test(body.date || '')) throw new Error('Выбери дату 2026 года');
  const parts=body.date.split('-').map(Number), date=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  if(date.toISOString().slice(0,10)!==body.date)throw new Error('Некорректная дата');
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.start||'') || (body.end!=='' && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.end||'')))throw new Error('Укажи время начала и конца');
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
  const unfinished=body.end==='';
  const duration=unfinished?0:(minutes(body.end)-minutes(body.start)+1440)%1440;
  if(!unfinished&&duration===0)throw new Error('Начало и конец не могут совпадать');
  if(!finishOnly&&!types.includes(body.category))throw new Error('Выбери тип задачи из Config');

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
    const finishOnly=body.mode==='edit'&&body.originalEnd===''&&Boolean(body.end)&&
      body.date===body.originalDate&&body.start===body.originalStart&&body.category===body.originalCategory;
    const preserveType=body.mode==='edit'&&body.category===body.originalCategory;
    const values=validateEntry(body,allowedTypes(book),preserveType);
    lock=LockService.getScriptLock();lock.waitLock(20000);
    const properties=PropertiesService.getScriptProperties(),receiptKey='hours-request:'+body.requestId;
    const storedText=properties.getProperty(receiptKey), editMode=body.mode==='edit';
    if(editMode){
      if(!/^2026-\d{2}-\d{2}$/.test(body.originalDate||'') || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.originalStart||'') || (body.originalEnd!=='' && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(body.originalEnd||'')))throw new Error('Не удалось проверить исходную запись');
      if(body.date.slice(0,7)!==body.originalDate.slice(0,7))throw new Error('Перенос между месяцами пока недоступен. Удали строку в таблице и создай новую.');
      const stored=storedText?JSON.parse(storedText):null;
      const operationId=body.operationId;
      if(operationId!==undefined&&(typeof operationId!=='string'||!/^[A-Za-z0-9_-]{10,100}$/.test(operationId)))throw new Error('Некорректный идентификатор правки');
      const operationKey=operationId?'hours-edit:'+operationId:null;
      const signature=operationKey?editSignature(body):null;
      const operation=operationKey?JSON.parse(properties.getProperty(operationKey)||'null'):null;
      const confirm=(row,duplicate=false)=>reply({...currentHours(sheet),saved:true,edited:true,duplicate,row});
      if(operation&&operation.signature!==signature)throw hourConflict('Идентификатор правки уже использован для других значений.');
      if(operation?.done)return confirm(operation.row,true);
      if(!operationKey&&stored&&['date','start','end','category'].every(key=>stored[key]===body[key])&&
         matchingHourRows(sheet,display=>editedValuesMatch(display,body,values)).length===1)return confirm(stored.row,true);
      let row;
      if(operation){
        const originals=matchingHourRows(sheet,display=>rowMatches(display,body));
        const edited=matchingHourRows(sheet,display=>editedValuesMatch(display,body,values));
        if(!originals.length&&edited.length===1&&edited[0]===operation.row){
          updateMonthTotal(sheet,operation.row);SpreadsheetApp.flush();
          properties.setProperty(operationKey,JSON.stringify({...operation,done:true}));
          return confirm(operation.row,true);
        }
        if(originals.length!==1||originals[0]!==operation.row||edited.length)throw hourConflict('Результат предыдущей попытки не удалось однозначно проверить. Открой актуальную запись в таблице.');
        row=operation.row;
      }else{
        row=findEditRow(sheet,body);
        if(operationKey)properties.setProperty(operationKey,JSON.stringify({signature,row,at:Date.now(),done:false}));
      }
      const formula=values.unfinished?'':values.end>=values.start?'=F'+row+'-E'+row:'=MOD(F'+row+'-E'+row+',1)';
      if(finishOnly){
        sheet.getRange(row,6,1,2).setValues([[values.end,formula]]);
        sheet.getRange(row,6).setNumberFormat('hh:mm');
        sheet.getRange(row,7).setNumberFormat('h":"mm');
      }else{
        const cells=[values.serial,values.start,values.end,formula];
        if(!preserveType){ensureTypeValidation(sheet,row,book,body.category);cells.push(body.category);}
        sheet.getRange(row,4,1,cells.length).setValues([cells]);
        sheet.getRange(row,4).setNumberFormat('dd"."mm"."yyyy');
        sheet.getRange(row,5,1,2).setNumberFormat('hh:mm');
        sheet.getRange(row,7).setNumberFormat('h":"mm');
      }
      updateMonthTotal(sheet,row);SpreadsheetApp.flush();
      const verified=sheet.getRange(row,4,1,5).getDisplayValues()[0];
      if(!editedValuesMatch(verified,body,values))throw new Error('Изменение отправлено, но проверка не пройдена. Проверь строку '+row+' в таблице.');
      properties.setProperty(receiptKey,JSON.stringify({row,at:Date.now(),date:body.date,start:body.start,end:body.end,category:body.category}));
      CacheService.getScriptCache().remove('hours-summary-v5');
      CacheService.getScriptCache().remove('hours-summary-v8');
      if(operationKey){
        properties.setProperty(operationKey,JSON.stringify({signature,row,at:Date.now(),done:true}));
        const expired=Date.now()-30*86400000;
        Object.entries(properties.getProperties()).filter(([key])=>key.startsWith('hours-edit:')).forEach(([key,value])=>{
          if(JSON.parse(value).at<expired)properties.deleteProperty(key);
        });
      }
      return confirm(row);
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
    if(!editedValuesMatch(verified,body,values))throw new Error('Строка записана, но проверка значений не пройдена. Проверь строку '+row+' в таблице перед повтором.');
    properties.setProperty(receiptKey,JSON.stringify({row,at:Date.now(),date:body.date,start:body.start,end:body.end,category:body.category}));
    const receipts=Object.entries(properties.getProperties()).filter(([k])=>k.startsWith('hours-request:')).sort((a,b)=>JSON.parse(a[1]).at-JSON.parse(b[1]).at);
    receipts.slice(0,Math.max(0,receipts.length-300)).forEach(([k])=>properties.deleteProperty(k));
    CacheService.getScriptCache().remove('hours-summary-v5');
    CacheService.getScriptCache().remove('hours-summary-v8');
    return reply({...currentHours(sheet),saved:true,row});
  } catch(error) {return reply({error:String(error.message||error),code:error.code});}
  finally {if(lock)lock.releaseLock();}
}
