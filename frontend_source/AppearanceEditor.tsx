import {useEffect,useState} from 'react';
import type {CSSProperties} from 'react';
import {readPreference,setPreference} from './domain';

type Appearance={
 canvasColor:string;panelColor:string;surfaceColor:string;inputColor:string;borderColor:string;
 textColor:string;mutedColor:string;accentColor:string;backgroundImage:string;
 backgroundOpacity:number;overlayOpacity:number;panelOpacity:number;surfaceOpacity:number;
 inputOpacity:number;borderOpacity:number;blur:number;radius:number;controlRadius:number;shadowOpacity:number;
};

const BACKGROUNDS=[
 {id:'dunes',name:'Песчаные дюны',css:'radial-gradient(ellipse at 18% 18%,#e9c8a5 0%,transparent 42%),radial-gradient(ellipse at 82% 78%,#9f7357 0%,transparent 48%),linear-gradient(135deg,#c9aa8b,#786452)'},
 {id:'forest',name:'Лес',css:'radial-gradient(ellipse at 18% 20%,#66816a 0%,transparent 44%),radial-gradient(ellipse at 82% 80%,#243e35 0%,transparent 52%),linear-gradient(135deg,#405d4b,#182c28)'},
 {id:'coast',name:'Морской берег',css:'radial-gradient(ellipse at 18% 15%,#a8c6c5 0%,transparent 45%),radial-gradient(ellipse at 80% 85%,#4d7f83 0%,transparent 48%),linear-gradient(135deg,#719b9d,#294e5b)'},
 {id:'clay',name:'Терракота',css:'radial-gradient(ellipse at 20% 20%,#e7a17e 0%,transparent 43%),radial-gradient(ellipse at 80% 80%,#8d493b 0%,transparent 50%),linear-gradient(135deg,#bd735b,#57352f)'},
 {id:'stone',name:'Камень',css:'radial-gradient(ellipse at 18% 18%,#9ba4a2 0%,transparent 42%),radial-gradient(ellipse at 85% 85%,#424b4d 0%,transparent 50%),linear-gradient(135deg,#737d7c,#303638)'},
 {id:'olive',name:'Олива',css:'radial-gradient(ellipse at 18% 18%,#a5a477 0%,transparent 42%),radial-gradient(ellipse at 82% 82%,#536044 0%,transparent 48%),linear-gradient(135deg,#85845f,#353d31)'},
 {id:'dawn',name:'Рассвет',css:'radial-gradient(ellipse at 20% 20%,#edc49b 0%,transparent 42%),radial-gradient(ellipse at 80% 80%,#b66c57 0%,transparent 48%),linear-gradient(135deg,#d5a17c,#73545a)'},
 {id:'ice',name:'Север',css:'radial-gradient(ellipse at 20% 18%,#b7d0cc 0%,transparent 42%),radial-gradient(ellipse at 82% 82%,#52777b 0%,transparent 50%),linear-gradient(135deg,#8eaaa7,#354e59)'},
 {id:'carbon',name:'Графит',css:'radial-gradient(ellipse at 20% 20%,#646b70 0%,transparent 43%),radial-gradient(ellipse at 80% 80%,#252b30 0%,transparent 50%),linear-gradient(135deg,#454c51,#171c20)'},
 {id:'meadow',name:'Луг',css:'radial-gradient(ellipse at 18% 18%,#b6bd8b 0%,transparent 42%),radial-gradient(ellipse at 82% 82%,#647e63 0%,transparent 50%),linear-gradient(135deg,#879a78,#394f48)'}
];

const DEFAULT:Appearance={
 canvasColor:'#0a0b0f',panelColor:'#131622',surfaceColor:'#1b1f30',inputColor:'#131622',borderColor:'#2a3046',
 textColor:'#f4f5fa',mutedColor:'#9ba3bc',accentColor:'#8b5cf6',
 backgroundImage:'radial-gradient(ellipse 68% 42% at 14% -4%,rgb(139 92 246 / 20%),transparent 70%),radial-gradient(ellipse 52% 38% at 90% 10%,rgb(167 139 250 / 12%),transparent 72%)',
 backgroundOpacity:100,overlayOpacity:0,panelOpacity:68,surfaceOpacity:88,inputOpacity:100,borderOpacity:100,
 blur:20,radius:24,controlRadius:12,shadowOpacity:46
};
const APPEARANCE_KEY='appearance.violet';

const THEMES:{id:string,name:string,description:string,value:Partial<Appearance>}[]=[
 {id:'violet',name:'Violet',description:'Тёмное стекло и фиолетовый акцент',value:DEFAULT},
 {id:'warm',name:'Тёплое стекло',description:'Песочные поверхности и терракотовый акцент',value:{canvasColor:'#b6a18d',panelColor:'#faf2e8',surfaceColor:'#fff9f3',inputColor:'#fffaf5',borderColor:'#4a3121',textColor:'#25201e',mutedColor:'#423731',accentColor:'#a43c27',panelOpacity:78,surfaceOpacity:86,inputOpacity:94,borderOpacity:24,blur:16,radius:20,controlRadius:12,shadowOpacity:16}},
 {id:'graphite',name:'Графит',description:'Тёмный нейтральный интерфейс',value:{canvasColor:'#252a2e',panelColor:'#30373b',surfaceColor:'#394247',inputColor:'#252d31',borderColor:'#899397',textColor:'#f0eee8',mutedColor:'#b5bfbe',accentColor:'#e2a16e',panelOpacity:96,surfaceOpacity:96,inputOpacity:96,borderOpacity:24,blur:14,radius:18,controlRadius:10,shadowOpacity:30}},
 {id:'forest',name:'Хвойный лес',description:'Глубокий зелёный и мягкий шалфей',value:{canvasColor:'#24372f',panelColor:'#30463b',surfaceColor:'#3a5145',inputColor:'#263b32',borderColor:'#829889',textColor:'#eff2e9',mutedColor:'#b5c5b8',accentColor:'#d2b879',panelOpacity:96,surfaceOpacity:96,inputOpacity:96,borderOpacity:25,blur:14,radius:18,controlRadius:10,shadowOpacity:28}},
 {id:'ocean',name:'Океан',description:'Холодные сине-серые оттенки',value:{canvasColor:'#344b55',panelColor:'#405c66',surfaceColor:'#4b6871',inputColor:'#304852',borderColor:'#9ab4b8',textColor:'#f0f4f1',mutedColor:'#c0d0cf',accentColor:'#e2a477',panelOpacity:96,surfaceOpacity:96,inputOpacity:96,borderOpacity:25,blur:15,radius:20,controlRadius:11,shadowOpacity:26}},
 {id:'terracotta',name:'Терракота',description:'Тёплая глина и сливочный текст',value:{canvasColor:'#b8755f',panelColor:'#f0d8c8',surfaceColor:'#f8e8dc',inputColor:'#f3dfd2',borderColor:'#9b6655',textColor:'#402a25',mutedColor:'#805e53',accentColor:'#9c493d',panelOpacity:90,surfaceOpacity:96,inputOpacity:98,borderOpacity:26,blur:12,radius:18,controlRadius:10,shadowOpacity:18}},
 {id:'olive',name:'Олива',description:'Спокойные природные оттенки',value:{canvasColor:'#777b5b',panelColor:'#e4e2ce',surfaceColor:'#f0eedc',inputColor:'#e8e6d4',borderColor:'#85876a',textColor:'#34382a',mutedColor:'#6d705d',accentColor:'#8c6441',panelOpacity:88,surfaceOpacity:96,inputOpacity:98,borderOpacity:25,blur:12,radius:18,controlRadius:10,shadowOpacity:18}},
 {id:'rose',name:'Пудровый',description:'Приглушённый розовый без яркости',value:{canvasColor:'#a98283',panelColor:'#ead9d7',surfaceColor:'#f4e7e4',inputColor:'#eddfdd',borderColor:'#a77f80',textColor:'#3d2d31',mutedColor:'#806a6d',accentColor:'#b85f79',panelOpacity:90,surfaceOpacity:96,inputOpacity:98,borderOpacity:24,blur:16,radius:22,controlRadius:13,shadowOpacity:16}},
 {id:'slate',name:'Сланец',description:'Строгий серо-голубой минимализм',value:{canvasColor:'#69777b',panelColor:'#dce3e1',surfaceColor:'#e8edeb',inputColor:'#dfe7e5',borderColor:'#89999a',textColor:'#283538',mutedColor:'#657477',accentColor:'#3d7777',panelOpacity:92,surfaceOpacity:98,inputOpacity:99,borderOpacity:26,blur:12,radius:16,controlRadius:9,shadowOpacity:20}},
 {id:'cream',name:'Кремовый',description:'Светлый, но не белый интерфейс',value:{canvasColor:'#c6b99f',panelColor:'#eee4d2',surfaceColor:'#f6eddf',inputColor:'#eee5d7',borderColor:'#a8997f',textColor:'#393126',mutedColor:'#776d5d',accentColor:'#8d7550',panelOpacity:94,surfaceOpacity:98,inputOpacity:99,borderOpacity:26,blur:10,radius:16,controlRadius:9,shadowOpacity:12}},
 {id:'mint',name:'Мята',description:'Сдержанный зелёно-бирюзовый',value:{canvasColor:'#6d9388',panelColor:'#d7e6dc',surfaceColor:'#e5eee5',inputColor:'#dce9df',borderColor:'#86a89a',textColor:'#263a34',mutedColor:'#607a70',accentColor:'#347e70',panelOpacity:92,surfaceOpacity:98,inputOpacity:99,borderOpacity:25,blur:14,radius:20,controlRadius:11,shadowOpacity:17}}
];

function rgba(hex:string,alpha:number){const value=hex.replace('#','');const full=value.length===3?value.split('').map(x=>x+x).join(''):value;const n=parseInt(full,16);return `rgb(${(n>>16)&255} ${(n>>8)&255} ${n&255} / ${Math.max(0,Math.min(1,alpha))})`}
function backgroundCss(value:string){const v=String(value||'').trim();if(!v)return 'none';if(v.startsWith('data:')||/^https?:\/\//i.test(v))return `url("${v.replace(/["\\\r\n]/g,'')}")`;return v}
export function applyAppearance(a:Appearance){
 const root=document.documentElement;
 const vars:Record<string,string>={
  '--canvas':a.canvasColor,'--panel':rgba(a.panelColor,a.panelOpacity/100),'--surface':rgba(a.surfaceColor,a.surfaceOpacity/100),
  '--input':rgba(a.inputColor,a.inputOpacity/100),'--line':rgba(a.borderColor,a.borderOpacity/100),
  '--ink':a.textColor,'--muted':a.mutedColor,'--accent':a.accentColor,'--pink':a.accentColor,
  '--accent-soft':rgba(a.accentColor,.14),'--control-radius':a.controlRadius+'px','--radius':a.radius+'px',
  '--appearance-background-image':backgroundCss(a.backgroundImage),'--background-opacity':String(a.backgroundOpacity/100),
  '--background-overlay':String(a.overlayOpacity/100),'--panel-blur':a.blur+'px',
  '--shadow-opacity':String(a.shadowOpacity/100),'--on-forest':a.textColor
 };
 for(const [key,value] of Object.entries(vars))root.style.setProperty(key,value);
 root.style.colorScheme=parseInt(a.textColor.slice(1),16)>0x808080?'dark':'light';
 document.querySelector('meta[name=theme-color]')?.setAttribute('content',a.canvasColor);
}
export function initializeAppearance(){const saved=readPreference<Partial<Appearance>>(APPEARANCE_KEY,{});applyAppearance({...DEFAULT,...saved})}
function Range({label,value,min=0,max=100,unit='%',onChange}:{label:string,value:number,min?:number,max?:number,unit?:string,onChange:(v:number)=>void}){
 return <label className="appearance-range"><span>{label}<b>{value}{unit}</b></span><input type="range" min={min} max={max} value={value} onChange={e=>onChange(Number(e.target.value))}/></label>
}
export default function AppearanceEditor(){
 const [previousAppearance]=useState(()=>readPreference<Partial<Appearance>|null>('appearance',null));
 const [value,setValue]=useState<Appearance>(()=>({...DEFAULT,...readPreference<Partial<Appearance>>(APPEARANCE_KEY,{})}));
 useEffect(()=>{applyAppearance(value);setPreference(APPEARANCE_KEY,value)},[value]);
 const change=(key:keyof Appearance,next:Appearance[keyof Appearance])=>setValue(old=>({...old,[key]:next}));
 async function upload(file?:File){
  if(!file)return;if(!file.type.startsWith('image/'))return;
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
 const activeTheme=THEMES.find(theme=>Object.entries(theme.value).every(([key,v])=>value[key as keyof Appearance]===v))?.id;
 const activeBackground=BACKGROUNDS.find(background=>value.backgroundImage===background.css)?.id;
 const previewStyle={backgroundColor:value.canvasColor,backgroundImage:`linear-gradient(rgb(0 0 0 / ${value.overlayOpacity/100}),rgb(0 0 0 / ${value.overlayOpacity/100})),${backgroundCss(value.backgroundImage)}`,backgroundSize:'cover',color:value.textColor,borderRadius:value.radius} as CSSProperties;
 return <section className="panel appearance-editor">
  <header className="appearance-heading"><div><h2>Оформление</h2><p className="hint">Один стиль для разделов «Время», «Деньги» и «Покупки». Сохраняется автоматически.</p></div><div className="appearance-upload-row">{previousAppearance&&<button type="button" className="secondary mini" onClick={()=>setValue({...DEFAULT,...previousAppearance})}>Прежняя тема</button>}<button type="button" className="secondary mini" onClick={()=>setValue({...DEFAULT})}>Сбросить</button></div></header>
  <div className="appearance-section-title"><div><b>Темы интерфейса</b><span>11 готовых цветовых сочетаний</span></div></div>
  <div className="appearance-theme-grid">{THEMES.map(theme=><button type="button" key={theme.id} className={activeTheme===theme.id?'appearance-theme selected':'appearance-theme'} aria-pressed={activeTheme===theme.id} onClick={()=>setValue(old=>({...old,...theme.value}))}><span className="appearance-theme-swatches">{[theme.value.canvasColor,theme.value.panelColor,theme.value.accentColor,theme.value.textColor].map((color,i)=><i key={i} style={{background:color}}/>)}</span><b>{theme.name}</b><small>{theme.description}</small></button>)}</div>
  <div className="appearance-section-title"><div><b>Фоны</b><span>10 вариантов, не зависят от выбранной темы</span></div></div>
  <div className="appearance-background-grid">{BACKGROUNDS.map(background=><button type="button" key={background.id} className={activeBackground===background.id?'appearance-background selected':'appearance-background'} aria-pressed={activeBackground===background.id} onClick={()=>change('backgroundImage',background.css)}><span style={{backgroundImage:background.css}}/><b>{background.name}</b></button>)}</div>
  <div className="appearance-layout">
   <div className="appearance-controls">
    <details className="appearance-advanced"><summary>Тонкая настройка</summary>
     <div className="appearance-group"><h3>Цвета</h3><div className="appearance-colors">{([
      ['canvasColor','Цвет подложки'],['panelColor','Карточки'],['surfaceColor','Поверхности'],['inputColor','Поля ввода'],
      ['textColor','Основной текст'],['mutedColor','Вторичный текст'],['accentColor','Акцент'],['borderColor','Границы']
     ] as [keyof Appearance,string][]).map(([key,label])=><label className="appearance-color" key={key}><span>{label}</span><input type="color" value={value[key] as string} onChange={e=>change(key,e.target.value)}/></label>)}</div></div>
     <div className="appearance-group"><h3>Прозрачность</h3><Range label="Фон" value={value.backgroundOpacity} onChange={v=>change('backgroundOpacity',v)}/><Range label="Затемнение" value={value.overlayOpacity} onChange={v=>change('overlayOpacity',v)}/><Range label="Карточки" value={value.panelOpacity} onChange={v=>change('panelOpacity',v)}/><Range label="Поверхности" value={value.surfaceOpacity} onChange={v=>change('surfaceOpacity',v)}/><Range label="Поля ввода" value={value.inputOpacity} onChange={v=>change('inputOpacity',v)}/><Range label="Границы" value={value.borderOpacity} onChange={v=>change('borderOpacity',v)}/></div>
     <div className="appearance-group"><h3>Форма и глубина</h3><Range label="Размытие стекла" value={value.blur} max={32} unit=" px" onChange={v=>change('blur',v)}/><Range label="Скругление карточек" value={value.radius} min={8} max={32} unit=" px" onChange={v=>change('radius',v)}/><Range label="Скругление кнопок" value={value.controlRadius} min={4} max={24} unit=" px" onChange={v=>change('controlRadius',v)}/><Range label="Тени" value={value.shadowOpacity} onChange={v=>change('shadowOpacity',v)}/></div>
    </details>
    <div className="appearance-group"><h3>Собственный фон</h3><label className="appearance-text">Ссылка на изображение<input type="url" value={value.backgroundImage.startsWith('data:')||value.backgroundImage.startsWith('radial-gradient')||value.backgroundImage.startsWith('linear-gradient')?'':value.backgroundImage} placeholder="https://…" onChange={e=>change('backgroundImage',e.target.value)}/></label><div className="appearance-upload-row"><label className="secondary appearance-upload">Загрузить изображение<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0])}/></label><button type="button" className="quiet" onClick={()=>change('backgroundImage','')}>Убрать фон</button></div></div>
   </div>
   <aside className="appearance-preview-wrap"><div className="appearance-preview-heading"><h3>Предпросмотр</h3><span>Обновляется сразу</span></div><div className="appearance-preview" style={previewStyle}><div className="appearance-preview-nav"><span className="appearance-preview-mark">p<span>.</span></span><b>platon.</b><span>Время　Деньги　Покупки</span></div><div className="appearance-preview-card" style={{background:rgba(value.panelColor,value.panelOpacity/100),borderColor:rgba(value.borderColor,value.borderOpacity/100),borderRadius:value.radius,color:value.textColor}}><small style={{color:value.mutedColor}}>Сегодня · сводка</small><strong>Рабочее время</strong><div className="appearance-preview-track"><i style={{background:value.accentColor,width:'68%'}}/></div><button style={{background:value.accentColor,borderRadius:value.controlRadius}}>Сохранить</button></div><div className="appearance-preview-card secondary-preview" style={{background:rgba(value.surfaceColor,value.surfaceOpacity/100),borderColor:rgba(value.borderColor,value.borderOpacity/100),borderRadius:value.radius,color:value.textColor}}><small style={{color:value.mutedColor}}>Расходы</small><strong>128,40 BYN</strong></div></div><p className="hint">Настройки применяются одинаково ко всем разделам на этом устройстве.</p></aside>
  </div>
 </section>;
}
