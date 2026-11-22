export const accents = [
 {id:'orange', title:'Терракотовый', color:'#ed632b'},
 {id:'blue', title:'Синий', color:'#244dc2'},
 {id:'violet', title:'Фиолетовый', color:'#7147c0'},
 {id:'teal', title:'Бирюзовый', color:'#087b7e'},
 {id:'green', title:'Зелёный', color:'#297452'},
 {id:'rose', title:'Розовый кварц', color:'#ff9ad4'},
 {id:'pink', title:'Розовый', color:'#ba4082'},
 {id:'amber', title:'Янтарный', color:'#a3600a'},
] as const;

export type ThemeMode = 'light' | 'dark' | 'system';
export type Appearance = {
 mode:ThemeMode;
 accent:typeof accents[number]['id'] | 'custom';
 custom:string;
 density:'compact'|'comfortable'|'spacious';
 corners:'square'|'soft'|'rounded';
 navigation:'full'|'compact';
 motion:'full'|'reduced';
 font:'system'|'serif'|'mono';
 textSize:'normal'|'large';
 fontSize:number;
 width:'standard'|'narrow'|'wide';
 spacing:number;
 shadow:'none'|'soft'|'elevated';
 cardBorder:'none'|'subtle'|'visible';
};

export const appearanceKey = 'platon.appearance.v1';
export const defaultAppearance:Appearance = {
 mode:'light',accent:'orange',custom:accents[0].color,
 density:'comfortable',corners:'soft',navigation:'full',motion:'full',font:'system',textSize:'normal',fontSize:14,width:'standard',
 spacing:16,shadow:'soft',cardBorder:'subtle',
};

export function isColor(value:unknown):value is string {
 return typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value);
}

export const minFontSize=12;
export const maxFontSize=20;

export function readAppearance():Appearance {
 try {
  const saved=JSON.parse(localStorage.getItem(appearanceKey) ?? 'null');
  const mode = saved?.mode==='dark' || saved?.mode==='system' ? saved.mode : 'light';
  const preset=accents.find(item=>item.id===saved?.accent);
  const custom=isColor(saved?.custom)?saved.custom.toLowerCase():defaultAppearance.custom;
  const fontSize=Number.isInteger(saved?.fontSize)?Math.min(maxFontSize,Math.max(minFontSize,saved.fontSize)):saved?.textSize==='large'?17:14;
  return {
   mode,accent:saved?.accent==='custom'&&isColor(saved.custom)?'custom':preset?.id??defaultAppearance.accent,custom,
   density:['compact','comfortable','spacious'].includes(saved?.density)?saved.density:'comfortable',
   corners:['square','soft','rounded'].includes(saved?.corners)?saved.corners:'soft',
   navigation:saved?.navigation==='compact'?'compact':'full',
   motion:saved?.motion==='reduced'?'reduced':'full',
   font:saved?.font==='serif'||saved?.font==='mono'?saved.font:'system',
   textSize:fontSize>=16?'large':'normal',fontSize,
   width:saved?.width==='narrow'||saved?.width==='wide'?saved.width:'standard',
   spacing:Number.isInteger(saved?.spacing)?[4,8,12,16,24,40,56,88,128].reduce((best,n)=>Math.abs(n-saved.spacing)<Math.abs(best-saved.spacing)?n:best,16):saved?.density==='compact'?12:saved?.density==='spacious'?24:defaultAppearance.spacing,
   shadow:saved?.shadow==='none'||saved?.shadow==='elevated'?saved.shadow:'soft',
   cardBorder:saved?.cardBorder==='none'||saved?.cardBorder==='visible'?saved.cardBorder:'subtle',
  };
 } catch {
  return defaultAppearance;
 }
}

function channels(hex:string):number[] {
 return [1,3,5].map(offset=>Number.parseInt(hex.slice(offset,offset+2),16));
}

function luminance(hex:string) {
 return channels(hex).map(channel=>{
  const value=channel/255;
  return value<=.04045?value/12.92:((value+.055)/1.055)**2.4;
 }).reduce((sum,value,i)=>sum+value*[.2126,.7152,.0722][i],0);
}

function mix(base:string, tint:string, fraction:number) {
 const target=channels(tint);
 return '#'+channels(base).map((channel,i)=>Math.round(channel+(target[i]-channel)*fraction).toString(16).padStart(2,'0')).join('');
}

function contrast(a:string,b:string) {
 const l1=luminance(a),l2=luminance(b);
 return (Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
}

function readableAccent(base:string, background:string, dark:boolean) {
 const target=dark?'#ffffff':'#000000';
 for(let step=0;step<20;step++) {
  const candidate=mix(base,target,step/20);
  if(contrast(candidate,background)>=4.5)return candidate;
 }
 return target;
}

const systemTheme = '(prefers-color-scheme: dark)';

function applyAppearance(settings:Appearance) {
 const root=document.documentElement;
 const dark=settings.mode==='dark'||settings.mode==='system'&&matchMedia(systemTheme).matches;
 const choice=settings.accent==='custom'?settings.custom:accents.find(item=>item.id===settings.accent)?.color??defaultAppearance.custom;
 const ink=contrast(choice,'#ffffff')>=contrast(choice,'#000000')?'#ffffff':'#000000';
 root.dataset.theme=dark?'dark':'light';
 root.dataset.density=settings.density;
 root.dataset.corners=settings.corners;
 root.dataset.navigation=settings.navigation;
 root.dataset.motion=settings.motion;
 root.dataset.font=settings.font;
 root.dataset.textSize=settings.textSize;
 root.dataset.contentWidth=settings.width;
 root.dataset.shadow=settings.shadow;
 root.dataset.cardBorder=settings.cardBorder;
 const typeScale=1+(Math.min(20,Math.max(12,settings.fontSize))-14)*.025;
 root.style.setProperty('--type-scale',String(typeScale));
 root.style.setProperty('--ui-label','var(--type-secondary-size)');
 root.style.setProperty('--ui-control','var(--type-body-size)');
 root.style.setProperty('--text-size','var(--type-body-size)');
 root.style.setProperty('--action',choice);
 root.style.setProperty('--action-ink',ink);
 root.style.setProperty('--action-hover',mix(choice,ink==='#ffffff'?'#000000':'#ffffff',.14));
 root.style.setProperty('--accent','var(--text-secondary)');
 const spacingScale=[4,8,12,16,24,32];
 const spacing=spacingScale.reduce((best,value)=>Math.abs(value-settings.spacing)<Math.abs(best-settings.spacing)?value:best,16);
 root.style.setProperty('--gap',(spacing/16)+'rem');
 root.style.setProperty('--card-pad',(spacing/16)+'rem');
 root.style.setProperty('--radius',settings.corners==='square'?'var(--radius-control)':'var(--radius-card)');
 root.style.setProperty('--control-radius','var(--radius-control)');
 document.querySelector('meta[name="theme-color"]')?.setAttribute('content',dark?'#111b29':'#f2f4f7');
}

export function saveAppearance(settings:Appearance) {
 applyAppearance(settings);
 try {
  localStorage.setItem(appearanceKey,JSON.stringify(settings));
  window.dispatchEvent(new Event('platon-appearance-change'));
 } catch {
  return false;
 }
 return true;
}

export function startAppearance() {
 const root=document.documentElement;
 if(root.dataset.appearanceReady)return;
 root.dataset.appearanceReady='true';
 const refresh=()=>applyAppearance(readAppearance());
 const query=matchMedia(systemTheme);
 if(query.addEventListener)query.addEventListener('change',refresh);
 else query.addListener(refresh);
 window.addEventListener('storage',event=>{if(event.key===appearanceKey||event.key===null)refresh()});
 refresh();
}
