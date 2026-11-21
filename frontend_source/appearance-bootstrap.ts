import {startAppearance} from './appearance';
import {startUiSettingsSync} from './ui-settings-sync';
import {canHide,getLayout,layoutGroups,readLayouts,saveLayouts,splitMobileNavigation,subscribeLayouts,type Group} from './personalization';

startAppearance();
startUiSettingsSync();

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
    const {primary,secondary}=splitMobileNavigation(visible);
    if(mobileMenu)mobileMenu.hidden=secondary.length===0;
    document.querySelector<HTMLElement>('.ledger-nav')?.style.setProperty('--nav-items',String(visible.length));
    mobileMenu?.classList.toggle('is-active',secondary.includes('shopping'));
    for(const id of order){
     const link=mobileLinks.get(id);
     if(!link)continue;
     link.classList.toggle('is-active',id==='shopping');
     link.classList.toggle('mobile-more-link',secondary.includes(id));
     if(id==='settings')mobileMenu?.after(link);
     else if(primary.includes(id))mobileMenu?.before(link);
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
  const toolbar=document.getElementById('shopping-widget-toolbar');
  const gallery=document.getElementById('shopping-widget-gallery');
  const done=document.getElementById('shopping-widget-done');
  const error=document.getElementById('shopping-customize-error');
  if(!toggle||!dialog||!widgetRoot||!toolbar||!gallery||!done||!error)return;

  function setHidden(group:Group,id:string,hide:boolean){
   const layouts=readLayouts(),layout=getLayout(group,layouts);
   const hidden=hide?[...new Set([...layout.hidden,id])]:layout.hidden.filter(item=>item!==id);
   return saveLayouts({...layouts,[group]:{...layout,hidden}});
  }

  const groups=['shopping','shoppingList','shoppingSummary'] as const;
  const entries=groups.flatMap(group=>layoutGroups[group].flatMap(([id,title])=>{
   if(!canHide(group,id))return [];
   const target=app.querySelector<HTMLElement>('[data-layout-'+group+'="'+id+'"]');
   const container=group==='shopping'?target?.querySelector<HTMLElement>('.shopping-summary'):target;
   if(!container)return [];
   const button=document.createElement('button');
   button.type='button';
   button.className='shopping-widget-remove';
   button.hidden=true;
   button.textContent='−';
   button.setAttribute('aria-label','Убрать «'+title+'»');
   button.addEventListener('click',()=>{
    if(!setHidden(group,id,true))window.dispatchEvent(new CustomEvent('platon-save-error',{detail:'Виджет не сохранился.'}));
   });
   container.prepend(button);
   container.classList.add('shopping-widget-surface');
   return [{group,id,title,button}];
  }));

  function setEditing(editing:boolean){
   app.classList.toggle('editing-shopping-widgets',editing);
   toggle!.hidden=editing;
   toolbar!.hidden=!editing;
   for(const {button} of entries)button.hidden=!editing;
   (editing?gallery:toggle)?.focus();
  }
  function renderGallery(){
   const layouts=readLayouts();
   const hidden=entries.filter(({group,id})=>getLayout(group,layouts).hidden.includes(id));
   const list=document.createElement('ul');
   list.className='stat-list';
   for(const {group,id,title} of hidden){
    const row=document.createElement('li');
    const button=document.createElement('button');
    button.type='button';
    button.className='stat-list-button';
    button.textContent='＋ '+title;
    button.addEventListener('click',()=>{
     const saved=setHidden(group,id,false);
     error!.hidden=saved;
     if(saved)dialog!.close();
    });
    row.append(button);
    list.append(row);
   }
   if(hidden.length)widgetRoot!.replaceChildren(list);
   else widgetRoot!.textContent='Все виджеты этого экрана уже на месте.';
  }
  toggle.addEventListener('click',()=>setEditing(true));
  done.addEventListener('click',()=>setEditing(false));
  gallery.addEventListener('click',()=>{error.hidden=true;renderGallery();dialog.showModal()});
  dialog.querySelectorAll('[data-close-shopping-customizer]').forEach(button=>button.addEventListener('click',()=>dialog.close()));
  dialog.addEventListener('click',event=>{
   if(event.target!==dialog)return;
   const {top,bottom,left,right}=dialog.getBoundingClientRect();
   if(event.clientX<left||event.clientX>right||event.clientY<top||event.clientY>bottom)dialog.close();
  });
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
