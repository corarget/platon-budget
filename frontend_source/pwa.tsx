import {useEffect,useState} from 'react';
import {Download,Smartphone,Check} from 'lucide-react';
let installEvent:any=null;
export function registerApp(){
 window.addEventListener('beforeinstallprompt',(e:any)=>{e.preventDefault();installEvent=e;window.dispatchEvent(new Event('platon:installable'))});
 if('serviceWorker' in navigator&&window.isSecureContext) {
  const worker = new URL('/sw.js', window.location.origin);
  const client = new URL(import.meta.url).pathname;
  if (client.includes('/assets/')) worker.searchParams.set('client', client.split('/').pop()!);
  window.addEventListener('load', () => navigator.serviceWorker.register(worker, {updateViaCache:'none'}).catch(()=>{}));
 }
}
export function InstallCard(){const [available,setAvailable]=useState(!!installEvent),[installed,setInstalled]=useState(window.matchMedia('(display-mode: standalone)').matches);useEffect(()=>{const ready=()=>setAvailable(true),done=()=>{setInstalled(true);installEvent=null};window.addEventListener('platon:installable',ready);window.addEventListener('appinstalled',done);return()=>{window.removeEventListener('platon:installable',ready);window.removeEventListener('appinstalled',done)}},[]);return <section className="card install-card"><div className="section-title"><h2><Smartphone size={18}/>На главный экран</h2>{installed&&<Check size={18}/>}</div><p className="muted text-note">{installed?'Сайт уже открыт как приложение.':'Открывай бюджет и часы своей иконкой, без поиска вкладки в браузере.'}</p>{!installed&&available?<button className="cta" onClick={async()=>{await installEvent?.prompt();const r=await installEvent?.userChoice;if(r?.outcome==='accepted')setAvailable(false)}}><Download size={17}/>Установить приложение</button>:!installed?<p className="install-instructions">{!window.isSecureContext?'Для установки приложения включи HTTPS (SSL) в панели Somee и открой сайт по https://. Пока можно создать обычный ярлык через меню браузера.':/iPad|iPhone|iPod/.test(navigator.userAgent)?'Safari → Поделиться → На экран «Домой».':'Меню браузера → Установить приложение или Добавить на главный экран.'}</p>:null}<p className="muted text-note">При потере сети сохраняется черновик. В Google и бюджет запись попадёт только после успешной отправки.</p></section>}
