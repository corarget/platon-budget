import {startAppearance} from './appearance';
import {defaultLayout,getLayout,readLayouts,saveLayouts,subscribeLayouts,type Group} from './personalization';

startAppearance();

function startShoppingLayout(){
 const app=document.getElementById('shopping-app');
 if(!app)return;

 function update(){
  const groups=[
   ['navigation','nav'],['shopping','shopping'],
   ['shoppingList','shoppingList'],['shoppingSummary','shoppingSummary'],
  ] as const satisfies readonly (readonly [Group,string])[];
  for(const [group,attribute] of groups){
   const {order,hidden}=getLayout(group);
   const elements=Array.from(document.querySelectorAll<HTMLElement>('[data-layout-'+attribute+']'));
   for(const id of order){
    const element=elements.find(node=>node.getAttribute('data-layout-'+attribute)===id);
    if(!element)continue;
    const target=group==='navigation'
     ?element.closest<HTMLElement>('.ledger-nav-item')??element
     :element;
    const visibleElement=id==='summary'&&group==='shopping'
     ?element.querySelector<HTMLElement>('.shopping-summary')
     :target;
    if(visibleElement)visibleElement.hidden=hidden.includes(id);
    if(group!=='shoppingList')target.parentElement?.append(target);
   }
   if(group==='navigation')document.querySelector<HTMLElement>('.ledger-nav')?.style.setProperty('--nav-items',String(order.length-hidden.length));
  }
 }

 function startCustomizer(){
  const toggle=document.getElementById('shopping-customize-toggle');
  const actions=document.getElementById('shopping-inline-actions');
  const done=document.getElementById('shopping-customize-done');
  const hide=document.getElementById('shopping-hide-summary');
  const show=document.getElementById('shopping-show-summary');
  const reset=document.getElementById('shopping-reset-layout');
  if(!toggle||!actions||!done||!hide||!show||!reset)return;
  const refresh=()=>{
   const hidden=getLayout('shopping').hidden.includes('summary');
   show.hidden=!hidden;
   hide.hidden=hidden;
  };
  toggle.addEventListener('click',()=>{
   app.classList.add('is-editing');
   toggle.hidden=true;
   actions.hidden=false;
   refresh();
  });
  done.addEventListener('click',()=>{
   app.classList.remove('is-editing');
   toggle.hidden=false;
   actions.hidden=true;
  });
  hide.addEventListener('click',()=>{
   const layout=getLayout('shopping');
   saveLayouts({...readLayouts(),shopping:{...layout,hidden:[...new Set([...layout.hidden,'summary'])]}});
  });
  show.addEventListener('click',()=>{
   const layout=getLayout('shopping');
   saveLayouts({...readLayouts(),shopping:{...layout,hidden:layout.hidden.filter(id=>id!=='summary')}});
  });
  reset.addEventListener('click',()=>{
   if(!window.confirm('Сбросить настройки экрана покупок?'))return;
   const next=readLayouts();
   next.shopping=defaultLayout('shopping');
   next.shoppingList=defaultLayout('shoppingList');
   next.shoppingSummary=defaultLayout('shoppingSummary');
   saveLayouts(next);
  });
  subscribeLayouts(refresh);
  refresh();
 }

 function startMoreMenu(){
  const toggle=document.getElementById('shopping-more-toggle');
  const backdrop=document.getElementById('shopping-more');
  const close=document.getElementById('shopping-more-close');
  if(!toggle||!backdrop||!close)return;
  const setOpen=(open:boolean)=>{
   backdrop.hidden=!open;
   toggle.setAttribute('aria-expanded',String(open));
  };
  toggle.addEventListener('click',()=>setOpen(backdrop.hidden));
  close.addEventListener('click',()=>setOpen(false));
  backdrop.addEventListener('click',event=>{if(event.target===backdrop)setOpen(false)});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!backdrop.hidden)setOpen(false)});
 }

 update();
 subscribeLayouts(update);
 startCustomizer();
 startMoreMenu();
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startShoppingLayout,{once:true});
else startShoppingLayout();
