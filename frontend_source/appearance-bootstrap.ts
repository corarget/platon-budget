import {startAppearance} from './appearance';
import {getLayout,subscribeLayouts,type Group} from './personalization';

startAppearance();

function startShoppingLayout(){
 if(!document.getElementById('shopping-app'))return;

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
    const visibleElement=id==='summary'&&group==='shopping'
     ?element.querySelector<HTMLElement>('.shopping-summary')
     :element;
    if(visibleElement)visibleElement.hidden=hidden.includes(id);
    if(group!=='shoppingList')element.parentElement?.append(element);
   }
   if(group==='navigation')document.querySelector<HTMLElement>('.ledger-nav')?.style.setProperty('--nav-items',String(order.length-hidden.length));
  }
 }
 update();
 subscribeLayouts(update);
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startShoppingLayout,{once:true});
else startShoppingLayout();
