import {startAppearance} from './appearance';
import {canHide,defaultLayout,getLayout,layoutGroups,readLayouts,saveLayouts,subscribeLayouts,type Group} from './personalization';

startAppearance();

function startShoppingLayout(){
 const app=document.getElementById('shopping-app');
 if(!app)return;

 const navLinks=Array.from(document.querySelectorAll<HTMLAnchorElement>('.ledger-nav [data-layout-nav]'));
 const mobileMenu=document.getElementById('shopping-more-toggle');
 const moreGrid=document.querySelector<HTMLElement>('#shopping-more .mobile-more-grid');
 const mobileLinks=new Map(navLinks.map(link=>{
  const copy=link.cloneNode(true) as HTMLAnchorElement;
  delete copy.dataset.layoutNav;
  return [link.dataset.layoutNav,copy] as const;
 }));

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
   if(group==='navigation'){
    const visible=order.filter(id=>!hidden.includes(id));
    const primary=visible.filter(id=>id!=='settings').slice(0,4);
    const secondary=visible.filter(id=>!primary.includes(id));
    document.querySelector<HTMLElement>('.ledger-nav')?.style.setProperty('--nav-items',String(visible.length));
    mobileMenu?.classList.toggle('is-active',secondary.includes('shopping'));
    for(const id of order){
     const link=mobileLinks.get(id);
     if(!link)continue;
     link.classList.toggle('is-active',id==='shopping');
     link.classList.toggle('mobile-more-link',secondary.includes(id));
     if(primary.includes(id))mobileMenu?.before(link);
     else if(secondary.includes(id))moreGrid?.append(link);
     else link.remove();
    }
   }
  }
 }

 function startCustomizer(){
  const toggle=document.getElementById('shopping-customize-toggle');
  const dialog=document.querySelector<HTMLDialogElement>('#shopping-customize');
  const widgetRoot=document.getElementById('shopping-widgets');
  const reset=document.getElementById('shopping-reset-layout');
  const error=document.getElementById('shopping-customize-error');
  if(!toggle||!dialog||!widgetRoot||!reset||!error)return;

  const groups=['shopping','shoppingList','shoppingSummary'] as const;
  const list=document.createElement('ul');
  list.className='widget-list';
  const switches=groups.flatMap(group=>layoutGroups[group].map(([id,title])=>{
   const row=document.createElement('li');
   row.className='widget-row';
   const label=document.createElement('label');
   label.className='widget-visibility';
   const name=document.createElement('span');
   name.textContent=title;
   const input=document.createElement('input');
   input.type='checkbox';
   input.className='widget-switch';
   input.setAttribute('role','switch');
   input.disabled=!canHide(group,id);
   input.addEventListener('change',()=>{
    const layout=getLayout(group);
    const hidden=input.checked?layout.hidden.filter(item=>item!==id):[...layout.hidden,id];
    const saved=saveLayouts({...readLayouts(),[group]:{...layout,hidden}});
    error.hidden=saved;
    if(!saved)input.checked=!layout.hidden.includes(id);
   });
   label.append(name,input);
   row.append(label);
   list.append(row);
   return {group,id,input};
  }));
  widgetRoot.append(list);
  const refresh=()=>{
   const layouts=readLayouts();
   for(const {group,id,input} of switches)input.checked=!getLayout(group,layouts).hidden.includes(id);
  };
  toggle.addEventListener('click',()=>{error.hidden=true;dialog.showModal()});
  dialog.querySelectorAll('[data-close-shopping-customizer]').forEach(button=>button.addEventListener('click',()=>dialog.close()));
  dialog.addEventListener('click',event=>{
   if(event.target!==dialog)return;
   const {top,bottom,left,right}=dialog.getBoundingClientRect();
   if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)dialog.close();
  });
  reset.addEventListener('click',()=>{
   const next=readLayouts();
   for(const group of groups)next[group]=defaultLayout(group);
   error.hidden=saveLayouts(next);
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
