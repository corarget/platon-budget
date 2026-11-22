import {SlidersHorizontal} from 'lucide-react';

export function WidgetControls({title,open}:{title:string;open:()=>void}){
 return <div className="widget-controls" data-widget-controls>
  <button type="button" className="widget-control widget-edit"
   aria-label={'Настроить карточку «'+title+'»'} title="Открыть настройки карточки" onClick={open}>
   <SlidersHorizontal size={15} aria-hidden="true"/><span>Настроить</span>
  </button>
 </div>;
}
