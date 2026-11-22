export type TrackerPage='overview'|'money'|'hours'|'analytics'|'planning';

const pathToScreen:Record<string,string>={
 '/':'#overview','/expenses':'#money/entry','/expenses/history':'#money/history',
 '/hours':'#hours','/hours/log':'#hours/journal','/analytics':'#analytics','/plan':'#planning',
};

const screenToPath:Record<string,string>={
 overview:'/',money:'/expenses',hours:'/hours',analytics:'/analytics',planning:'/plan',
};

const legacy:Record<string,string>={
 '#hours':'/hours','#money':'/expenses','#money/entry':'/expenses','#money/history':'/expenses/history',
 '#analytics':'/analytics','#planning':'/plan',
};

export function routePath(screen:string,detail=''){
 const root=screenToPath[screen]||'/';
 if(screen==='money'&&detail==='history')return '/expenses/history';
 if(screen==='hours'&&detail==='journal')return '/hours/log';
 return root;
}

export function readTrackerRoute(hash=location.hash,pathname=location.pathname){
 const settingsPath=pathname.match(/^\/settings(?:\/([^/]+))?\/?$/);
 if(settingsPath)return {screen:pathToScreen['/']!,settings:settingsPath[1]||''};
 const canonical=pathToScreen[pathname.replace(/\/$/,'')||'/'];
 const [hashScreen,overlay]=hash.split('~',2);
 const oldSettings=hashScreen==='#settings'||hashScreen.startsWith('#settings/');
 const [panel,section='']=(oldSettings?hashScreen.slice(1):overlay??'').split('/');
 return {
  screen:canonical||(oldSettings||hashScreen==='#'?'':hashScreen)||'#overview',
  settings:panel==='settings'?section:null,
 };
}

export function settingsHref(section=''){
 return '/settings'+(section?'/'+section:'');
}

export function migrateLegacyRoute(){
 const target=legacy[location.hash];
 if(target){history.replaceState(history.state,'',target);return true}
 if(location.hash.startsWith('#~settings')){
  const section=location.hash.split('/')[1]||'';
  history.replaceState(history.state,'',settingsHref(section));
  return true;
 }
 return false;
}

export function changesTrackerScreen(event:HashChangeEvent){
 return readTrackerRoute(new URL(event.oldURL).hash,new URL(event.oldURL).pathname).screen!==
  readTrackerRoute(new URL(event.newURL).hash,new URL(event.newURL).pathname).screen;
}
