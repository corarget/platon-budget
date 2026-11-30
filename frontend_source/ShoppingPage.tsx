import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {notify} from './notifications';
import {parseProductLine,measuredAmount} from './shopping-parser';
import '../cloudflare-worker-ready/shopping/shopping.css';

type Unit='pack'|'kg'|'l'|'auto';
type Pack={unit:'kg'|'l';milli:number};
type Quote={source:string;id?:number;label?:string;priceCents:number;basis:'pack'|'kg'|'l';pack?:Pack|null;brand?:string;url?:string;checkedAt?:string;snapshot?:boolean;difference?:string};
type Product=Quote&{eligible?:boolean};
type Item={id:string;name:string;displayName?:string;qty:number;unit:'pack'|'kg'|'l';checked:boolean;quote:Quote|null;autoUnit?:boolean;legacyDefault?:boolean};
type SearchResult={products:Product[];unavailable:boolean};
type Editor={id:string;name:string;amount:string;unit:Unit;price:string;quote:Product|null;products:Product[];selectedName?:string;query?:string;message:string;searching:boolean};
const CACHE_KEY='platon.shopping.v1';
const labels:{[key:string]:string}={pack:'шт./уп.',kg:'кг',l:'л'};
const storeNames:{[key:string]:string}={edostavka:'Е-доставка',green:'Green',sosedi:'Соседи'};
function readCache():Item[]|null{
 try{const value=JSON.parse(localStorage.getItem(CACHE_KEY)||'null');return Array.isArray(value?.items)?value.items.filter((item:Item)=>item&&typeof item.id==='string'&&typeof item.name==='string'&&Number.isInteger(item.qty)&&item.qty>0&&['pack','kg','l'].includes(item.unit)&&typeof item.checked==='boolean').slice(0,300):null}catch{return null}
}
function applyLocalChange(items:Item[],body:Record<string,unknown>):Item[]{
 const id=typeof body.id==='string'?body.id:'';
 switch(body.action){
  case 'add':{
   if(!id||items.some(item=>item.id===id))return items;
   const unit=body.unit==='kg'||body.unit==='l'?body.unit:'pack';
   return [{id,name:String(body.name||''),qty:typeof body.qty==='number'?body.qty:1000,unit,checked:false,quote:null,autoUnit:body.unit==='auto'},...items];
  }
  case 'toggle':return items.map(item=>item.id===id?{...item,checked:body.checked===true}:item);
  case 'delete':return items.filter(item=>item.id!==id);
  case 'clear':{
   const ids=new Set(Array.isArray(body.ids)?body.ids.filter((value):value is string=>typeof value==='string'):[]);
   return items.filter(item=>!ids.has(item.id));
  }
  case 'edit':{
   const unit=body.unit==='kg'||body.unit==='l'?body.unit:'pack',autoUnit=body.unit==='auto';
   return items.map(item=>item.id===id?{...item,name:typeof body.name==='string'?body.name:item.name,qty:typeof body.qty==='number'?body.qty:item.qty,unit,quote:body.quote===null?null:body.quote as Quote|null,autoUnit,legacyDefault:false}:item);
  }
  case 'amount':{
   const unit=body.unit==='kg'||body.unit==='l'?body.unit:'pack';
   return items.map(item=>item.id===id?{...item,qty:typeof body.qty==='number'?body.qty:item.qty,unit,autoUnit:false,legacyDefault:false}:item);
  }
  case 'price':return items.map(item=>item.id===id?{...item,quote:body.quote as Quote|null}:item);
  case 'estimate':{
   const quote=body.quote as Quote,unit=body.inferUnit===true?quote?.basis:(body.unit==='kg'||body.unit==='l'?body.unit:'pack');
   return items.map(item=>item.id===id?{...item,quote,unit:unit||item.unit,autoUnit:false,legacyDefault:false}:item);
  }
  default:return items;
 }
}
function money(cents:number){return (cents/100).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' BYN'}
function decimal(value:number){return String(value).replace('.',',')}
function valueOf(item:{unit:string;qty:number},quote:Quote|null=null){
 if(!quote)return null;
 if(quote.basis===item.unit)return {cents:Math.round(quote.priceCents*item.qty/1000)};
 if(quote.basis==='pack'&&quote.pack?.unit===item.unit){
  const packs=Math.ceil(item.qty/quote.pack.milli);
  return {cents:quote.priceCents*packs,packs};
 }
 return null;
}
const dateFormat=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Minsk'});
function offerDescription(quote:Quote,showProduct=true){
 const price=money(quote.priceCents)+'/'+labels[quote.basis];
 if(quote.source==='manual')return 'Цена вручную · '+price;
 const source=(storeNames[quote.source]||'Каталог')+(quote.snapshot?' · сохранённая цена':'');
 const when=quote.checkedAt&&Number.isFinite(Date.parse(quote.checkedAt))?', '+dateFormat.format(new Date(quote.checkedAt)):'';
 return (showProduct?(quote.label||'Товар')+' · ':'')+price+' · '+source+when;
}
function productSpecs(quote:Quote|null){
 if(!quote||quote.source==='manual')return '';
 const brand=quote.brand?.trim()||'';
 const source=brand||quote.label||'';
 const shortName=/(^|[^\p{L}\d])(?:л[еэ]йс|lay['’]?s)(?=$|[^\p{L}\d])/iu.test(source)?'Лейс':/(^|[^\p{L}\d])савушкин(?=$|[^\p{L}\d])/iu.test(source)?'Савушкин':brand;
 const pack=quote.pack;
 let size='';
 if(pack?.milli&&pack.milli>0){
  const large=pack.milli>=1000;
  size=decimal(large?pack.milli/1000:pack.milli)+' '+(pack.unit==='kg'?(large?'кг':'г'):(large?'л':'мл'));
 }else if(quote.basis==='kg')size='Весовой товар';
 else if(quote.basis==='l')size='На розлив';
 return [shortName,size].filter(Boolean).join(' · ');
}
function conciseOffer(product:Product){
 if(product.source==='manual')return 'Цена вручную';
 const raw=String(product.label||'').replace(/\s+/gu,' ').trim();
 const brand=String(product.brand||'').trim();
 const pack=product.pack?.milli;
 const size=pack&&pack>0?decimal(pack>=1000?pack/1000:pack)+' '+(product.pack!.unit==='kg'?(pack>=1000?'кг':'г'):(pack>=1000?'л':'мл')):'';
 return [brand,raw.split(/[,·]/u)[0].trim()||raw,size,storeNames[product.source]||'Каталог'].filter(Boolean).join(' · ');
}
function amount(value:string,unit:Unit){
 const raw=String(value).trim().replace(',','.');
 if(!/^\d+(?:\.\d{1,3})?$/.test(raw))throw new Error('Введи количество числом, например 1,5.');
 const qty=Math.round(Number(raw)*1000);
 if(qty<=0||qty>1_000_000)throw new Error('Укажи количество больше нуля и до 1000.');
 if((unit==='pack'||unit==='auto')&&qty%1000)throw new Error('Для штук и упаковок укажи целое количество.');
 return qty;
}
function manualQuote(input:string,unit:Unit):Quote|null{
 const raw=input.trim().replace(',','.');
 if(!raw)return null;
 const priceCents=Math.round(Number(raw)*100);
 if(!/^\d+(?:\.\d{1,2})?$/.test(raw)||priceCents<=0||priceCents>1_000_000)throw new Error('Укажи цену за единицу в BYN, например 3,29.');
 return {source:'manual',basis:unit==='auto'?'pack':unit,priceCents};
}
async function request<T>(path:string,body?:unknown):Promise<T>{
 let lastError:Error|undefined;
 for(let attempt=0;attempt<3;attempt++){
  let response:Response;
  try{response=await fetch(path,body===undefined?{cache:'no-store'}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})}
  catch(error){lastError=error as Error;if(attempt<2){await new Promise(resolve=>setTimeout(resolve,180*(attempt+1)));continue}break}
  const result=await response.json().catch(()=>null);
  if(response.ok&&result)return result as T;
  const error=new Error(result?.error||'Не удалось синхронизировать список.');
  if(attempt<2&&(response.status===429||response.status>=500)){lastError=error;await new Promise(resolve=>setTimeout(resolve,180*(attempt+1)));continue}
  throw error;
 }
 throw lastError||new Error('Нет соединения с сервером.');
}
function emitError(error:unknown,retry?:()=>void){
 const message=(error as Error)?.message||'Не удалось выполнить операцию.';
 notify(message,'error',retry);
}

export default function ShoppingPage({active=true}:{active?:boolean}){
 const [cached]=useState(readCache),[items,setItems]=useState<Item[]>(cached??[]),[hasSnapshot,setHasSnapshot]=useState(cached!==null);
 const [name,setName]=useState('');
 const [status,setStatus]=useState('');
 const [loading,setLoading]=useState(cached===null);
 const [connection,setConnection]=useState<'online'|'offline'>(()=>navigator.onLine?'online':'offline');
 const [saving,setSaving]=useState(false);
 const [editor,setEditor]=useState<Editor|null>(null);
 const [feedback,setFeedback]=useState<Record<string,string>>({});
 const [suggestions,setSuggestions]=useState<Record<string,SearchResult>>({});
 const itemsRef=useRef(items),activeRef=useRef(active),refreshing=useRef<Promise<Item[]>|null>(null),attempted=useRef(new Map<string,number>()),lookingUp=useRef(new Set<string>()),lookupId=useRef(0);
 const readSequence=useRef(0),appliedSequence=useRef(0),lastRead=useRef(0),lastItems=useRef(JSON.stringify(items));
 useEffect(()=>{activeRef.current=active},[active]);
 const load=useCallback(async()=>{
  const sequence=++readSequence.current;
  const result=await request<{items:Item[]}>('/api/shopping');
  if(sequence<appliedSequence.current)return itemsRef.current;
  appliedSequence.current=sequence;lastRead.current=Date.now();
  const signature=JSON.stringify(result.items);
  if(signature!==lastItems.current){lastItems.current=signature;itemsRef.current=result.items;setItems(result.items)}
  try{localStorage.setItem(CACHE_KEY,JSON.stringify({items:itemsRef.current,updatedAt:Date.now()}))}catch{}
  setHasSnapshot(true);setLoading(false);setConnection('online');setStatus('');
  return itemsRef.current;
 },[]);
 const change=useCallback(async(body:Record<string,unknown>)=>{
  const userAction=body.action!=='estimate';
  if(userAction)setSaving(true);
  try{
   await request<{saved:boolean}>('/api/shopping',body);
   const next=applyLocalChange(itemsRef.current,body);
   const sequence=++readSequence.current;appliedSequence.current=sequence;
   if(next!==itemsRef.current){
    itemsRef.current=next;lastItems.current=JSON.stringify(next);setItems(next);setHasSnapshot(true);
    try{localStorage.setItem(CACHE_KEY,JSON.stringify({items:next,updatedAt:Date.now()}))}catch{}
   }
   lastRead.current=Date.now();setConnection('online');
   void load().catch(()=>{lastRead.current=0;setConnection('offline');if(activeRef.current)setStatus('Изменение сохранено. Не удалось обновить список с сервера; локальная копия сохранена.')});
   return next;
  }
  catch(error){setConnection('offline');throw error}
  finally{if(userAction)setSaving(false)}
 },[load]);
 const find=useCallback((query:string,mode='')=>request<SearchResult>('/api/shopping/price?q='+encodeURIComponent(query)+(mode?'&'+mode+'=1':'')),[]);
 const estimate=useCallback(async(item:Item,retry=false,prefetched?:Promise<SearchResult|null>)=>{
  const key=JSON.stringify([item.id,item.name,item.unit,item.autoUnit,item.qty]);
  const last=attempted.current.get(key)||0;
  if(item.quote||item.checked||lookingUp.current.has(key)||(!retry&&Date.now()-last<30_000))return;
  lookingUp.current.add(key);setFeedback(old=>({...old,[item.id]:'Ищу цену…'}));
  async function apply(result:SearchResult,pending:boolean){
   const current=itemsRef.current.find(row=>row.id===item.id);
   if(!current||current.quote||current.checked||current.name!==item.name||current.unit!==item.unit||current.qty!==item.qty||editor?.id===item.id)return true;
   const eligible=result.products.filter(product=>product.eligible!==false);
   const compatible=eligible.find(product=>valueOf(current,product));
   const inferUnit=current.autoUnit===true||(current.legacyDefault===true&&!compatible);
   const offer=inferUnit?eligible.find(product=>product.basis!=='pack'||(current.autoUnit&&current.qty%1000===0)):compatible;
   if(offer){
    await change({action:'estimate',id:current.id,name:current.name,unit:current.unit,inferUnit,quote:offer,checkedAt:offer.checkedAt});
    setSuggestions(old=>{const next={...old};delete next[item.id];return next});
    setFeedback(old=>{const next={...old};delete next[item.id];return next});
    return true;
   }
   if(result.products.some(product=>current.autoUnit||valueOf(current,product))){
    setSuggestions(old=>({...old,[item.id]:{...result,name:current.name}}));
    setFeedback(old=>({...old,[item.id]:'Найдены похожие товары.'}));
   }else if(!pending){
    setFeedback(old=>({...old,[item.id]:result.products.length?'Найденные товары продаются в другой единице.':result.unavailable?'Магазины сейчас не отвечают.':'Точного совпадения в доступных магазинах нет.'}));
   }
   return false;
  }
  try{
   const quick=await(prefetched??find(item.name,'quick').catch(()=>null));
   const quickLive=quick?.products.filter(product=>product.snapshot!==true)||[];
   if(quick&&quickLive.length&&await apply({...quick,products:quickLive},true))return;
   const live=await find(item.name,retry?'fresh':'');
   const fresh=live.products.filter(product=>product.snapshot!==true);
   await apply({...live,products:fresh.length?fresh:live.products},false);
  }catch(error){setFeedback(old=>({...old,[item.id]:(error as Error).message}))}
  finally{
   lookingUp.current.delete(key);attempted.current.set(key,Date.now());
   setFeedback(old=>old[item.id]==='Ищу цену…'?({...old,[item.id]:''}):old);
  }
 },[change,editor?.id,find]);
 const estimateUnpriced=useCallback(async(rows:Item[])=>{
  const candidates=rows.filter(item=>!item.quote&&!item.checked);
  for(let index=0;index<candidates.length;index+=2)await Promise.all(candidates.slice(index,index+2).map(item=>estimate(item)));
 },[estimate]);
 const estimateRef=useRef(estimateUnpriced);
 useEffect(()=>{estimateRef.current=estimateUnpriced},[estimateUnpriced]);
 const refresh=useCallback(()=>{
  if(refreshing.current)return refreshing.current;
  const task=load().then(rows=>{if(activeRef.current)void estimateRef.current(rows);return rows}).finally(()=>{refreshing.current=null});
  refreshing.current=task;return task;
 },[load]);
 useEffect(()=>{
  const run=()=>{if(activeRef.current&&document.visibilityState==='visible'&&Date.now()-lastRead.current>10000)void refresh().catch(error=>{setLoading(false);setConnection('offline');if(activeRef.current)setStatus((error as Error).message)})};
  run();
  const timer=window.setInterval(run,45_000);
  window.addEventListener('focus',run);window.addEventListener('online',run);document.addEventListener('visibilitychange',run);
  return()=>{window.clearInterval(timer);window.removeEventListener('focus',run);window.removeEventListener('online',run);document.removeEventListener('visibilitychange',run)};
 },[refresh]);
 useEffect(()=>{
  if(!active)return;
  if(Date.now()-lastRead.current>10000)void refresh().catch(error=>{setLoading(false);setConnection('offline');setStatus((error as Error).message)});
  else void estimateRef.current(itemsRef.current);
 },[active,refresh]);
 const totals=useMemo(()=>{
  let all=0,left=0,unpriced=0,leftUnpriced=0,checked=0;
  for(const item of items){const value=valueOf(item,item.quote);all+=value?.cents||0;if(!value)unpriced++;if(item.checked)checked++;else if(!value)leftUnpriced++;else left+=value.cents}
  return {all,left,unpriced,leftUnpriced,checked,remaining:items.length-checked};
 },[items]);
 async function add(event:FormEvent){
  event.preventDefault();if(!name.trim()||saving)return;
  const parsed=parseProductLine(name.trim()),unit=parsed.unit||'auto';
  const id=crypto.randomUUID(),item:{id:string,name:string,unit:Unit,qty:number}={id,name:parsed.name,unit,qty:amount(parsed.value===undefined?'1':String(parsed.value),unit)};
  const quick=find(item.name,'quick').catch(()=>null);
  setStatus('');
  try{
   const rows=await change({action:'add',...item});setName('');
   const saved=rows.find(row=>row.id===id);if(saved)void estimate(saved,false,quick);
  }catch(error){setStatus((error as Error).message);emitError(error,()=>void addFromRetry(item))}
 }
 async function addFromRetry(item:{id:string;name:string;unit:Unit;qty:number}){
  try{const rows=await change({action:'add',...item});setStatus('Позиция добавлена.');const saved=rows.find(row=>row.id===item.id);if(saved)void estimate(saved)}
  catch(error){setStatus((error as Error).message);emitError(error,()=>void addFromRetry(item))}
 }
 async function toggle(item:Item){try{await change({action:'toggle',id:item.id,checked:!item.checked})}catch(error){setStatus((error as Error).message);emitError(error,()=>void toggle(item))}}
 async function remove(item:Item){try{await change({action:'delete',id:item.id});setFeedback(old=>{const next={...old};delete next[item.id];return next});setSuggestions(old=>{const next={...old};delete next[item.id];return next});if(editor?.id===item.id)setEditor(null)}catch(error){setStatus((error as Error).message);emitError(error,()=>void remove(item))}}
 async function clear(){
  if(!items.length||saving||!window.confirm('Удалить все позиции из корзины?'))return;
  const ids=items.map(item=>item.id);
  try{await change({action:'clear',ids});setEditor(null);setStatus('Список очищен.')}
  catch(error){setStatus((error as Error).message);emitError(error,()=>void clear())}
 }
 function openEditor(item:Item,showOptions=false){
  const saved=suggestions[item.id];
  const products=showOptions&&saved?saved.products:[];
  const best=products.find(product=>product.eligible!==false)||null;
  setEditor({id:item.id,name:item.name,amount:decimal(item.qty/1000),unit:item.autoUnit?'auto':item.unit,price:'',quote:best,products,selectedName:best?item.name:undefined,query:best?item.name:undefined,message:'',searching:false});
 }
 async function searchEditor(){
  if(!editor)return;
  const draft=editor,parsed=parseProductLine(draft.name.trim()),query=parsed.name;
  if(!query){setEditor(old=>old?({...old,message:'Укажи название продукта.'}):old);return}
  const token=++lookupId.current;
  setEditor(old=>old?({...old,searching:true,message:'',products:[]}):old);
  try{
   const quick=await find(query,'quick').catch(()=>null);
   if(token!==lookupId.current)return;
   let products=quick?.products||[];
   const live=await find(query,'fresh');
   if(token!==lookupId.current)return;
   const fresh=live.products.filter(product=>product.snapshot!==true);
   if(fresh.length)products=fresh;
   const unit=draft.unit==='auto'?(products[0]?.basis||'auto'):draft.unit;
   setEditor(old=>old?({...old,searching:false,products,quote:products[0]||null,selectedName:products.length?query:undefined,query,unit,message:products.length?'':'Совпадений не найдено.'}):old);
  }catch(error){if(token===lookupId.current)setEditor(old=>old?({...old,searching:false,message:(error as Error).message}):old);emitError(error)}
 }
 function selectOffer(product:Product){
  if(!editor)return;
  setEditor({...editor,quote:product,selectedName:editor.query||parseProductLine(editor.name.trim()).name,unit:editor.unit==='auto'?product.basis:editor.unit,price:''});
 }
 useEffect(()=>{if(editor&&editor.products.length===0&&!editor.searching&&!editor.message)void searchEditor()},[editor?.id]);
 async function saveEditor(event:FormEvent){
  event.preventDefault();if(!editor||saving)return;
  const draft=editor,parsed=parseProductLine(draft.name.trim()),name=parsed.name;
  try{
   if(!name)throw new Error('Укажи название продукта.');
   const offer=(draft.selectedName||draft.name)===name?draft.quote:null;
   const manual=manualQuote(draft.price,draft.unit==='auto'?offer?.basis||'pack':draft.unit);
   const quote=manual||offer;
   const unit=draft.unit==='auto'&&quote?quote.basis:draft.unit;
   const qty=amount(draft.amount,unit);
   if(draft.selectedName===name&&quote===offer&&offer&&!valueOf({unit,qty},offer))throw new Error('Для выбранной цены измени единицу или введи цену вручную.');
   await change({action:'edit',id:draft.id,name,qty,unit,quote,checkedAt:quote?.checkedAt});
   setEditor(null);
   const saved=itemsRef.current.find(row=>row.id===draft.id);
   if(saved&&!saved.quote)void estimate(saved);
  }catch(error){setEditor(old=>old?({...old,message:(error as Error).message}):old);emitError(error)}
 }
 const bestPrice=(item:Item)=>item.quote?offerDescription(item.quote,false):feedback[item.id]||'Цена пока неизвестна';
 return <section id="shopping-app" className="shopping-page">
  <header className="page-heading"><h1>Покупки</h1><span className="muted">{saving?'Сохраняю…':loading?'Обновляю…':connection==='offline'?'Нет связи · только просмотр':'Синхронизировано'}</span></header>
  <div className="shopping-layout">
   <section className="panel shopping-add-panel">
    <form className="shopping-form" onSubmit={add}>
     <label>Что купить?<input name="name" value={name} onChange={event=>setName(event.target.value)} required maxLength={100} autoComplete="off" placeholder="Например, молоко 2пр 1 л"/></label>
     <button type="submit" className="primary" disabled={saving||connection==='offline'||!name.trim()}>Добавить</button>
    </form>
    <p className="shopping-status" role="status">{connection==='offline'?'Нет связи. Список доступен только для просмотра. ':''}{status}</p>
   </section>
   <section className="panel shopping-list">
    <div className="panel-heading"><h2>Список покупок</h2><span className="muted">{items.length?totals.checked+' из '+items.length+' куплено':''}</span></div>
    <div id="shopping-rows">
     {items.map(item=>{
      const value=valueOf(item,item.quote),suggestion=suggestions[item.id],url=item.quote?.url||'';
      const safeUrl=/^https:\/\/(?:edostavka\.by|green-dostavka\.by|sosedi-dostavka\.by)\//.test(url);
      return <article key={item.id} className={'shopping-row'+(item.checked?' is-checked':'')}>
       <div className="shopping-row-main">
        <div className="shopping-item"><strong className="shopping-item-name">{item.displayName||item.name}</strong>{item.quote&&productSpecs(item.quote)&&<div className="shopping-product-specs">{productSpecs(item.quote)}</div>}<div className="muted">{decimal(item.qty/1000)}{item.autoUnit?'':' '+labels[item.unit]}{value?.packs?' · к покупке '+value.packs+' уп.':''}</div></div>
        <div className="shopping-subtotal">{value?money(value.cents):'—'}</div>
        <div className="shopping-row-buttons"><button type="button" className="shopping-check" aria-pressed={item.checked} disabled={saving||connection==='offline'} onClick={()=>void toggle(item)}>{item.checked?'✓ Куплено':'Купил'}</button><button type="button" className="quiet danger" disabled={saving||connection==='offline'} onClick={()=>void remove(item)}>Удалить</button></div>
       </div>
       <div className="shopping-detail">{bestPrice(item)}{safeUrl&&<a className="shopping-source-link" href={url} target="_blank" rel="noopener noreferrer">Открыть товар ↗</a>}{item.quote?.difference&&<div className="shopping-price-note">Близкий вариант: {item.quote.difference}</div>}{item.quote&&!value&&<div className="shopping-price-note">Цена указана за другую единицу.</div>}</div>
       <button type="button" className="quiet shopping-edit-trigger" aria-expanded={editor?.id===item.id} onClick={()=>openEditor(item)}>Редактировать</button>
       {!item.quote&&!item.checked&&feedback[item.id]!=='Ищу цену…'&&<button type="button" className="quiet shopping-edit-trigger" onClick={()=>suggestion?openEditor(item,true):void estimate(item,true)}>{suggestion?'Посмотреть варианты':'Найти цену'}</button>}
       {editor?.id===item.id&&<form className="shopping-edit" onSubmit={saveEditor}>
        <label className="shopping-edit-name">Название<input name="name" value={editor.name} maxLength={100} required onChange={event=>{lookupId.current++;const parsed=parseProductLine(event.target.value,editor.name.match(measuredAmount)?.[0]);setEditor(old=>old?({...old,name:event.target.value,quote:null,products:[],selectedName:undefined,query:undefined,amount:parsed.value!==undefined?decimal(parsed.value):old.amount,unit:parsed.unit||old.unit,searching:false}):old)}}/></label>
        <label>Количество<input name="amount" value={editor.amount} maxLength={9} inputMode="decimal" onChange={event=>setEditor(old=>old?({...old,amount:event.target.value}):old)}/></label>
        <label>Единица<select name="unit" value={editor.unit} onChange={event=>setEditor(old=>old?({...old,unit:event.target.value as Unit,quote:null,products:[],selectedName:undefined,query:undefined}):old)}><option value="auto">Авто</option><option value="pack">шт./уп.</option><option value="kg">кг</option><option value="l">л</option></select></label>
        <label>Цена за единицу, BYN<input name="price" value={editor.price} maxLength={9} inputMode="decimal" placeholder="Вручную" onChange={event=>setEditor(old=>old?({...old,price:event.target.value}):old)}/></label>
        <div className="shopping-edit-catalog"><button type="button" className="quiet" disabled={editor.searching} onClick={()=>void searchEditor()}>{editor.searching?'Ищу…':'Обновить варианты'}</button><p className="shopping-edit-quote">{editor.quote&&editor.selectedName===parseProductLine(editor.name.trim()).name&&!editor.price?offerDescription(editor.quote):''}</p>
         {editor.products.length>0&&<div className="shopping-options"><button type="button" className="shopping-selected-offer" onClick={()=>selectOffer(editor.products[0])}><strong>{conciseOffer(editor.products[0])}</strong><span>{money(editor.products[0].priceCents)+'/'+labels[editor.products[0].basis]}</span></button>{editor.products.length>1&&<details className="shopping-other-options"><summary>Другие варианты ({editor.products.length-1})</summary>{editor.products.slice(1).map((product,index)=><button type="button" className="shopping-option" key={product.source+':'+product.id+':'+index} onClick={()=>selectOffer(product)}><strong>{conciseOffer(product)}</strong><span>{money(product.priceCents)+'/'+labels[product.basis]}</span></button>)}</details>}</div>}
        </div>
        {editor.message&&<p className="shopping-status" role="status">{editor.message}</p>}
        <div className="shopping-edit-buttons"><button type="submit" className="primary" disabled={saving||connection==='offline'}>Сохранить</button><button type="button" className="quiet" onClick={()=>{lookupId.current++;setEditor(null)}}>Отмена</button></div>
       </form>}
      </article>
     })}
    </div>
    {loading&&!items.length&&<p className="hint">Загружаю список…</p>}
    {!loading&&!items.length&&<p className="hint">{hasSnapshot?'Пока пусто. Добавь первый продукт.':'Список пока недоступен. Проверь соединение.'}</p>}
   </section>
   <aside className="shopping-cart" aria-label="Корзина">
    <section className="panel shopping-summary"><h2>Вся корзина</h2><output>{!hasSnapshot?'—':!items.length||items.length>totals.unpriced?money(totals.all):'—'}</output><p className="muted">{totals.unpriced?'Позиций без цены: '+totals.unpriced+' · без доставки':'По позициям с ценой · без доставки'}</p><div className="fact"><span>Осталось купить</span><b>{!hasSnapshot?'—':totals.remaining?(totals.remaining>totals.leftUnpriced?money(totals.left):'—'):'0,00 BYN'}</b></div><p className="hint">Цены из каталогов Минска. Источник и дата указаны у товара.</p></section>
    <button type="button" className="shopping-clear" disabled={!items.length||saving||connection==='offline'} onClick={()=>void clear()}>Очистить корзину</button>
   </aside>
  </div>
 </section>;
}
