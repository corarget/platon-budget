import {useEffect,useId,useState} from 'react';
import {Check,ChevronDown,Monitor,Moon,RotateCcw,Sun} from 'lucide-react';
import {accents,appearanceKey,defaultAppearance,isColor,readAppearance,saveAppearance,type Appearance} from './appearance';

const themes=[
 {id:'light',label:'Светлая',Icon:Sun},
 {id:'dark',label:'Тёмная',Icon:Moon},
 {id:'system',label:'Как в системе',Icon:Monitor},
] as const;
const cornerChoices=[
 {id:'square',label:'Минимум'},
 {id:'soft',label:'Мягкие'},
 {id:'rounded',label:'Круглые'},
] as const;
const densityChoices=[
 {id:'compact',label:'Компактно'},
 {id:'comfortable',label:'Обычно'},
 {id:'spacious',label:'Свободно'},
] as const;

export default function AppearanceSettings({embedded=false}:{embedded?:boolean}){
 const colorId=useId();
 const [settings,setSettings]=useState(readAppearance);
 const [code,setCode]=useState(()=>settings.custom);
 const [storageError,setStorageError]=useState(false);
 const [colorError,setColorError]=useState(false);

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

 function update(next:Appearance){
  setSettings(next);
  setStorageError(!saveAppearance(next));
 }
 function editColor(value:string){
  setCode(value);
  setColorError(false);
  if(isColor(value))update({...settings,accent:'custom',custom:value.toLowerCase()});
 }
 function option<K extends keyof Appearance>(key:K,value:Appearance[K]){
  update({...settings,[key]:value});
 }

 return <section className={'appearance-editor'+(embedded?' embedded':' panel')} aria-label="Оформление">
  {!embedded&&<h2>Оформление</h2>}
  <fieldset className="appearance-section">
   <legend>Тема</legend>
   <div className="theme-preview-grid">
    {themes.map(({id,label,Icon})=><button type="button" className="theme-preview-choice" key={id} aria-pressed={settings.mode===id}
     onClick={()=>option('mode',id)}>
     <span className={'theme-preview theme-preview-'+id} aria-hidden="true"><i/><i/><i/></span>
     <span className="theme-preview-name"><Icon size={16} aria-hidden="true"/>{label}</span>
    </button>)}
   </div>
  </fieldset>
  <fieldset className="appearance-section">
   <legend>Акцентный цвет</legend>
   <div className="appearance-palette">
    {accents.map(({id,title,color})=><button type="button" key={id} className="appearance-color" title={title} aria-label={title} aria-pressed={settings.accent===id}
     onClick={()=>{setColorError(false);option('accent',id)}}><i style={{background:color}}/>{settings.accent===id&&<Check size={14} aria-hidden="true"/>}</button>)}
    <label className="appearance-color color-input" title="Свой цвет" data-active={settings.accent==='custom'||undefined}>
     <input type="color" value={settings.custom} aria-label="Выбрать свой акцентный цвет" onChange={event=>editColor(event.target.value)}/>
    </label>
   </div>
   <details className="appearance-custom-code">
    <summary>Ввести код цвета</summary>
    <label htmlFor={colorId}>Цвет в формате HEX</label>
    <input id={colorId} value={code} autoComplete="off" spellCheck={false} maxLength={7} placeholder="#ed632b"
     aria-invalid={colorError||undefined} aria-describedby={colorError?colorId+'-error':undefined}
     onChange={event=>editColor(event.target.value.trim())} onBlur={()=>setColorError(!isColor(code))}/>
    {colorError&&<p className="hint" id={colorId+'-error'}>Пример кода цвета — #ed632b.</p>}
   </details>
  </fieldset>
  <fieldset className="appearance-section">
   <legend>Скругление</legend>
   <div className="appearance-corners">
    {cornerChoices.map(({id,label})=><button type="button" aria-pressed={settings.corners===id} key={id} onClick={()=>option('corners',id)}>
     <i data-corner={id} aria-hidden="true"/>{label}
    </button>)}
   </div>
  </fieldset>
  <fieldset className="appearance-section">
   <legend>Плотность</legend>
   <div className="appearance-segments">
    {densityChoices.map(({id,label})=><button type="button" key={id} aria-pressed={settings.density===id} onClick={()=>option('density',id)}>{label}</button>)}
   </div>
  </fieldset>
  <details className="appearance-advanced">
   <summary>Дополнительные параметры <ChevronDown size={17} aria-hidden="true"/></summary>
   <div className="appearance-option-grid">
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
    <label>Размер текста
     <select value={settings.textSize} onChange={event=>option('textSize',event.target.value as Appearance['textSize'])}>
      <option value="normal">Обычный</option><option value="large">Крупный</option>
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
   </div>
  </details>
  <button type="button" className="quiet appearance-reset" onClick={()=>{update(defaultAppearance);setCode(defaultAppearance.custom);setColorError(false)}}>
   <RotateCcw size={15} aria-hidden="true"/> Сбросить оформление
  </button>
  {storageError&&<p className="hint" role="alert">Браузер не разрешил сохранить оформление.</p>}
 </section>;
}
