import {useEffect,useId,useState} from 'react';
import {Cloud,CloudOff,RefreshCw} from 'lucide-react';
import {getUiSyncStatus,subscribeUiSync,syncUiSettingsNow} from './ui-settings-sync';
import {Check,ChevronDown,Monitor,Moon,Plus,RotateCcw,Sun,Wallet} from 'lucide-react';
import {
 accents,appearanceKey,defaultAppearance,isColor,maxFontSize,minFontSize,readAppearance,saveAppearance,type Appearance,
} from './appearance';
import {currencyLabel,money} from './domain';

const themes=[
 {id:'light',label:'Светлая',description:'Светлый фон',Icon:Sun},
 {id:'dark',label:'Тёмная',description:'Для вечера',Icon:Moon},
 {id:'system',label:'Как на устройстве',description:'Автоматически',Icon:Monitor},
] as const;

const densities=[
 {id:'compact',label:'Компактно',description:'Больше информации'},
 {id:'comfortable',label:'Стандартно',description:'Сбалансировано'},
 {id:'spacious',label:'Свободно',description:'Больше воздуха'},
] as const;

const corners=[
 {id:'square',label:'Сдержанно'},
 {id:'soft',label:'Мягко'},
 {id:'rounded',label:'Скруглённо'},
] as const;

export default function AppearanceSettings(){
 const colorId=useId();
 const [settings,setSettings]=useState(readAppearance);
 const [sync,setSync]=useState(getUiSyncStatus);
 const [code,setCode]=useState(()=>settings.custom);
 const [storageError,setStorageError]=useState(false);
 const [resetBackup,setResetBackup]=useState<Appearance|null>(null);

 useEffect(()=>subscribeUiSync(()=>setSync(getUiSyncStatus())),[]);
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
 function changeDensity(value:Appearance['density']){
  setResetBackup(null);
  apply({...settings,density:value,spacing:value==='compact'?12:value==='spacious'?24:16});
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

 return <section className="appearance-page" aria-label="Редактор внешнего вида">
  <header className="appearance-editor-intro">
   <div><span className="appearance-kicker">Персонализация</span><h2>Настрой дизайн</h2></div>
   <p>Выбирай параметры и сразу смотри, как меняется приложение. Настройки сохраняются автоматически.</p>
  </header>
  <div className="appearance-sync-status" data-state={sync.state} role="status">
   {sync.state==='offline'||sync.state==='error'?<CloudOff size={17} aria-hidden="true"/>:<Cloud size={17} aria-hidden="true"/>}
   <span>{sync.message}</span>
   {(sync.state==='offline'||sync.state==='error')&&<button type="button" className="quiet" onClick={syncUiSettingsNow} aria-label="Повторить синхронизацию"><RefreshCw size={15}/></button>}
  </div>

  <figure className="appearance-preview">
   <figcaption><span>Предпросмотр</span><small>Пример главного экрана</small></figcaption>
   <div className="appearance-preview-app">
    <header className="appearance-preview-header">
     <span className="appearance-preview-mark"><Wallet size={17} aria-hidden="true"/></span>
     <div><small>PLATON</small><strong>Мой бюджет</strong></div>
     <span className="appearance-preview-dots">•••</span>
    </header>
    <div className="appearance-preview-balance">
     <span>Доступно сегодня</span>
     <strong>{money(128.5)} {currencyLabel()}</strong>
     <div className="appearance-preview-progress"><i/></div>
    </div>
    <div className="appearance-preview-metrics">
     <div><span>За неделю</span><strong>{money(284.6)} {currencyLabel()}</strong></div>
     <div><span>За месяц</span><strong>{money(912.3)} {currencyLabel()}</strong></div>
    </div>
    <div className="appearance-preview-footer">
     <div className="appearance-preview-chart" aria-hidden="true">
      <i/><i/><i/><i/><i/><i/><i/>
     </div>
     <span className="appearance-preview-add"><Plus size={15} aria-hidden="true"/> Добавить расход</span>
    </div>
   </div>
  </figure>

  <section className="appearance-control-section">
   <div className="appearance-section-heading"><div><h3>Тема</h3><p>Выбери светлое или тёмное оформление</p></div></div>
   <div className="appearance-theme-grid">
    {themes.map(({id,label,description,Icon})=><button key={id} type="button"
     className={'appearance-theme-choice'+(settings.mode===id?' is-selected':'')}
     aria-pressed={settings.mode===id} onClick={()=>option('mode',id)}>
     <span className={'appearance-theme-art theme-art-'+id} aria-hidden="true"><i/><i/><i/></span>
     <span className="appearance-choice-copy"><strong>{label}</strong><small>{description}</small></span>
     <span className="appearance-choice-check">{settings.mode===id?<Check size={15}/>:<Icon size={16}/>}</span>
    </button>)}
   </div>
  </section>

  <section className="appearance-control-section">
   <div className="appearance-section-heading"><div><h3>Основной цвет</h3><p>Цвет кнопок, выделений и акцентов</p></div></div>
   <div className="appearance-accent-grid">
    {accents.map(({id,title,color})=><button type="button" key={id}
     className={'appearance-accent-choice'+(settings.accent===id?' is-selected':'')}
     aria-label={title} aria-pressed={settings.accent===id} onClick={()=>option('accent',id)}>
     <span className="appearance-accent-dot" style={{background:color}}>{settings.accent===id?<Check size={16}/>:null}</span>
     <span>{title}</span>
    </button>)}
    <label className={'appearance-accent-choice appearance-custom-choice'+(settings.accent==='custom'?' is-selected':'')}>
     <span className="appearance-accent-dot custom-dot" style={{background:settings.custom}}>＋</span>
     <span>Свой цвет<input type="color" value={settings.custom} aria-label="Выбрать свой цвет"
      onChange={event=>changeColor(event.target.value)}/></span>
    </label>
   </div>
  </section>

  <section className="appearance-control-section">
   <div className="appearance-section-heading"><div><h3>Размер текста</h3><p>Подстрой под экран и комфортное чтение</p></div>
    <strong className="appearance-current-value">{settings.fontSize} px</strong>
   </div>
   <div className="appearance-text-control">
    <span className="appearance-text-small">А</span>
    <input type="range" min={minFontSize} max={maxFontSize} step={1} value={settings.fontSize}
     aria-label="Размер текста" aria-valuetext={settings.fontSize+' пикселей'}
     onChange={event=>changeSize(Number(event.target.value))}/>
    <span className="appearance-text-large">А</span>
   </div>
   <div className="appearance-text-sample"><span>Так будет выглядеть текст</span><strong>Расходы за неделю · {money(284.6)} {currencyLabel()}</strong></div>
  </section>

  <section className="appearance-control-section">
   <div className="appearance-section-heading"><div><h3>Карточки</h3><p>Настрой плотность и форму блоков</p></div></div>
   <div className="appearance-subcontrol">
    <strong>Расположение элементов</strong>
    <div className="appearance-segmented">
     {densities.map(item=><button type="button" key={item.id} aria-pressed={settings.density===item.id}
      onClick={()=>changeDensity(item.id as Appearance['density'])}>
      <span>{item.label}</span><small>{item.description}</small>
     </button>)}
    </div>
   </div>
   <div className="appearance-subcontrol">
    <strong>Расстояние между блоками</strong>
    <label className="appearance-spacing-control"><span>Тесно</span>
     <input type="range" min={0} max={4} step={1} value={[8,12,16,24,40].reduce((best,value,index,all)=>Math.abs(value-settings.spacing)<Math.abs(all[best]-settings.spacing)?index:best,0)} aria-label="Расстояние между блоками" onChange={event=>option('spacing',[8,12,16,24,40][Number(event.target.value)])}/>
     <output>{settings.spacing} px</output>
    </label>
   </div>
   <div className="appearance-subcontrol">
    <strong>Скругление углов</strong>
    <div className="appearance-corner-options">
     {corners.map(item=><button type="button" key={item.id} aria-pressed={settings.corners===item.id}
      onClick={()=>option('corners',item.id as Appearance['corners'])}>
      <span className={'appearance-corner-sample corner-'+item.id}/><span>{item.label}</span>
     </button>)}
    </div>
   </div>
  </section>

  <details className="appearance-advanced">
   <summary><span><strong>Дополнительные настройки</strong><small>Шрифт, ширина страницы, меню и анимации</small></span><ChevronDown size={18}/></summary>
   <div className="appearance-advanced-grid">
    <label>Шрифт<select value={settings.font} onChange={event=>option('font',event.target.value as Appearance['font'])}>
     <option value="system">Системный</option><option value="serif">С засечками</option><option value="mono">Моноширинный</option>
    </select></label>
    <label>Ширина страницы<select value={settings.width} onChange={event=>option('width',event.target.value as Appearance['width'])}>
     <option value="standard">Обычная</option><option value="narrow">Узкая</option><option value="wide">Широкая</option>
    </select></label>
    <label>Тени карточек<select value={settings.shadow} onChange={event=>option('shadow',event.target.value as Appearance['shadow'])}>
     <option value="none">Без теней</option><option value="soft">Мягкие</option><option value="elevated">Выраженные</option>
    </select></label>
    <label>Границы карточек<select value={settings.cardBorder} onChange={event=>option('cardBorder',event.target.value as Appearance['cardBorder'])}>
     <option value="none">Без границ</option><option value="subtle">Ненавязчивые</option><option value="visible">Выделенные</option>
    </select></label>
    <label>Боковое меню<select value={settings.navigation} onChange={event=>option('navigation',event.target.value as Appearance['navigation'])}>
     <option value="full">С названиями</option><option value="compact">Только значки</option>
    </select></label>
    <label>Анимации<select value={settings.motion} onChange={event=>option('motion',event.target.value as Appearance['motion'])}>
     <option value="full">Обычные</option><option value="reduced">Минимальные</option>
    </select></label>
    <label className="appearance-hex-field" htmlFor={colorId}>Код своего цвета
     <input id={colorId} value={code} autoComplete="off" spellCheck={false} maxLength={7}
      placeholder="#ed632b" aria-invalid={code.length===7&&!isColor(code)||undefined}
      onChange={event=>changeColor(event.target.value.trim())}/>
    </label>
   </div>
  </details>

  <div className="appearance-editor-bottom">
   <button type="button" className="appearance-reset" onClick={()=>{
    if(resetBackup){if(apply(resetBackup))setResetBackup(null);return}
    if(apply(defaultAppearance))setResetBackup(settings);
   }}><RotateCcw size={16} aria-hidden="true"/>{resetBackup?'Отменить сброс':'Вернуть стандартный дизайн'}</button>
   <span>Все изменения сохраняются автоматически</span>
  </div>
  {storageError&&<p className="hint" role="alert">Настройки не удалось сохранить в этом браузере.</p>}
 </section>;
}
