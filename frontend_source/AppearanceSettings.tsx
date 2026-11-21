import {useEffect,useState} from 'react';
import {Monitor,Moon,RotateCcw,Sun} from 'lucide-react';
import {accents,defaultAppearance,isColor,readAppearance,saveAppearance,type Appearance,type ThemeMode} from './appearance';

const modes = [
 {id:'light',label:'Светлая',Icon:Sun},
 {id:'dark',label:'Тёмная',Icon:Moon},
 {id:'system',label:'Системная',Icon:Monitor},
] as const;

export default function AppearanceSettings(){
 const [settings,setSettings]=useState(readAppearance);
 const [code,setCode]=useState(()=>settings.custom);
 const [storageError,setStorageError]=useState(false);
 const [colorError,setColorError]=useState(false);

 useEffect(()=>{
  const refresh=(event:StorageEvent)=>{
   if(event.key!=='platon.appearance.v1'&&event.key!==null)return;
   const next=readAppearance();
   setSettings(next);
   setCode(next.custom);
   setColorError(false);
  };
  window.addEventListener('storage',refresh);
  return ()=>window.removeEventListener('storage',refresh);
 },[]);

 function update(next:Appearance){
  setSettings(next);
  setStorageError(!saveAppearance(next));
 }
 function updateMode(mode:ThemeMode){update({...settings,mode});}
 function updateColor(value:string){
  setCode(value);
  setColorError(false);
  if(isColor(value))update({...settings,accent:'custom',custom:value.toLowerCase()});
 }
 function updateOption<K extends 'density'|'corners'|'navigation'|'motion'|'font'|'textSize'|'width'>(key:K,value:Appearance[K]){
  update({...settings,[key]:value});
 }

 return <section className="panel appearance-settings" aria-labelledby="appearance-title">
  <div className="panel-heading">
   <div><h2 id="appearance-title">Оформление</h2><p className="hint">Измени внешний вид — настройки применяются сразу ко всему приложению.</p></div>
   <button type="button" className="quiet appearance-reset" onClick={()=>{
    update(defaultAppearance);setCode(defaultAppearance.custom);setColorError(false);
   }}><RotateCcw size={16} aria-hidden="true"/> Сбросить</button>
  </div>
  <fieldset>
   <legend>Тема</legend>
   <div className="theme-choices">
    {modes.map(({id,label,Icon})=><label className="theme-choice" key={id}>
     <input type="radio" name="theme-mode" value={id} checked={settings.mode===id} onChange={()=>updateMode(id)}/>
     <Icon size={17} aria-hidden="true"/>{label}
    </label>)}
    <button type="button" className="secondary" aria-pressed={settings.mode==='dark'&&settings.accent==='rose'} onClick={()=>update({...settings,mode:'dark',accent:'rose'})}>Сливовая</button>
   </div>
  </fieldset>
  <fieldset>
   <legend>Акцентный цвет</legend>
   <div className="accent-choices">
    {accents.map(({id,title,color})=><label className="accent-choice" key={id}>
     <input type="radio" name="theme-accent" value={id} checked={settings.accent===id} onChange={()=>{
      setCode(settings.custom);setColorError(false);update({...settings,accent:id});
     }}/>
     <span className="accent-dot" style={{background:color}} aria-hidden="true"/>{title}
    </label>)}
   </div>
   <div className="appearance-custom" data-active={settings.accent==='custom'||undefined}>
    <label>Свой цвет<input type="color" value={settings.custom} onChange={event=>updateColor(event.target.value)}/></label>
    <label>Код цвета<input type="text" value={code} maxLength={7} spellCheck={false} autoComplete="off"
     aria-invalid={colorError||undefined} aria-describedby={colorError?'accent-error':undefined}
     onChange={event=>updateColor(event.target.value.trim())} onBlur={()=>setColorError(!isColor(code))}/></label>
   </div>
   {colorError&&<p className="hint" role="alert" id="accent-error">Введи цвет в формате #RRGGBB, например #244dc2.</p>}
  </fieldset>
  <fieldset>
   <legend>Интерфейс</legend>
   <div className="appearance-option-grid">
    <label>Плотность
     <select value={settings.density} onChange={event=>updateOption('density',event.target.value as Appearance['density'])}>
      <option value="compact">Компактная</option><option value="comfortable">Обычная</option><option value="spacious">Свободная</option>
     </select>
     <small>Расстояния и внутренние отступы карточек</small>
    </label>
    <label>Скругление
     <select value={settings.corners} onChange={event=>updateOption('corners',event.target.value as Appearance['corners'])}>
      <option value="square">Минимальное</option><option value="soft">Мягкое</option><option value="rounded">Выраженное</option>
     </select>
     <small>Карточки, поля и кнопки</small>
    </label>
    <label>Боковое меню
     <select value={settings.navigation} onChange={event=>updateOption('navigation',event.target.value as Appearance['navigation'])}>
      <option value="full">С названиями</option><option value="compact">Только значки</option>
     </select>
     <small>На широком экране</small>
    </label>
    <label>Шрифт
     <select value={settings.font} onChange={event=>updateOption('font',event.target.value as Appearance['font'])}>
      <option value="system">Системный</option><option value="serif">С засечками</option><option value="mono">Моноширинный</option>
     </select>
    </label>
    <label>Размер текста
     <select value={settings.textSize} onChange={event=>updateOption('textSize',event.target.value as Appearance['textSize'])}>
      <option value="normal">Обычный</option><option value="large">Крупный</option>
     </select>
    </label>
    <label>Ширина страницы
     <select value={settings.width} onChange={event=>updateOption('width',event.target.value as Appearance['width'])}>
      <option value="standard">Обычная</option><option value="narrow">Узкая</option><option value="wide">Широкая</option>
     </select>
    </label>
    <label>Анимации
     <select value={settings.motion} onChange={event=>updateOption('motion',event.target.value as Appearance['motion'])}>
      <option value="full">Обычные</option><option value="reduced">Минимальные</option>
     </select>
     <small>Переходы и движения элементов</small>
    </label>
   </div>
  </fieldset>
  {storageError&&<p className="hint" role="alert">Браузер не разрешил сохранить оформление.</p>}
 </section>;
}
