import {useEffect,useState} from 'react';
import type {CSSProperties} from 'react';
import {readPreference,setPreference} from './domain';

type Appearance={
 canvasColor:string; panelColor:string; surfaceColor:string; inputColor:string; borderColor:string;
 textColor:string; mutedColor:string; accentColor:string; backgroundImage:string;
 backgroundOpacity:number; overlayOpacity:number; panelOpacity:number; surfaceOpacity:number;
 inputOpacity:number; borderOpacity:number; blur:number; radius:number; controlRadius:number; shadowOpacity:number;
};
const DEFAULT:Appearance={
 canvasColor:'#b6a18d',panelColor:'#f8efe4',surfaceColor:'#fff8ee',inputColor:'#fff9f1',borderColor:'#563b2a',
 textColor:'#2b211c',mutedColor:'#66554a',accentColor:'#e65d87',
 backgroundImage:'https://cdn.21st.dev/assets/mirror/ea/ea9270b3b7246283219ac52fa77a1213e9d1efb285d76348d3620609ba6cefa7.jpg',
 backgroundOpacity:52,overlayOpacity:12,panelOpacity:62,surfaceOpacity:68,inputOpacity:72,borderOpacity:17,
 blur:17,radius:20,controlRadius:12,shadowOpacity:13
};
const PRESETS:Record<string,Partial<Appearance>>={
 'Тёплое стекло':{},
 'Розовый':{canvasColor:'#c7a6a0',panelColor:'#fff0ee',surfaceColor:'#fff8f7',inputColor:'#fffafa',borderColor:'#8d5960',textColor:'#38252a',mutedColor:'#775c60',accentColor:'#d75f83',backgroundImage:'',backgroundOpacity:100,overlayOpacity:0,panelOpacity:76,surfaceOpacity:86,inputOpacity:92,blur:18,radius:22,controlRadius:13,shadowOpacity:12},
 'Графит':{canvasColor:'#20232a',panelColor:'#292d36',surfaceColor:'#343943',inputColor:'#242831',borderColor:'#9ba5b7',textColor:'#f2f1ed',mutedColor:'#b3b7c0',accentColor:'#ed7898',backgroundImage:'',backgroundOpacity:100,overlayOpacity:0,panelOpacity:96,surfaceOpacity:96,inputOpacity:96,borderOpacity:22,blur:14,radius:18,controlRadius:10,shadowOpacity:30},
 'Песок':{canvasColor:'#d6c5ad',panelColor:'#f4ead9',surfaceColor:'#fff8eb',inputColor:'#fffaf1',borderColor:'#806a53',textColor:'#35291f',mutedColor:'#766452',accentColor:'#9c5c3d',backgroundImage:'',backgroundOpacity:100,overlayOpacity:0,panelOpacity:84,surfaceOpacity:92,inputOpacity:95,borderOpacity:22,blur:10,radius:18,controlRadius:11,shadowOpacity:10}
};
function rgba(hex:string,alpha:number){const value=hex.replace('#','');const full=value.length===3?value.split('').map(x=>x+x).join(''):value;const n=parseInt(full,16);return `rgb(${(n>>16)&255} ${(n>>8)&255} ${n&255} / ${Math.max(0,Math.min(1,alpha))})`}
export function applyAppearance(a:Appearance){
 const root=document.documentElement;
 const vars:Record<string,string>={
  '--canvas':a.canvasColor,'--panel':rgba(a.panelColor,a.panelOpacity/100),'--surface':rgba(a.surfaceColor,a.surfaceOpacity/100),
  '--input':rgba(a.inputColor,a.inputOpacity/100),'--line':rgba(a.borderColor,a.borderOpacity/100),
  '--ink':a.textColor,'--muted':a.mutedColor,'--accent':a.accentColor,'--pink':a.accentColor,'--plum':a.accentColor,
  '--accent-soft':rgba(a.accentColor,.14),'--control-radius':a.controlRadius+'px','--radius':a.radius+'px',
  '--appearance-background-image':a.backgroundImage?`url("${a.backgroundImage.replace(/["\\\r\n]/g,'')}")`:'none',
  '--background-opacity':String(a.backgroundOpacity/100),'--background-overlay':String(a.overlayOpacity/100),
  '--panel-blur':a.blur+'px','--shadow-opacity':String(a.shadowOpacity/100),'--on-forest':a.textColor
 };
 for(const [key,value] of Object.entries(vars))root.style.setProperty(key,value);
}
export function initializeAppearance(){const saved=readPreference<Partial<Appearance>>('appearance',{});applyAppearance({...DEFAULT,...saved})}
function Range({label,value,min=0,max=100,unit='%',onChange}:{label:string,value:number,min?:number,max?:number,unit?:string,onChange:(v:number)=>void}){
 return <label className="appearance-range"><span>{label}<b>{value}{unit}</b></span><input type="range" min={min} max={max} value={value} onChange={e=>onChange(Number(e.target.value))}/></label>
}
export default function AppearanceEditor(){
 const [value,setValue]=useState<Appearance>(()=>({...DEFAULT,...readPreference<Partial<Appearance>>('appearance',{})}));
 useEffect(()=>{applyAppearance(value);setPreference('appearance',value)},[value]);
 const change=(key:keyof Appearance,next:Appearance[keyof Appearance])=>setValue(old=>({...old,[key]:next}));
 async function upload(file?:File){
  if(!file)return;
  if(!file.type.startsWith('image/'))return;
  if(file.size>8*1024*1024){alert('Изображение должно быть меньше 8 МБ.');return}
  try{
   const bitmap=await createImageBitmap(file),scale=Math.min(1,1800/Math.max(bitmap.width,bitmap.height));
   const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
   const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Не удалось обработать изображение.');
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
   const data=canvas.toDataURL('image/webp',.78);
   if(data.length>1_500_000)throw new Error('Файл слишком большой после обработки. Выбери изображение поменьше.');
   change('backgroundImage',data);
  }catch(e){alert((e as Error).message||'Не удалось загрузить изображение.')}
 }
 const previewStyle={
  backgroundColor:value.canvasColor,
  backgroundImage:value.backgroundImage?`linear-gradient(rgb(0 0 0 / ${value.overlayOpacity/100}),rgb(0 0 0 / ${value.overlayOpacity/100})),url("${value.backgroundImage.replace(/["\\\r\n]/g,'')}")`:undefined,
  color:value.textColor,
  borderRadius:value.radius
 } as CSSProperties;
 return <section className="panel appearance-editor">
  <div className="appearance-heading"><div><h2>Оформление интерфейса</h2><p className="hint">Изменения применяются сразу и сохраняются на этом устройстве.</p></div><button type="button" className="secondary mini" onClick={()=>setValue({...DEFAULT})}>Сбросить</button></div>
  <div className="appearance-presets">{Object.entries(PRESETS).map(([name,preset])=><button type="button" key={name} className={(Object.keys(preset).length?Object.entries(preset).every(([k,v])=>value[k as keyof Appearance]===v):Object.entries(DEFAULT).every(([k,v])=>value[k as keyof Appearance]===v))?'selected':''} onClick={()=>setValue({...DEFAULT,...preset})}>{name}</button>)}</div>
  <div className="appearance-layout">
   <div className="appearance-controls">
    <div className="appearance-group"><h3>Цвета</h3><div className="appearance-colors">
     {([
      ['canvasColor','Фон страницы'],['panelColor','Карточки'],['surfaceColor','Поверхности'],['inputColor','Поля ввода'],
      ['textColor','Основной текст'],['mutedColor','Вторичный текст'],['accentColor','Акцент'],['borderColor','Границы']
     ] as [keyof Appearance,string][]).map(([key,label])=><label className="appearance-color" key={key}><span>{label}</span><input type="color" value={value[key] as string} onChange={e=>change(key,e.target.value)}/></label>)}
    </div></div>
    <div className="appearance-group"><h3>Прозрачность</h3>
     <Range label="Фоновое изображение" value={value.backgroundOpacity} onChange={v=>change('backgroundOpacity',v)}/>
     <Range label="Затемнение фона" value={value.overlayOpacity} onChange={v=>change('overlayOpacity',v)}/>
     <Range label="Карточки" value={value.panelOpacity} onChange={v=>change('panelOpacity',v)}/>
     <Range label="Поверхности" value={value.surfaceOpacity} onChange={v=>change('surfaceOpacity',v)}/>
     <Range label="Поля ввода" value={value.inputOpacity} onChange={v=>change('inputOpacity',v)}/>
     <Range label="Границы" value={value.borderOpacity} onChange={v=>change('borderOpacity',v)}/>
    </div>
    <div className="appearance-group"><h3>Фон и форма</h3>
     <label className="appearance-text">Ссылка на фоновое изображение<input type="url" value={value.backgroundImage.startsWith('data:')?'':value.backgroundImage} placeholder="https://…" onChange={e=>change('backgroundImage',e.target.value)}/></label>
     <div className="appearance-upload-row"><label className="secondary appearance-upload">Загрузить изображение<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0])}/></label><button type="button" className="quiet" onClick={()=>change('backgroundImage','')}>Убрать фон</button></div>
     <Range label="Размытие стекла" value={value.blur} max={32} unit=" px" onChange={v=>change('blur',v)}/>
     <Range label="Скругление карточек" value={value.radius} min={8} max={32} unit=" px" onChange={v=>change('radius',v)}/>
     <Range label="Скругление кнопок" value={value.controlRadius} min={4} max={24} unit=" px" onChange={v=>change('controlRadius',v)}/>
     <Range label="Тени" value={value.shadowOpacity} onChange={v=>change('shadowOpacity',v)}/>
    </div>
   </div>
   <div className="appearance-preview-wrap"><h3>Предпросмотр</h3><div className="appearance-preview" style={previewStyle}>
    <div className="appearance-preview-nav"><img src="/logo.png" alt=""/> <b>platon.</b><span>Время　 Деньги</span></div>
    <div className="appearance-preview-card" style={{background:rgba(value.panelColor,value.panelOpacity/100),borderColor:rgba(value.borderColor,value.borderOpacity/100),borderRadius:value.radius,color:value.textColor}}>
     <small style={{color:value.mutedColor}}>Сегодня · сводка</small><strong>Рабочее время</strong><div className="appearance-preview-track"><i style={{background:value.accentColor,width:'68%'}}/></div><button style={{background:value.accentColor,borderRadius:value.controlRadius}}>Сохранить</button>
    </div>
   </div><p className="hint">Предпросмотр условный — реальные данные и расположение страниц не меняются.</p></div>
  </div>
 </section>;
}
