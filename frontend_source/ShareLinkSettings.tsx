import {useEffect,useState} from 'react';
import {Copy,Link2,RefreshCw,ShieldCheck,Unlink} from 'lucide-react';

type State={loading:boolean;active:boolean;managed:boolean;url:string;busy:boolean;message:string};
export default function ShareLinkSettings(){
 const [state,setState]=useState<State>({loading:true,active:false,managed:true,url:'',busy:false,message:''});
 async function refresh(){
  setState(s=>({...s,loading:true,message:''}));
  try{
   const response=await fetch('/api/share-link',{cache:'no-store'});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Не удалось проверить ссылку.');
   setState(s=>({...s,loading:false,active:Boolean(result.active),managed:result.managed!==false,url:result.url||'',message:''}));
  }catch(error){setState(s=>({...s,loading:false,message:(error as Error).message}));}
 }
 useEffect(()=>{void refresh()},[]);
 async function action(action:'create'|'revoke'){
  setState(s=>({...s,busy:true,message:''}));
  try{
   const response=await fetch('/api/share-link',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});
   const result=await response.json();
   if(!response.ok)throw new Error(result.error||'Не удалось изменить доступ.');
   setState(s=>({...s,busy:false,active:Boolean(result.active),url:result.url||'',message:action==='create'?'Постоянная ссылка готова.':'Ссылка отозвана. Все подключённые по ней устройства отключены.'}));
  }catch(error){setState(s=>({...s,busy:false,message:(error as Error).message}));}
 }
 async function copy(){
  try{await navigator.clipboard.writeText(state.url);setState(s=>({...s,message:'Ссылка скопирована.'}));}
  catch{setState(s=>({...s,message:'Не удалось скопировать. Выдели ссылку и скопируй вручную.'}));}
 }
 return <section className="share-link-settings" aria-labelledby="share-link-title">
  <div className="share-link-heading"><span className="share-link-icon"><Link2 size={18}/></span><div><h3 id="share-link-title">Постоянная ссылка доступа</h3><p>Полный доступ к деньгам, часам, данным и настройкам.</p></div></div>
  <div className="share-link-status" role="status">{state.loading?'Проверяю доступ…':state.active?<><ShieldCheck size={16}/> Ссылка активна без срока действия</>:'Постоянная ссылка ещё не создана'}</div>
  {!state.managed?<p className="share-link-warning">У тебя полный доступ к данным. Управлять общей ссылкой может только владелец.</p>:<>
  {state.url&&<div className="share-link-field"><input aria-label="Постоянная ссылка доступа" readOnly value={state.url}/><button type="button" className="secondary" onClick={copy} disabled={state.busy}><Copy size={15}/>Копировать</button></div>}
  <div className="share-link-actions">
   {!state.active?<button type="button" className="secondary" onClick={()=>action('create')} disabled={state.loading||state.busy}><Link2 size={16}/>Создать постоянную ссылку</button>:<><button type="button" className="secondary" onClick={()=>action('create')} disabled={state.loading||state.busy}><RefreshCw size={16}/>Обновить ссылку</button><button type="button" className="quiet" onClick={()=>{if(confirm('Отозвать ссылку? Все устройства, подключённые через неё, потеряют доступ.'))void action('revoke')}} disabled={state.loading||state.busy}><Unlink size={16}/>Отозвать доступ</button></>}
  </div>
  <p className="share-link-warning">Любой, у кого есть эта ссылка, сможет просматривать и изменять все данные. Не публикуй её открыто. При отзыве ссылка перестанет работать, а все активные сеансы по ней будут отключены.</p>
  </>}
  {state.message&&<p className="hint" role="status">{state.message}</p>}
 </section>;
}
