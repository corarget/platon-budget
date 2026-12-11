import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {setPreference} from './domain';
import {type Appearance,DEFAULT,APPEARANCE_KEY,THEMES,BACKGROUNDS,rgba,luminance,backgroundCss,readAppearance,resolveAppearance,normalizeAppearance,applyAppearance,markAppearanceEdited,markAppearanceSaved,compactAppearance,postAppearance,syncAppearanceOnStartup} from './appearance-core';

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
   pending.current=false;markAppearanceSaved();
   if(JSON.stringify(safe)!==JSON.stringify(snapshot)){valueRef.current=safe;setValue(safe)}
  }
 }
 async function pullRemote(force=false){
  if((document.hidden&&!force)||(pending.current&&!force))return;
  const result=force?await syncAppearanceOnStartup():await (async()=>{const response=await fetch('/api/appearance',{cache:'no-store'});const data=await response.json().catch(()=>null);if(!response.ok||!data)throw new Error(data?.error||'Не удалось получить оформление.');return data})();
  const incomingRevision=result.revision||0;
  const newer=incomingRevision>revision.current;
  revision.current=incomingRevision;
  if(result.appearance){
   const remote=normalizeAppearance(result.appearance);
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
   catch(error){
    if(alive){
     hydrated.current=true;setSyncStatus('Нет связи · пока сохранено на этом устройстве');
     if(pending.current)void saveRemote(valueRef.current).catch(saveError=>window.dispatchEvent(new CustomEvent('platon:notify',{detail:{message:(saveError as Error).message,type:'error'}})));
    }
   }
  };
  const changed=(event:Event)=>{
   if(pending.current)return;
   const detail=(event as CustomEvent<{appearance:Appearance,revision:number}>).detail;
   if(!detail?.appearance)return;
   revision.current=detail.revision;lastSaved.current=JSON.stringify(detail.appearance);hydrated.current=true;
   setValue(detail.appearance);setSyncStatus('Синхронизировано между устройствами');
  };
  void initial();
  window.addEventListener('platon:appearance-updated',changed);
  return()=>{alive=false;window.removeEventListener('platon:appearance-updated',changed)};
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
 const updateValue=(next:Appearance|((current:Appearance)=>Appearance))=>{markAppearanceEdited();pending.current=true;setValue(next)};
 const change=(key:keyof Appearance,next:Appearance[keyof Appearance])=>updateValue(oldValue=>({...oldValue,...(['canvasColor','panelColor','surfaceColor','inputColor','borderColor','textColor','mutedColor'].includes(key)?{mode:'custom' as const}:{}),[key]:next}));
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
 const effective=resolveAppearance(value);
 const previewStyle={backgroundColor:effective.canvasColor,backgroundImage:backgroundCss(value.backgroundImage),backgroundSize:'cover',color:effective.textColor,borderRadius:value.radius} as CSSProperties;
 return <section className="panel appearance-editor figma-appearance">
  <header className="appearance-heading"><div><h2>Оформление</h2><small className="appearance-sync-status" role="status">{syncStatus}</small></div></header>
  <div className="figma-settings-control"><b>Тема</b><div className="figma-pills" role="group" aria-label="Тема">{([['system','Системная'],['light','Светлая'],['dark','Тёмная']] as const).map(([id,label])=><button type="button" className={value.mode===id?'selected':''} aria-pressed={value.mode===id} key={id} onClick={()=>updateValue({...value,mode:id,backgroundImage:''})}>{label}</button>)}</div></div>
  <div className="figma-settings-control"><b>Акцент</b><div className="figma-swatches" role="group" aria-label="Акцент">{['#dbf675','#719681','#244e3f','#152c25'].map((color,index)=><button type="button" key={color} aria-label={['Лайм','Шалфей','Хвойный','Глубокий зелёный'][index]} aria-pressed={value.accentColor===color} style={{background:color}} onClick={()=>change('accentColor',color)}/>)}</div></div>
  <Range label="Эффект стекла" value={value.blur} min={0} max={24} unit=" px" onChange={v=>change('blur',v)}/>
  <div className="figma-appearance-preview" style={previewStyle}><small>Предпросмотр оформления</small><span style={{background:value.accentColor,color:luminance(value.accentColor)>.18?'#152620':'#f8fcef'}}>Сохранить</span></div>
  <details className="figma-advanced"><summary>Дополнительное оформление</summary>
   <button type="button" className="secondary mini" onClick={()=>updateValue({...DEFAULT})}>Сбросить</button>
  <div className="appearance-section-title"><div><b>Тема</b><span>{THEMES.length} готовых цветовых схем</span></div></div>
  <div className="appearance-theme-grid">{THEMES.map(theme=><button type="button" key={theme.id} className={activeTheme===theme.id?'appearance-theme selected':'appearance-theme'} style={{'--theme-panel':theme.value.panelColor,'--theme-ink':theme.value.textColor,'--theme-border':theme.value.borderColor,'--theme-muted':theme.value.mutedColor} as CSSProperties} aria-pressed={activeTheme===theme.id} onClick={()=>updateValue({...value,...theme.value,mode:'custom'})}><span className="appearance-theme-swatches">{[theme.value.canvasColor,theme.value.panelColor,theme.value.accentColor,theme.value.textColor].map((color,i)=><i key={i} style={{background:color}}/>)}</span><b>{theme.name}</b><small>{theme.description}</small></button>)}</div>
  <div className="appearance-section-title"><div><b>Фон</b><span>Готовые фоны и своё изображение</span></div></div>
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
   <aside className="appearance-preview-wrap"><div className="appearance-preview-heading"><h3>Предпросмотр</h3><span>Обновляется сразу</span></div><div className="appearance-preview" style={previewStyle}><div className="appearance-preview-nav"><span className="appearance-preview-mark">p<span>.</span></span><b>platon.</b><span>Часы · Деньги · Настройки</span></div><div className="appearance-preview-card" style={{background:rgba(value.panelColor,value.panelOpacity/100),borderColor:rgba(value.borderColor,value.borderOpacity/100),borderRadius:value.radius,color:value.textColor}}><small style={{color:value.mutedColor}}>Сводка</small><strong>Рабочее время</strong><div className="appearance-preview-track"><i style={{background:value.accentColor,width:'68%'}}/></div><span className="appearance-preview-action" style={{background:value.accentColor,color:luminance(value.accentColor)>.18?'#20231f':'#f2f1eb',borderRadius:value.controlRadius}}>Сохранить</span></div><div className="appearance-preview-card secondary-preview" style={{background:rgba(value.surfaceColor,value.surfaceOpacity/100),borderColor:rgba(value.borderColor,value.borderOpacity/100),borderRadius:value.radius,color:value.textColor}}><small style={{color:value.mutedColor}}>Расходы</small><strong>— BYN</strong></div></div><p className="hint">Настройки применяются ко всем разделам приложения.</p></aside>
  </div>
 </details></section>;
}
