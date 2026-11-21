import {appearanceKey,readAppearance,saveAppearance} from './appearance';
import {getDisplayPreferences,readPreference,setPreference} from './domain';
import {requestJSON} from './hour-outbox';
import {readLayouts,saveLayouts,type Layouts} from './personalization';
import {readStatLayouts} from './stat-cards';

type SyncState='loading'|'syncing'|'synced'|'offline'|'error';
type SyncStatus={state:SyncState;message:string};
type SharedSettings={
 appearance?:unknown;
 layouts?:unknown;
 statCards?:unknown;
 preferences?:Record<string,unknown>;
};

const statCardsKey='platon.statCards.v1';
const preferenceKeys=[
 'displayPreferences','dashboardLayout','startPage','moneyStartView','hoursStartView',
 'analyticsPeriod','hoursReportDisplay','expenseReportRange',
] as const;
let status:SyncStatus={state:'loading',message:'Подключаю синхронизацию…'};
let revision=-1;
let started=false;
let initialized=false;
let applying=false;
let pushing=false;
let dirty=false;
let pushTimer=0;
let pollTimer=0;

function setStatus(state:SyncState,message:string){
 status={state,message};
 const root=document.documentElement;
 root.dataset.uiSyncState=state;
 root.dataset.uiSyncMessage=message;
 window.dispatchEvent(new CustomEvent('platon-ui-sync-status',{detail:status}));
}
export function getUiSyncStatus(){
 const root=document.documentElement;
 const state=root.dataset.uiSyncState as SyncState|undefined;
 return state?{state,message:root.dataset.uiSyncMessage??status.message}:status;
}
export function subscribeUiSync(listener:()=>void){
 window.addEventListener('platon-ui-sync-status',listener);
 return ()=>window.removeEventListener('platon-ui-sync-status',listener);
}

function readSharedPreferences(){
 const dashboard=readPreference<{compact?:boolean}>('dashboardLayout',{});
 return {
  displayPreferences:getDisplayPreferences(),
  dashboardLayout:{compact:!!dashboard.compact},
  startPage:readPreference('startPage','overview'),
  moneyStartView:readPreference('moneyStartView','entry'),
  hoursStartView:readPreference('hoursStartView','today'),
  analyticsPeriod:readPreference('analyticsPeriod','month'),
  hoursReportDisplay:readPreference('hoursReportDisplay','calendar'),
  expenseReportRange:readPreference('expenseReportRange','auto'),
 };
}
function snapshot():SharedSettings{
 return {
  appearance:readAppearance(),
  layouts:readLayouts(),
  statCards:readStatLayouts(),
  preferences:readSharedPreferences(),
 };
}
function hasRemoteSettings(data:unknown){
 return !!data&&typeof data==='object'&&!Array.isArray(data)&&Object.keys(data).length>0;
}
function applyRemote(data:SharedSettings){
 applying=true;
 try{
  if(data.appearance&&typeof data.appearance==='object'){
   localStorage.setItem(appearanceKey,JSON.stringify(data.appearance));
   saveAppearance(readAppearance());
  }
  if(data.layouts&&typeof data.layouts==='object')saveLayouts(data.layouts as Layouts);
  if(data.statCards&&typeof data.statCards==='object'){
   localStorage.setItem(statCardsKey,JSON.stringify(data.statCards));
   localStorage.setItem(statCardsKey,JSON.stringify(readStatLayouts()));
   window.dispatchEvent(new Event('platon-stat-cards-change'));
  }
  if(data.preferences&&typeof data.preferences==='object'){
   const prefs=data.preferences;
   if(prefs.displayPreferences&&typeof prefs.displayPreferences==='object'){
    setPreference('displayPreferences',prefs.displayPreferences);
    setPreference('displayPreferences',getDisplayPreferences());
   }
   if(prefs.dashboardLayout&&typeof prefs.dashboardLayout==='object'){
    const local=readPreference<Record<string,unknown>>('dashboardLayout',{});
    setPreference('dashboardLayout',{...local,compact:!!(prefs.dashboardLayout as {compact?:boolean}).compact});
   }
   for(const key of preferenceKeys){
    if(key==='displayPreferences'||key==='dashboardLayout'||!(key in prefs))continue;
    setPreference(key,prefs[key]);
   }
  }
 }finally{
  applying=false;
 }
}
async function readRemote(){
 const {result}=await requestJSON('/api/ui-settings',{cache:'no-store'});
 if(!Number.isSafeInteger(result?.revision)||result.revision<0)throw Error('Сервер вернул некорректную версию настроек.');
 return result as {revision:number;data:SharedSettings};
}
async function writeRemote(data:SharedSettings,version:number){
 const {result}=await requestJSON('/api/ui-settings',{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({revision:version,data}),
 });
 if(!Number.isSafeInteger(result?.revision))throw Error('Сервер не подтвердил сохранение настроек.');
 return result.revision as number;
}
function schedulePush(delay=450){
 if(!initialized||applying)return;
 window.clearTimeout(pushTimer);
 pushTimer=window.setTimeout(()=>{void flush()},delay);
}
async function flush(){
 if(!initialized||!dirty||pushing)return;
 pushing=true;
 dirty=false;
 setStatus('syncing','Сохраняю настройки для всех устройств…');
 try{
  let nextRevision:number;
  const local=snapshot();
  try{
   nextRevision=await writeRemote(local,revision);
  }catch(error){
   if((error as {status?:number}).status!==409)throw error;
   const latest=await readRemote();
   revision=latest.revision;
   nextRevision=await writeRemote(snapshot(),revision);
  }
  revision=nextRevision;
  setStatus('synced','Настройки синхронизированы между ПК и телефоном');
 }catch(error){
  dirty=true;
  const message=error instanceof Error?error.message:'Не удалось синхронизировать настройки.';
  setStatus('offline','Нет связи с сервером. Изменения сохранены на этом устройстве.');
  window.dispatchEvent(new CustomEvent('platon-ui-sync-error',{detail:message}));
 }finally{
  pushing=false;
  if(dirty)schedulePush(1200);
 }
}
async function pull(){
 if(!initialized||pushing||dirty)return;
 try{
  const remote=await readRemote();
  if(!hasRemoteSettings(remote.data)){
   revision=remote.revision;
   dirty=true;
   await flush();
   return;
  }
  if(remote.revision>revision){
   applyRemote(remote.data??{});
   revision=remote.revision;
  }
  setStatus('synced','Настройки синхронизированы между ПК и телефоном');
 }catch{
  setStatus('offline','Нет связи с сервером. Локальные настройки доступны.');
 }
}
function localChange(){
 if(applying)return;
 dirty=true;
 schedulePush();
}

export function startUiSettingsSync(){
 if(started||document.documentElement.dataset.platonUiSettingsSync==='true')return;
 started=true;
 document.documentElement.dataset.platonUiSettingsSync='true';
 const changed=()=>localChange();
 window.addEventListener('platon-appearance-change',changed);
 window.addEventListener('platon-layout-change',changed);
 window.addEventListener('platon-stat-cards-change',changed);
 window.addEventListener('platon-preferences-change',event=>{
  const key=(event as CustomEvent<{key?:string}>).detail?.key;
  if(key&&preferenceKeys.includes(key as typeof preferenceKeys[number]))changed();
 });
 window.addEventListener('platon-ui-sync-now',()=>{dirty=true;if(initialized)void flush()});
 window.addEventListener('online',()=>{if(dirty)void flush();else void pull()});
 window.addEventListener('focus',()=>{if(dirty)void flush();else void pull()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(dirty)void flush();else void pull()}});
 pollTimer=window.setInterval(()=>{if(dirty)void flush();else void pull()},20000);

 void (async()=>{
  try{
   const remote=await readRemote();
   revision=remote.revision;
   if(hasRemoteSettings(remote.data)&&!dirty)applyRemote(remote.data);
   initialized=true;
   if(dirty||!hasRemoteSettings(remote.data)){
    dirty=true;
    await flush();
    return;
   }
   setStatus('synced','Настройки синхронизированы между ПК и телефоном');
  }catch{
   initialized=true;
   setStatus('offline','Нет связи с сервером. Локальные настройки доступны.');
  }
 })();
}
export async function syncUiSettingsNow(){
 if(!started)startUiSettingsSync();
 window.dispatchEvent(new Event('platon-ui-sync-now'));
 setStatus('syncing','Повторяю синхронизацию…');
}
