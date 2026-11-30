import {useEffect} from 'react';

export default function ShoppingPage(){
 useEffect(()=>{
  const existing=document.querySelector('script[data-platon-shopping]');
  if(existing)return;
  const script=document.createElement('script');
  script.type='module';
  script.src='/assets/shopping-v18.js';
  script.dataset.platonShopping='true';
  script.onerror=()=>{
   script.remove();
   const status=document.getElementById('shopping-status');
   if(status)status.textContent='Не удалось загрузить раздел покупок. Обнови страницу.';
  };
  document.head.append(script);
 },[]);
 return <section id="shopping-app" className="shopping-page">
  <header className="page-heading"><h1>Покупки</h1></header>
  <div className="shopping-layout">
   <div className="shopping-list-column">
    <section className="panel shopping-add-panel">
     <form id="shopping-add" className="shopping-form">
      <label>Что купить?<input name="name" required maxLength={100} autoComplete="off"/></label>
      <button type="submit" className="primary">Добавить</button>
     </form>
     <p id="shopping-status" className="shopping-status" role="status"></p>
    </section>
    <section className="panel shopping-list">
     <div className="panel-heading"><h2>Список покупок</h2><span className="muted" id="shopping-check-count"></span></div>
     <div id="shopping-rows"></div>
     <p className="hint" id="shopping-empty">Загружаю список…</p>
    </section>
   </div>
   <aside className="shopping-cart" aria-label="Корзина">
    <section className="panel shopping-summary">
     <h2>Вся корзина</h2>
     <output id="shopping-total">—</output>
     <p id="shopping-total-note" className="muted">По позициям с ценой · без доставки</p>
     <div className="fact"><span>Осталось купить</span><b id="shopping-left">—</b></div>
     <p className="hint">Цены из каталогов Минска. Источник и дата указаны у товара.</p>
    </section>
    <button type="button" className="shopping-clear" id="shopping-clear" disabled>Очистить корзину</button>
   </aside>
  </div>
 </section>;
}
