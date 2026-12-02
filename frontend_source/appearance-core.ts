import {readPreference,setPreference} from './domain';

export type Appearance={
 canvasColor:string;panelColor:string;surfaceColor:string;inputColor:string;borderColor:string;
 textColor:string;mutedColor:string;accentColor:string;backgroundImage:string;
 backgroundOpacity:number;overlayOpacity:number;panelOpacity:number;surfaceOpacity:number;
 inputOpacity:number;borderOpacity:number;blur:number;radius:number;controlRadius:number;shadowOpacity:number;
};

export const DEFAULT:Appearance={
 canvasColor:'#171b1e',panelColor:'#22282b',surfaceColor:'#2b3236',inputColor:'#1c2225',borderColor:'#414c51',
 textColor:'#edf0eb',mutedColor:'#aeb8b1',accentColor:'#b7a06b',backgroundImage:'',
 backgroundOpacity:100,overlayOpacity:0,panelOpacity:96,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,
 blur:0,radius:14,controlRadius:10,shadowOpacity:18
};
export const APPEARANCE_KEY='appearance.v2';
const LEGACY_APPEARANCE_KEY='appearance.violet';

export const THEMES:{id:string,name:string,description:string,value:Partial<Appearance>}[]=[
 {id:'graphite',name:'Графит',description:'Нейтральная тёмная тема',value:{canvasColor:DEFAULT.canvasColor,panelColor:DEFAULT.panelColor,surfaceColor:DEFAULT.surfaceColor,inputColor:DEFAULT.inputColor,borderColor:DEFAULT.borderColor,textColor:DEFAULT.textColor,mutedColor:DEFAULT.mutedColor,accentColor:DEFAULT.accentColor}},
 {id:'forest',name:'Хвоя',description:'Глубокий зелёный фон и мятный акцент',value:{canvasColor:'#12291c',panelColor:'#1a3727',surfaceColor:'#244534',inputColor:'#152f21',borderColor:'#3f6050',textColor:'#edf4eb',mutedColor:'#b6cbbb',accentColor:'#95d3a7'}},
 {id:'slate',name:'Полночь',description:'Синий фон и ледяной акцент',value:{canvasColor:'#101e31',panelColor:'#182b43',surfaceColor:'#203751',inputColor:'#13243b',borderColor:'#395471',textColor:'#edf4ff',mutedColor:'#b3c5df',accentColor:'#87bdf5'}},
 {id:'warm',name:'Бордо',description:'Тёмная винная тема с розовым акцентом',value:{canvasColor:'#2b151c',panelColor:'#3a2028',surfaceColor:'#4a2932',inputColor:'#321b23',borderColor:'#76515c',textColor:'#f8edf0',mutedColor:'#d4b8c0',accentColor:'#edb6c4'}},
 {id:'olive',name:'Горчица',description:'Тёмный охристый фон и лимонный акцент',value:{canvasColor:'#29260d',panelColor:'#363215',surfaceColor:'#433e1c',inputColor:'#302c11',borderColor:'#5e572b',textColor:'#f4f0db',mutedColor:'#ccc398',accentColor:'#e4d366'}},
 {id:'linen',name:'Лён',description:'Тёплая песочная тема без белого фона',value:{canvasColor:'#d8c8ab',panelColor:'#e6d8bd',surfaceColor:'#cbb997',inputColor:'#ede1ca',borderColor:'#a28b69',textColor:'#30291f',mutedColor:'#524532',accentColor:'#744721'}},
 {id:'sage',name:'Шалфей',description:'Светлая природная палитра с зелёным акцентом',value:{canvasColor:'#dfe6dc',panelColor:'#eaf0e7',surfaceColor:'#d4dfd1',inputColor:'#f2f5ef',borderColor:'#b0bcae',textColor:'#29332d',mutedColor:'#566258',accentColor:'#4e6d58'}},
 {id:'ocean',name:'Океан',description:'Глубокий сине-зелёный графит',value:{canvasColor:'#17282c',panelColor:'#20373c',surfaceColor:'#2b4449',inputColor:'#1a3035',borderColor:'#456064',textColor:'#e9f1ef',mutedColor:'#a9bfba',accentColor:'#75b7aa'}},
 {id:'terracotta',name:'Кирпич',description:'Тёплая терракота и абрикосовый акцент',value:{canvasColor:'#442518',panelColor:'#59301e',surfaceColor:'#70402a',inputColor:'#4d291b',borderColor:'#916957',textColor:'#fff1e5',mutedColor:'#ddc2b0',accentColor:'#ffc18a'}},
 {id:'mocca',name:'Мокко',description:'Кофейные оттенки и мягкий карамельный акцент',value:{canvasColor:'#29231f',panelColor:'#37302a',surfaceColor:'#453b33',inputColor:'#302821',borderColor:'#605247',textColor:'#f1e9df',mutedColor:'#c7b9aa',accentColor:'#d0a47b'}}
];

export const BACKGROUNDS=[
 {id:'none',name:'Без фона',css:''},
 {id:'carbon',name:'Графит',css:'linear-gradient(135deg,#171b1e,#20272a)'},
 {id:'forest',name:'Хвоя',css:'linear-gradient(135deg,#18241f,#26352d)'},
 {id:'stone',name:'Камень',css:'linear-gradient(135deg,#1d2225,#30383b)'}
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
 if(saved)return {...DEFAULT,...saved};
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
 }:{...DEFAULT,...legacy};
 setPreference(APPEARANCE_KEY,migrated);
 return migrated;
}
export function applyAppearance(a:Appearance){
 const root=document.documentElement;
 const vars:Record<string,string>={
  '--canvas':a.canvasColor,'--panel':rgba(a.panelColor,a.panelOpacity/100),'--surface':rgba(a.surfaceColor,a.surfaceOpacity/100),
  '--input':rgba(a.inputColor,a.inputOpacity/100),'--line':rgba(a.borderColor,a.borderOpacity/100),
  '--ink':a.textColor,'--muted':a.mutedColor,'--accent':a.accentColor,'--pink':a.accentColor,
  '--accent-strong':a.accentColor,'--accent-contrast':luminance(a.accentColor)>.18?'#20231f':'#f2f1eb',
  '--accent-soft':rgba(a.accentColor,.15),'--control-radius':a.controlRadius+'px','--radius':a.radius+'px',
  '--appearance-background-image':backgroundCss(a.backgroundImage),'--background-opacity':String(a.backgroundOpacity/100),
  '--background-overlay':String(a.overlayOpacity/100),'--panel-blur':a.blur+'px',
  '--shadow-opacity':String(a.shadowOpacity/100)
 };
 for(const [key,value] of Object.entries(vars))root.style.setProperty(key,value);
 root.style.colorScheme=luminance(a.canvasColor)<.45?'dark':'light';
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',a.canvasColor);
}
export function initializeAppearance(){applyAppearance(readAppearance())}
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
   const remote={...DEFAULT,...result.appearance};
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
    const remote={...DEFAULT,...result.appearance};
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
