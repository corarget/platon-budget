import {useEffect,useState} from 'react';
import {Monitor, Moon, RotateCcw, Sun} from 'lucide-react';
import {accents,appearanceKey,defaultAppearance,isColor,readAppearance,saveAppearance,type Appearance,type ThemeMode} from './appearance';

const modes = [
 {id:'light', label:'Светлая', Icon:Sun},
 {id:'dark', label:'Тёмная', Icon:Moon},
 {id:'system', label:'Системная', Icon:Monitor},
] as const;

export default function AppearanceSettings(){
 const [settings,setSettings]=useState(readAppearance);
 const [code,setCode]=useState(()=>settings.custom);
 const [storageError,setStorageError]=useState(false);
 const [colorError,setColorError]=useState(false);

 useEffect(()=>{
  const refresh=(event:StorageEvent)=>{
   if(event.key!==appearanceKey&&event.key!==null)return;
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

 function updateMode(mode:ThemeMode){
  update({...settings,mode});
 }

 function updateColor(value:string){
  setCode(value);
  setColorError(false);
  if(isColor(value))update({...settings,accent:'custom',custom:value.toLowerCase()});
 }

 return <section className="panel appearance-settings" aria-labelledby="appearance-title">
  <div className="panel-heading">
   <h2 id="appearance-title">Оформление</h2>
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
    <label>Свой цвет<input type="color" value={settings.custom} onChange={event=>updateColor(event.target.value)} /></label>
    <label>Код цвета<input type="text" value={code} maxLength={7} spellCheck={false} autoComplete="off"
     aria-invalid={colorError||undefined} aria-describedby={colorError?'accent-error':undefined}
     onChange={event=>updateColor(event.target.value.trim())} onBlur={()=>setColorError(!isColor(code))}/></label>
   </div>
   {colorError&&<p className="hint" role="alert" id="accent-error">Введи цвет в формате #RRGGBB, например #244dc2.</p>}
  </fieldset>
  {storageError&&<p className="hint" role="alert">Браузер не разрешил сохранить оформление.</p>}
 </section>;
}
