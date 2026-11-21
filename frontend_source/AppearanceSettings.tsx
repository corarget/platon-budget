import {useEffect,useId,useState} from 'react';
import {Check,ChevronDown,Monitor,Moon,Plus,RotateCcw,Sun,Wallet} from 'lucide-react';
import {
 accents,appearanceKey,defaultAppearance,isColor,maxFontSize,minFontSize,readAppearance,saveAppearance,type Appearance,
} from './appearance';
import {currencyLabel,money} from './domain';

const themes=[
 {id:'light',label:'Светлая',Icon:Sun},
 {id:'dark',label:'Тёмная',Icon:Moon},
 {id:'system',label:'Системная',Icon:Monitor},
] as const;

export default function AppearanceSettings(){
 const colorId=useId();
 const [settings,setSettings]=useState(readAppearance);
 const [code,setCode]=useState(()=>settings.custom);
 const [storageError,setStorageError]=useState(false);
 const [resetBackup,setResetBackup]=useState<Appearance|null>(null);

 useEffect(()=>{
  const refresh=(event:Event)=>{
   if(event instanceof StorageEvent&&event.key!==appearanceKey&&event.key!==null)return;
   const next=readAppearance();
   setSettings(next);
   setCode(next.custom);
  };
  window.addEventListener('platon-appearance-change',refresh);
  window.addEventListener('storage',refresh);
  return ()=>{
   window.removeEventListener('platon-appearance-change',refresh);
   window.removeEventListener('storage',refresh);
  };
 },[]);

 function apply(next:Appearance){
  setSettings(next);
  const saved=saveAppearance(next);
  setStorageError(!saved);
  return saved;
 }
 function option<K extends keyof Appearance>(key:K,value:Appearance[K]){
  setResetBackup(null);
  apply({...settings,[key]:value});
 }
 function changeColor(value:string){
  setCode(value);
  if(isColor(value)){
   setResetBackup(null);
   apply({...settings,accent:'custom',custom:value.toLowerCase()});
  }
 }
 function changeSize(size:number){
  setResetBackup(null);
  apply({...settings,fontSize:size,textSize:size>=16?'large':'normal'});
 }

 return <section className="appearance-page" aria-label="Внешний вид">
  <figure className="appearance-live">
   <figcaption>Предпросмотр</figcaption>
   <div className="appearance-live-card">
    <span className="appearance-live-icon"><Wallet size={19} aria-hidden="true"/></span>
    <div><b>Расходы за неделю</b><strong>{money(128.5)} {currencyLabel()}</strong></div>
    <span className="appearance-live-button"><Plus size={16} aria-hidden="true"/> Расход</span>
   </div>
  </figure>

  <fieldset className="appearance-card">
   <legend>Тема</legend>
   <div className="theme-preview-grid">
    {themes.map(({id,label,Icon})=><button key={id} type="button" className="theme-preview-choice" aria-pressed={settings.mode===id}
     onClick={()=>option('mode',id)}>
     <span className={'theme-preview theme-preview-'+id} aria-hidden="true"><i/><i/><i/></span>
     <span className="theme-preview-name"><Icon size={15} aria-hidden="true"/>{label}</span>
    </button>)}
   </div>
  </fieldset>

  <fieldset className="appearance-card">
   <legend>Акцентный цвет</legend>
   <div className="appearance-palette">
    {accents.map(({id,title,color})=><button type="button" key={id} className="appearance-color" title={title}
     aria-label={title} aria-pressed={settings.accent===id} onClick={()=>option('accent',id)}>
     <i style={{background:color}}/>{settings.accent===id&&<Check size={14} aria-hidden="true"/>}
    </button>)}
    <label className="appearance-color color-input" title="Свой цвет" data-active={settings.accent==='custom'||undefined}>
     <input type="color" value={settings.custom} aria-label="Свой акцентный цвет" onChange={event=>changeColor(event.target.value)}/>
    </label>
   </div>
  </fieldset>

  <fieldset className="appearance-card">
   <legend>Размер текста</legend>
   <div className="appearance-size-control">
    <button type="button" className="quiet" disabled={settings.fontSize===minFontSize} aria-label="Уменьшить текст" onClick={()=>changeSize(settings.fontSize-1)}>А</button>
    <input type="range" min={minFontSize} max={maxFontSize} step={1} value={settings.fontSize}
     aria-label="Размер текста" aria-valuetext={settings.fontSize+' пикселей'} onChange={event=>changeSize(Number(event.target.value))}/>
    <button type="button" className="quiet" disabled={settings.fontSize===maxFontSize} aria-label="Увеличить текст" onClick={()=>changeSize(settings.fontSize+1)}>А</button>
   </div>
  </fieldset>

  <details className="appearance-more">
   <summary>Дополнительные настройки <ChevronDown size={17} aria-hidden="true"/></summary>
   <div className="appearance-rows">
    <label>Плотность карточек
     <select value={settings.density} onChange={event=>option('density',event.target.value as Appearance['density'])}>
      <option value="compact">Компактно</option><option value="comfortable">Обычно</option><option value="spacious">Свободно</option>
     </select>
    </label>
    <label>Скругление
     <select value={settings.corners} onChange={event=>option('corners',event.target.value as Appearance['corners'])}>
      <option value="square">Минимальное</option><option value="soft">Мягкое</option><option value="rounded">Выраженное</option>
     </select>
    </label>
    <label>Боковое меню
     <select value={settings.navigation} onChange={event=>option('navigation',event.target.value as Appearance['navigation'])}>
      <option value="full">С названиями</option><option value="compact">Только значки</option>
     </select>
    </label>
    <label>Шрифт
     <select value={settings.font} onChange={event=>option('font',event.target.value as Appearance['font'])}>
      <option value="system">Системный</option><option value="serif">С засечками</option><option value="mono">Моноширинный</option>
     </select>
    </label>
    <label>Ширина страницы
     <select value={settings.width} onChange={event=>option('width',event.target.value as Appearance['width'])}>
      <option value="standard">Обычная</option><option value="narrow">Узкая</option><option value="wide">Широкая</option>
     </select>
    </label>
    <label>Анимации
     <select value={settings.motion} onChange={event=>option('motion',event.target.value as Appearance['motion'])}>
      <option value="full">Обычные</option><option value="reduced">Минимальные</option>
     </select>
    </label>
    <label htmlFor={colorId}>Код акцентного цвета
     <input id={colorId} value={code} autoComplete="off" spellCheck={false} maxLength={7} placeholder="#ed632b"
      aria-invalid={code.length===7&&!isColor(code)||undefined} onChange={event=>changeColor(event.target.value.trim())}/>
    </label>
   </div>
   <button type="button" className="quiet appearance-reset" onClick={()=>{
    if(resetBackup){if(apply(resetBackup))setResetBackup(null);return}
    if(apply(defaultAppearance))setResetBackup(settings);
   }}><RotateCcw size={15} aria-hidden="true"/>{resetBackup?'Отменить сброс':'Сбросить внешний вид'}</button>
  </details>
  {storageError&&<p className="hint" role="alert">Настройки не удалось сохранить в этом браузере.</p>}
 </section>;
}
