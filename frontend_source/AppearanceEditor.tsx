import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {readPreference,setPreference} from './domain';

type Appearance={
 canvasColor:string;panelColor:string;surfaceColor:string;inputColor:string;borderColor:string;
 textColor:string;mutedColor:string;accentColor:string;backgroundImage:string;
 backgroundOpacity:number;overlayOpacity:number;panelOpacity:number;surfaceOpacity:number;
 inputOpacity:number;borderOpacity:number;blur:number;radius:number;controlRadius:number;shadowOpacity:number;
};

const DEFAULT:Appearance={
 canvasColor:'#171b1e',panelColor:'#22282b',surfaceColor:'#2b3236',inputColor:'#1c2225',borderColor:'#414c51',
 textColor:'#edf0eb',mutedColor:'#aeb8b1',accentColor:'#b7a06b',backgroundImage:'',
 backgroundOpacity:100,overlayOpacity:0,panelOpacity:96,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,
 blur:0,radius:14,controlRadius:10,shadowOpacity:18
};
const APPEARANCE_KEY='appearance.v2';
const LEGACY_APPEARANCE_KEY='appearance.violet';

const THEMES:{id:string,name:string,description:string,value:Partial<Appearance>}[]=[
 {id:'graphite',name:'Графит',description:'Нейтральная тёмная тема',value:DEFAULT},
 {id:'forest',name:'Хвоя',description:'Спокойные зелёно-серые оттенки',value:{canvasColor:'#1b2722',panelColor:'#24342d',surfaceColor:'#2e4037',inputColor:'#1e2d26',borderColor:'#46594e',textColor:'#edf2eb',mutedColor:'#b8c6b8',accentColor:'#a6b58d',panelOpacity:100,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,blur:0,radius:14,controlRadius:10,shadowOpacity:18}},
 {id:'slate',name:'Сланец',description:'Холодный серо-зелёный тон',value:{canvasColor:'#1b2529',panelColor:'#253238',surfaceColor:'#2e3d43',inputColor:'#202c31',borderColor:'#46565c',textColor:'#eef2ef',mutedColor:'#b4c2c0',accentColor:'#83a8a0',panelOpacity:100,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,blur:0,radius:14,controlRadius:10,shadowOpacity:18}},
 {id:'warm',name:'Тёплый',description:'Графит с мягким янтарным акцентом',value:{canvasColor:'#26211d',panelColor:'#322b25',surfaceColor:'#3b332c',inputColor:'#28221d',borderColor:'#51463d',textColor:'#f2ece3',mutedColor:'#c5b8a8',accentColor:'#c28c69',panelOpacity:100,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,blur:0,radius:14,controlRadius:10,shadowOpacity:18}},
 {id:'olive',name:'Олива',description:'Приглушённые природные оттенки',value:{canvasColor:'#20251f',panelColor:'#2b3329',surfaceColor:'#364031',inputColor:'#252d23',borderColor:'#4b5744',textColor:'#eef0e8',mutedColor:'#b9c1ad',accentColor:'#b4aa78',panelOpacity:100,surfaceOpacity:100,inputOpacity:100,borderOpacity:72,blur:0,radius:14,controlRadius:10,shadowOpacity:18}}
];

const BACKGROUNDS=[
 {id:'none',name:'Без фона',css:''},
 {id:'carbon',name:'Графит',css:'linear-gradient(135deg,#171b1e,#20272a)'},
 {id:'forest',name:'Хвоя',css:'linear-gradient(135deg,#18241f,#26352d)'},
 {id:'stone',name:'Камень',css:'linear-gradient(135deg,#1d2225,#30383b)'}
];

function rgba(hex:string,alpha:number){
 const value=hex.replace('#','');
 const full=value.length===3?value.split('').map(x=>x+x).join(''):value;
 const n=parseInt(full,16);
 return 'rgb('+((n>>16)&255)+' '+((n>>8)&255)+' '+(n&255)+' / '+Math.max(0,Math.min(1,alpha))+')';
}
function backgroundCss(value:string){
 const v=String(value||'').trim();
 if(!v)return 'none';
 if(v.startsWith('data:')||/^https?:\/\//i.test(v))return 'url("'+v.replace(/["\\\r\n]/g,'')+'")';
 return v;
}
function luminance(hex:string){
 const value=hex.replace('#','');
 const full=value.length===3?value.split('').map(x=>x+x).join(''):value;
 const channels=[0,2,4].map(i=>parseInt(full.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2));
 return .2126*channels[0]+.7152*channels[1]+.0722*channels[2];
}
function readAppearance():Appearance{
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
let appearanceEdited=false;
async function compactAppearance(value:Appearance):Promise<Appearance>{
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
async function postAppearance(value:Appearance){
 const response=await fetch('/api/appearance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({appearance:value})});
 const result=await response.json().catch(()=>null);
 if(!response.ok||!result?.saved)throw new Error(result?.error||'Не удалось синхронизировать оформление.');
 return result as {revision:number,saved:boolean};
}
export function syncAppearanceOnStartup(){
 if(!startupAppearanceSync){
  const localAtStart=JSON.stringify(readAppearance());
  startupAppearanceSync=(async()=>{
   const response=await fetch('/api/appearance',{cache:'no-store'});
   const result=await response.json().catch(()=>null);
   if(!response.ok||!result)throw new Error(result?.error||'Не удалось получить оформление.');
   const revision=result.revision||0;
   if(result.appearance){
    const remote={...DEFAULT,...result.appearance};
    if(!appearanceEdited&&JSON.stringify(readAppearance())===localAtStart){
     setPreference(APPEARANCE_KEY,remote);applyAppearance(remote);
    }
    return {revision,appearance:remote};
   }
   if(!appearanceEdited){
    const local=await compactAppearance(readAppearance());
    const saved=await postAppearance(local);
    setPreference(APPEARANCE_KEY,local);applyAppearance(local);
    return {revision:saved.revision,appearance:local};
   }
   return {revision,appearance:null};
  })();
 }
 return startupAppearanceSync;
}
function Range({label,value,min=0,max=100,unit='%',onChange}:{label:string,value:number,min?:number,max?:number,unit?:string,onChange:(v:number)=>void}){
 return <label className="appearance-range"><span>{label}<b>{value}{unit}</b></span><input type="range" min={min} max={max} value={value} onChange={e=>onChange(Number(e.target.value))}/></label>
}
export default function AppearanceEditor(){
 const [value,setValue]=useState<Appearance>(()=>readAppearance());
 const [syncStatus,setSyncStatus]=useState('Синхронизация…');
 const revision=useRef(0),hydrated=useRef(false),pending=useRef(false),lastSaved=useRef(''),valueRef=useRef(value),saveQueue=useRef(Promise.resolve());
 useEffect(()=>{valueRef.current=value},[value]);
 async function saveRemote(snapshot:Appearance){
  const safe=await compactAppearance(snapshot);
  const result=await postAppearance(safe);
  revision.current=result.revision;
  lastSaved.current=JSON.stringify(safe);
  if(JSON.stringify(valueRef.current)===JSON.stringify(snapshot)){
   pending.current=false;
   if(JSON.stringify(safe)!==JSON.stringify(snapshot)){valueRef.current=safe;setValue(safe)}
  }
 }
 async function pullRemote(force=false){
  if(document.hidden||(pending.current&&!force))return;
  const result=force?await syncAppearanceOnStartup():await (async()=>{const response=await fetch('/api/appearance',{cache:'no-store'});const data=await response.json().catch(()=>null);if(!response.ok||!data)throw new Error(data?.error||'Не удалось получить оформление.');return data})();
  const incomingRevision=result.revision||0;
  const newer=incomingRevision>revision.current;
  revision.current=incomingRevision;
  if(result.appearance){
   const remote={...DEFAULT,...result.appearance};
   if(pending.current){
    lastSaved.current=JSON.stringify(remote);
    await saveRemote(valueRef.current);
   }else if(newer||!lastSaved.current){
    lastSaved.current=JSON.stringify(remote);
    setValue(remote);
   }
   setSyncStatus('Синхронизировано между устройствами');
  }else{
   lastSaved.current='';
   setSyncStatus('Сохраняю оформление в аккаунте…');
   await saveRemote(valueRef.current);
   setSyncStatus('Синхронизировано между устройствами');
  }
  hydrated.current=true;
 }
 useEffect(()=>{
  let alive=true;
  const initial=async()=>{
   try{await pullRemote(true)}
   catch(error){if(alive){hydrated.current=true;setSyncStatus('Нет связи · пока сохранено на этом устройстве')}}
  };
  void initial();
  const refresh=()=>{if(!document.hidden&&!pending.current)void pullRemote().catch(()=>setSyncStatus('Нет связи · показываю последнее сохранённое оформление'))};
  const timer=window.setInterval(refresh,45000);
  window.addEventListener('focus',refresh);
  document.addEventListener('visibilitychange',refresh);
  return()=>{alive=false;window.clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[]);
 useEffect(()=>{
  applyAppearance(value);setPreference(APPEARANCE_KEY,value);
  const snapshot=JSON.stringify(value);
  if(!hydrated.current||snapshot===lastSaved.current)return;
  pending.current=true;
  const timer=window.setTimeout(()=>{
   saveQueue.current=saveQueue.current.then(async()=>{
    if(snapshot!==JSON.stringify(valueRef.current))return;
    try{await saveRemote(value);setSyncStatus('Синхронизировано между устройствами')}
    catch(error){setSyncStatus('Не удалось синхронизировать · изменения сохранены локально');window.dispatchEvent(new CustomEvent('platon:notify',{detail:{message:(error as Error).message,type:'error'}}))}
   });
  },500);
  return()=>window.clearTimeout(timer);
 },[value]);
 const updateValue=(next:Appearance|((current:Appearance)=>Appearance))=>{appearanceEdited=true;pending.current=true;setValue(next)};
 const change=(key:keyof Appearance,next:Appearance[keyof Appearance])=>updateValue(oldValue=>({...oldValue,[key]:next}));
 async function upload(file?:File){
  if(!file)return;
  if(!file.type.startsWith('image/'))return;
  if(file.size>8*1024*1024){alert('Изображение должно быть меньше 8 МБ.');return}
  try{
   const bitmap=await createImageBitmap(file);
   const canvas=document.createElement('canvas');
   const ctx=canvas.getContext('2d');
   if(!ctx)throw new Error('Не удалось обработать изображение.');
   let data='';
   for(const edge of [1400,1100,900,720]){
    const scale=Math.min(1,edge/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of [.68,.54,.42]){
     data=canvas.toDataURL('image/webp',quality);
     if(data.length<=90_000)break;
    }
    if(data.length<=90_000)break;
   }
   bitmap.close();
   if(data.length>90_000)throw new Error('Не удалось сжать фон до размера для синхронизации. Выбери изображение попроще.');
   change('backgroundImage',data);
  }catch(e){alert((e as Error).message||'Не удалось загрузить изображение.')}
 }
 const activeTheme=THEMES.find(theme=>Object.entries(theme.value).every(([key,v])=>value[key as keyof Appearance]===v))?.id;
 const activeBackground=BACKGROUNDS.find(background=>value.backgroundImage===background.css)?.id;
 const previewStyle={backgroundColor:value.canvasColor,backgroundImage:backgroundCss(value.backgroundImage),backgroundSize:'cover',color:value.textColor,borderRadius:value.radius} as CSSProperties;
 return <section className="panel appearance-editor">
  <header className="appearance-heading">
   <div><h2>Оформление</h2><p className="hint">Изменения применяются сразу и синхронизируются между ПК и телефоном.</p><small className="appearance-sync-status" role="status">{syncStatus}</small></div>
   <button type="button" className="secondary mini" onClick={()=>updateValue({...DEFAULT})}>Сбросить</button>
  </header>
  <div className="appearance-section-title"><div><b>Тема</b><span>Пять спокойных цветовых схем</span></div></div>
  <div className="appearance-theme-grid">{THEMES.map(theme=><button type="button" key={theme.id} className={activeTheme===theme.id?'appearance-theme selected':'appearance-theme'} aria-pressed={activeTheme===theme.id} onClick={()=>updateValue({...value,...theme.value})}><span className="appearance-theme-swatches">{[theme.value.canvasColor,theme.value.panelColor,theme.value.accentColor,theme.value.textColor].map((color,i)=><i key={i} style={{background:color}}/>)}</span><b>{theme.name}</b><small>{theme.description}</small></button>)}</div>
  <div className="appearance-section-title"><div><b>Фон</b><span>Ненавязчивый фон без декоративного шума</span></div></div>
  <div className="appearance-background-grid">{BACKGROUNDS.map(background=><button type="button" key={background.id} className={activeBackground===background.id?'appearance-background selected':'appearance-background'} aria-pressed={activeBackground===background.id} onClick={()=>change('backgroundImage',background.css)}><span style={{background:background.css||value.canvasColor}}/><b>{background.name}</b></button>)}</div>
  <div className="appearance-layout">
   <div className="appearance-controls">
    <details className="appearance-advanced">
     <summary>Дополнительные настройки</summary>
     <div className="appearance-group"><h3>Цвета</h3><div className="appearance-colors">{([
      ['canvasColor','Фон приложения'],['panelColor','Карточки'],['surfaceColor','Внутренние поверхности'],['inputColor','Поля ввода'],
      ['textColor','Основной текст'],['mutedColor','Вторичный текст'],['accentColor','Акцент'],['borderColor','Границы']
     ] as [keyof Appearance,string][]).map(([key,label])=><label className="appearance-color" key={key}><span>{label}</span><input type="color" value={value[key] as string} onChange={e=>change(key,e.target.value)}/></label>)}</div></div>
     <div className="appearance-group"><h3>Контраст и плотность</h3><Range label="Фон" value={value.backgroundOpacity} onChange={v=>change('backgroundOpacity',v)}/><Range label="Затемнение фона" value={value.overlayOpacity} onChange={v=>change('overlayOpacity',v)}/><Range label="Карточки" value={value.panelOpacity} onChange={v=>change('panelOpacity',v)}/><Range label="Поверхности" value={value.surfaceOpacity} onChange={v=>change('surfaceOpacity',v)}/><Range label="Поля ввода" value={value.inputOpacity} onChange={v=>change('inputOpacity',v)}/><Range label="Границы" value={value.borderOpacity} onChange={v=>change('borderOpacity',v)}/><Range label="Скругление карточек" value={value.radius} min={8} max={24} unit=" px" onChange={v=>change('radius',v)}/><Range label="Скругление кнопок" value={value.controlRadius} min={6} max={16} unit=" px" onChange={v=>change('controlRadius',v)}/><Range label="Тени" value={value.shadowOpacity} onChange={v=>change('shadowOpacity',v)}/></div>
    </details>
    <div className="appearance-group"><h3>Свой фон</h3><label className="appearance-text">Ссылка на изображение<input type="url" value={value.backgroundImage.startsWith('data:')||value.backgroundImage.startsWith('linear-gradient')?'':value.backgroundImage} placeholder="https://…" onChange={e=>change('backgroundImage',e.target.value)}/></label><div className="appearance-upload-row"><label className="secondary appearance-upload">Загрузить изображение<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0])}/></label><button type="button" className="quiet" onClick={()=>change('backgroundImage','')}>Убрать фон</button></div></div>
   </div>
   <aside className="appearance-preview-wrap"><div className="appearance-preview-heading"><h3>Предпросмотр</h3><span>Обновляется сразу</span></div><div className="appearance-preview" style={previewStyle}><div className="appearance-preview-nav"><span className="appearance-preview-mark">p<span>.</span></span><b>platon.</b><span>Время · Деньги · Покупки</span></div><div className="appearance-preview-card" style={{background:rgba(value.panelColor,value.panelOpacity/100),borderColor:rgba(value.borderColor,value.borderOpacity/100),borderRadius:value.radius,color:value.textColor}}><small style={{color:value.mutedColor}}>Сводка</small><strong>Рабочее время</strong><div className="appearance-preview-track"><i style={{background:value.accentColor,width:'68%'}}/></div><span className="appearance-preview-action" style={{background:value.accentColor,color:luminance(value.accentColor)>.18?'#20231f':'#f2f1eb',borderRadius:value.controlRadius}}>Сохранить</span></div><div className="appearance-preview-card secondary-preview" style={{background:rgba(value.surfaceColor,value.surfaceOpacity/100),borderColor:rgba(value.borderColor,value.borderOpacity/100),borderRadius:value.radius,color:value.textColor}}><small style={{color:value.mutedColor}}>Расходы</small><strong>— BYN</strong></div></div><p className="hint">Настройки применяются одинаково к разделам приложения и списку покупок.</p></aside>
  </div>
 </section>;
}
