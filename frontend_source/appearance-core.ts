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
 {id:'asphalt',name:'Асфальт',description:'Холодный серый с янтарным акцентом',value:{canvasColor:'#181b1e',panelColor:'#252a2f',surfaceColor:'#323a40',inputColor:'#1c2125',borderColor:'#566169',textColor:'#f1f3f4',mutedColor:'#bac4ca',accentColor:'#f5bd65'}},
 {id:'ink',name:'Чернила',description:'Глубокий синий с голубым акцентом',value:{canvasColor:'#101d2f',panelColor:'#162941',surfaceColor:'#20364e',inputColor:'#132237',borderColor:'#466782',textColor:'#eaf5ff',mutedColor:'#b8d0e7',accentColor:'#8ed5ff'}},
 {id:'petrol',name:'Петроль',description:'Тёмная бирюза с аквамарином',value:{canvasColor:'#112628',panelColor:'#193537',surfaceColor:'#234347',inputColor:'#142e30',borderColor:'#46706e',textColor:'#e6f8f6',mutedColor:'#abd0ca',accentColor:'#89e4d3'}},
 {id:'pine',name:'Мох',description:'Хвойный зелёный с лаймовым акцентом',value:{canvasColor:'#142417',panelColor:'#203421',surfaceColor:'#2e432a',inputColor:'#192c1a',borderColor:'#4b6646',textColor:'#eff6e7',mutedColor:'#c3cfb6',accentColor:'#c8e782'}},
 {id:'copper',name:'Медь',description:'Рыжевато-коричневый с медным акцентом',value:{canvasColor:'#341e16',panelColor:'#46291d',surfaceColor:'#583626',inputColor:'#3b2319',borderColor:'#906454',textColor:'#fff1e8',mutedColor:'#e5c5b4',accentColor:'#ffbb82'}},
 {id:'plum',name:'Вишня',description:'Густой вишнёвый с розовым акцентом',value:{canvasColor:'#31171c',panelColor:'#441e26',surfaceColor:'#542b33',inputColor:'#381b21',borderColor:'#86505a',textColor:'#fff0ef',mutedColor:'#e0bcc1',accentColor:'#ffaeb8'}},
 {id:'espresso',name:'Эспрессо',description:'Тёмный кофейный с кремовым акцентом',value:{canvasColor:'#241b12',panelColor:'#362a1d',surfaceColor:'#453625',inputColor:'#2b2117',borderColor:'#79694c',textColor:'#f9f2e3',mutedColor:'#d4c7ab',accentColor:'#eed28d'}},
 {id:'mono',name:'Сажа',description:'Чёрно-серая монохромная палитра',value:{canvasColor:'#101011',panelColor:'#1d1e20',surfaceColor:'#292a2c',inputColor:'#161719',borderColor:'#515257',textColor:'#f5f5f3',mutedColor:'#c7c8cb',accentColor:'#dfdfdc'}},
 {id:'paper',name:'Бумага',description:'Тёплый светлый фон с коричневым акцентом',value:{canvasColor:'#e7d8bd',panelColor:'#f1e5ce',surfaceColor:'#ddccac',inputColor:'#f3e8d4',borderColor:'#a8997c',textColor:'#2f251a',mutedColor:'#554738',accentColor:'#67401c'}},
 {id:'fog',name:'Туман',description:'Холодный светло-серый с синим акцентом',value:{canvasColor:'#dde6e8',panelColor:'#ecf0ef',surfaceColor:'#d3dfe2',inputColor:'#eff3f3',borderColor:'#98aeb4',textColor:'#253338',mutedColor:'#40555c',accentColor:'#25556a'}}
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
