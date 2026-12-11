import {readPreference,setPreference} from './domain';

export type ThemeMode='system'|'light'|'dark'|'custom';
export type Appearance={
 mode:ThemeMode;
 canvasColor:string;panelColor:string;surfaceColor:string;inputColor:string;borderColor:string;
 textColor:string;mutedColor:string;accentColor:string;backgroundImage:string;
 backgroundOpacity:number;overlayOpacity:number;panelOpacity:number;surfaceOpacity:number;
 inputOpacity:number;borderOpacity:number;blur:number;radius:number;controlRadius:number;shadowOpacity:number;
};

export const DEFAULT:Appearance={
 mode:'system',canvasColor:'#f3f4ec',panelColor:'#f8fcef',surfaceColor:'#dae9d1',inputColor:'#f8fcef',borderColor:'#ced9ca',
 textColor:'#152620',mutedColor:'#50665a',accentColor:'#dbf675',backgroundImage:'',
 backgroundOpacity:100,overlayOpacity:0,panelOpacity:92,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,
 blur:8,radius:24,controlRadius:16,shadowOpacity:12
};
const lightPalette={canvasColor:'#f3f4ec',panelColor:'#f8fcef',surfaceColor:'#dae9d1',inputColor:'#f8fcef',borderColor:'#ced9ca',textColor:'#152620',mutedColor:'#50665a'};
const darkPalette={canvasColor:'#152c25',panelColor:'#1d392f',surfaceColor:'#244e3f',inputColor:'#1d392f',borderColor:'#496457',textColor:'#f8fcef',mutedColor:'#bbd1b6'};
export function resolveAppearance(a:Appearance):Appearance{
 if(a.mode==='custom')return a;
 const dark=a.mode==='dark'||(a.mode==='system'&&typeof matchMedia==='function'&&matchMedia('(prefers-color-scheme: dark)').matches);
 return {...a,...(dark?darkPalette:lightPalette)};
}
export function normalizeAppearance(a:Partial<Appearance>):Appearance{return {...DEFAULT,...a,mode:a.mode||'custom'}}
export const APPEARANCE_KEY='appearance.v2';
const LEGACY_APPEARANCE_KEY='appearance.violet';

export const THEMES:{id:string,name:string,description:string,value:Partial<Appearance>}[]=[
 {id:'asphalt',name:'Асфальт',description:'Холодный серый с янтарным акцентом',value:{canvasColor:'#181b1e',panelColor:'#252a2f',surfaceColor:'#323a40',inputColor:'#1c2125',borderColor:'#566169',textColor:'#f1f3f4',mutedColor:'#bac4ca',accentColor:'#f5bd65'}},
 {id:'ink',name:'Полярная ночь',description:'Серо-синий фон и лимонный акцент',value:{canvasColor:'#161e26',panelColor:'#202c36',surfaceColor:'#303e48',inputColor:'#19242d',borderColor:'#536570',textColor:'#eff6f8',mutedColor:'#c5d1d5',accentColor:'#f6df83'}},
 {id:'petrol',name:'Лагуна',description:'Глубокая зелень и тёплый коралл',value:{canvasColor:'#11231f',panelColor:'#19312b',surfaceColor:'#253d35',inputColor:'#162923',borderColor:'#436456',textColor:'#eaf7eb',mutedColor:'#bcd6c8',accentColor:'#ffad95'}},
 {id:'pine',name:'Олива',description:'Приглушённая олива и овсяный акцент',value:{canvasColor:'#22251b',panelColor:'#303427',surfaceColor:'#3a4030',inputColor:'#272b20',borderColor:'#62694e',textColor:'#f0f3df',mutedColor:'#d0d4b8',accentColor:'#ead39c'}},
 {id:'copper',name:'Терракота',description:'Угольный фон и абрикосовый акцент',value:{canvasColor:'#211e1d',panelColor:'#312a28',surfaceColor:'#403530',inputColor:'#292321',borderColor:'#68554c',textColor:'#f9ede6',mutedColor:'#d4c3b9',accentColor:'#ffab81'}},
 {id:'plum',name:'Гранат',description:'Графит с ягодным акцентом',value:{canvasColor:'#201d20',panelColor:'#2e292e',surfaceColor:'#3d333a',inputColor:'#272227',borderColor:'#65535e',textColor:'#f8eef1',mutedColor:'#d6c2cb',accentColor:'#ff99ae'}},
 {id:'espresso',name:'Эспрессо',description:'Тёмный кофейный с кремовым акцентом',value:{canvasColor:'#241b12',panelColor:'#362a1d',surfaceColor:'#453625',inputColor:'#2b2117',borderColor:'#79694c',textColor:'#f9f2e3',mutedColor:'#d4c7ab',accentColor:'#eed28d'}},
 {id:'mono',name:'Сажа',description:'Чёрно-серая монохромная палитра',value:{canvasColor:'#101011',panelColor:'#1d1e20',surfaceColor:'#292a2c',inputColor:'#161719',borderColor:'#515257',textColor:'#f5f5f3',mutedColor:'#c7c8cb',accentColor:'#dfdfdc'}},
 {id:'paper',name:'Бумага',description:'Тёплый светлый фон с коричневым акцентом',value:{canvasColor:'#e7d8bd',panelColor:'#f1e5ce',surfaceColor:'#ddccac',inputColor:'#f3e8d4',borderColor:'#a8997c',textColor:'#2f251a',mutedColor:'#554738',accentColor:'#67401c'}},
 {id:'fog',name:'Селадон',description:'Светлая зелень и тёмная хвоя',value:{canvasColor:'#d7e5dc',panelColor:'#eaf1e9',surfaceColor:'#cfdfd3',inputColor:'#e4eee5',borderColor:'#93ac99',textColor:'#1c3529',mutedColor:'#374f40',accentColor:'#245339'}}
];

export const BACKGROUNDS=[
 {id:'none',name:'Без фона',css:''},
 {id:'basalt',name:'Базальт',css:'linear-gradient(155deg,#141619 0%,#252a30 62%,#111315 100%)'},
 {id:'deepwater',name:'Глубина',css:'linear-gradient(160deg,#102237 0%,#174047 58%,#10252c 100%)'},
 {id:'fern',name:'Папоротник',css:'linear-gradient(145deg,#17271a 0%,#34452c 64%,#202e20 100%)'},
 {id:'rust',name:'Закат',css:'linear-gradient(148deg,#2c1a17 0%,#5a3328 56%,#321f1f 100%)'},
 {id:'oat',name:'Пергамент',css:'linear-gradient(150deg,#eadcc2 0%,#ceba96 66%,#e0cba9 100%)'},
 {id:'mist',name:'Мороз',css:'linear-gradient(160deg,#e1e9e9 0%,#b5cad2 57%,#d1dce0 100%)'}
];

export function rgba(hex:string,alpha:number){
 const value=hex.replace('#','');
 const full=value.length===3?value.split('').map(x=>x+x).join(''):value;
 const n=parseInt(full,16);
 return 'rgb('+((n>>16)&255)+' '+((n>>8)&255)+' '+(n&255)+' / '+Math.max(0,Math.min(1,alpha))+')';
}
export function backgroundCss(value:string){
 const v=String(value||'').trim();
 if(!v)return 'none';
 if(v.startsWith('data:')||/^https?:\/\//i.test(v))return 'url("'+v.replace(/["\\\r\n]/g,'')+'")';
 return v;
}
export function luminance(hex:string){
 const value=hex.replace('#','');
 const full=value.length===3?value.split('').map(x=>x+x).join(''):value;
 const channels=[0,2,4].map(i=>parseInt(full.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2));
 return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
}
export function readAppearance():Appearance{
 const saved=readPreference<Partial<Appearance>|null>(APPEARANCE_KEY,null);
 if(saved)return normalizeAppearance(saved);
 const legacy=readPreference<Partial<Appearance>|null>(LEGACY_APPEARANCE_KEY,null);
 if(!legacy)return {...DEFAULT};
 const oldViolet=legacy.canvasColor?.toLowerCase()==='#0a0b0f'&&legacy.accentColor?.toLowerCase()==='#8b5cf6';
 const oldBackground=(legacy.backgroundImage||'').includes('139 92 246')||(legacy.backgroundImage||'').includes('167 139 250');
 const migrated:Appearance=oldViolet?{
  ...DEFAULT,
  backgroundImage:oldBackground?DEFAULT.backgroundImage:(legacy.backgroundImage??DEFAULT.backgroundImage),
  backgroundOpacity:legacy.backgroundOpacity??DEFAULT.backgroundOpacity,
  overlayOpacity:legacy.overlayOpacity??DEFAULT.overlayOpacity,
  panelOpacity:legacy.panelOpacity===68?DEFAULT.panelOpacity:(legacy.panelOpacity??DEFAULT.panelOpacity),
  surfaceOpacity:legacy.surfaceOpacity===88?DEFAULT.surfaceOpacity:(legacy.surfaceOpacity??DEFAULT.surfaceOpacity),
  inputOpacity:legacy.inputOpacity??DEFAULT.inputOpacity,
  borderOpacity:legacy.borderOpacity??DEFAULT.borderOpacity,
  blur:legacy.blur===20?DEFAULT.blur:(legacy.blur??DEFAULT.blur),
  radius:legacy.radius===24?DEFAULT.radius:(legacy.radius??DEFAULT.radius),
  controlRadius:legacy.controlRadius===12?DEFAULT.controlRadius:(legacy.controlRadius??DEFAULT.controlRadius),
  shadowOpacity:legacy.shadowOpacity===46?DEFAULT.shadowOpacity:(legacy.shadowOpacity??DEFAULT.shadowOpacity)
 }:normalizeAppearance(legacy);
 setPreference(APPEARANCE_KEY,migrated);
 return migrated;
}
export function applyAppearance(a:Appearance){
 a=resolveAppearance(a);
 const root=document.documentElement;
 const vars:Record<string,string>={
  '--canvas':a.canvasColor,'--panel':rgba(a.panelColor,a.panelOpacity/100),'--surface':rgba(a.surfaceColor,a.surfaceOpacity/100),
  '--input':rgba(a.inputColor,a.inputOpacity/100),'--line':rgba(a.borderColor,a.borderOpacity/100),
  '--ink':a.textColor,'--muted':a.mutedColor,'--accent':a.accentColor,'--pink':a.accentColor,
  '--accent-strong':luminance(a.canvasColor)>.45&&luminance(a.accentColor)>.25?a.textColor:a.accentColor,'--accent-contrast':luminance(a.accentColor)>.18?'#20231f':'#f2f1eb',
  '--accent-soft':rgba(a.accentColor,.15),'--control-radius':a.controlRadius+'px','--radius':a.radius+'px',
  '--appearance-background-image':backgroundCss(a.backgroundImage),'--background-opacity':String(a.backgroundOpacity/100),
  '--background-overlay':String(a.overlayOpacity/100),'--panel-blur':a.blur+'px',
  '--shadow-opacity':String(a.shadowOpacity/100)
 };
 for(const [key,value] of Object.entries(vars))root.style.setProperty(key,value);
 root.style.colorScheme=luminance(a.canvasColor)<.45?'dark':'light';
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',a.canvasColor);
}
let systemThemeListener=false;
export function initializeAppearance(){applyAppearance(readAppearance());if(!systemThemeListener&&typeof matchMedia==='function'){systemThemeListener=true;matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>applyAppearance(readAppearance()))}}
let startupAppearanceSync:Promise<{revision:number,appearance:Appearance|null}>|null=null;
let appearanceEdited=false,currentAppearanceRevision=0,appearanceSyncStarted=false;
export function markAppearanceEdited(){appearanceEdited=true}
export function markAppearanceSaved(){appearanceEdited=false}
export async function compactAppearance(value:Appearance):Promise<Appearance>{
 const source=value.backgroundImage;
 if(!source.startsWith('data:image/')||source.length<=90_000)return value;
 const blob=await(await fetch(source)).blob();
 const bitmap=await createImageBitmap(blob);
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx){bitmap.close();throw new Error('Не удалось сжать фоновое изображение.')}
 let data='';
 for(const edge of [1400,1100,900,720]){
  const scale=Math.min(1,edge/Math.max(bitmap.width,bitmap.height));
  canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
  for(const quality of [.68,.54,.42]){data=canvas.toDataURL('image/webp',quality);if(data.length<=90_000)break}
  if(data.length<=90_000)break;
 }
 bitmap.close();
 if(data.length>90_000)throw new Error('Фоновое изображение слишком большое для синхронизации.');
 return {...value,backgroundImage:data};
}
export async function postAppearance(value:Appearance){
 let lastError:Error|undefined;
 for(let attempt=0;attempt<3;attempt++){
  let response:Response;
  try{response=await fetch('/api/appearance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({appearance:value})})}
  catch(error){lastError=error as Error;if(attempt<2){await new Promise(resolve=>setTimeout(resolve,200*(attempt+1)));continue}break}
  const result=await response.json().catch(()=>null);
  if(response.ok&&result?.saved){currentAppearanceRevision=result.revision;return result as {revision:number,saved:boolean}}
  const error=new Error(result?.error||'Не удалось синхронизировать оформление.');
  if(attempt<2&&(response.status===429||response.status>=500)){lastError=error;await new Promise(resolve=>setTimeout(resolve,200*(attempt+1)));continue}
  throw error;
 }
 throw lastError||new Error('Нет соединения для синхронизации оформления.');
}
export function startAppearanceSync(){
 if(appearanceSyncStarted)return;
 appearanceSyncStarted=true;
 void syncAppearanceOnStartup().catch(()=>{});
 const refresh=async()=>{
  if(document.hidden||appearanceEdited)return;
  try{
   const response=await fetch('/api/appearance',{cache:'no-store'});
   const result=await response.json().catch(()=>null);
   if(!response.ok||!result||!result.appearance)return;
   const revision=result.revision||0;
   if(revision<=currentAppearanceRevision)return;
   const remote=normalizeAppearance(result.appearance);
   currentAppearanceRevision=revision;
   setPreference(APPEARANCE_KEY,remote);applyAppearance(remote);
   window.dispatchEvent(new CustomEvent('platon:appearance-updated',{detail:{appearance:remote,revision}}));
  }catch{}
 };
 window.setInterval(refresh,45_000);
 window.addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',refresh);
}
export function syncAppearanceOnStartup(){
 if(!startupAppearanceSync){
  const localAtStart=JSON.stringify(readAppearance());
  startupAppearanceSync=(async()=>{
   const response=await fetch('/api/appearance',{cache:'no-store'});
   const result=await response.json().catch(()=>null);
   if(!response.ok||!result)throw new Error(result?.error||'Не удалось получить оформление.');
   const revision=result.revision||0;
   currentAppearanceRevision=revision;
   if(result.appearance){
    const remote=normalizeAppearance(result.appearance);
    if(!appearanceEdited&&JSON.stringify(readAppearance())===localAtStart){
     setPreference(APPEARANCE_KEY,remote);applyAppearance(remote);
    }
    return {revision,appearance:remote};
   }
   if(!appearanceEdited){
    const local=await compactAppearance(readAppearance());
    if(appearanceEdited)return {revision,appearance:null};
    const saved=await postAppearance(local);
    if(!appearanceEdited){setPreference(APPEARANCE_KEY,local);applyAppearance(local)}
    return {revision:saved.revision,appearance:local};
   }
   return {revision,appearance:null};
  })();
 }
 return startupAppearanceSync;
}
