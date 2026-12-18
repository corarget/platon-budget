import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=f=>readFileSync(new URL('./app/'+f,import.meta.url),'utf8')
const edit=(s,a,b)=>{if(s.split(a).length!==2)throw Error('Missing or duplicated: '+a);return s.replace(a,()=>b)}
let html=edit(read('index.html'),'Пульт · Тест','Platon Budget')
html=edit(html,'Тестовая сессия на 7 дней · Данные не отправляются в Google Sheets','<a class="link" href="/?classic=1">Открыть прежнюю версию</a> · <a class="link" href="/devices">Устройства</a>')
html=edit(html,'<script src="/extras.js" defer></script><script src="/stats.js" defer></script>','')
let extra=edit(read('extras.js'),'const localOnly=true','const localOnly=false')
extra=edit(extra,'Источники дел не подключены к стенду','Не удалось загрузить дела')
extra=edit(extra,"msg('Подключение устройств и смена источника часов на стенде отключены.')","link('/devices','Подключить устройство')+msg('Для смены источника часов откройте прежнюю версию.')+link('/?classic=1','Прежняя версия')")
extra=edit(extra,"if(k==='apple'||k==='reports'&&localOnly){show(k,msg(names[k]+' · сервис отключён на тестовом стенде.'));return}","if(k==='apple'){show(k,link('/?classic=1','Открыть Apple Pay в настройках прежней версии'));return}")
html=edit(html,'</body>',[extra,read('stats.js')].map(js=>'<script>'+js+'</script>').join('')+'</body>')
const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+createHash('sha256').update(m[1].replace(/\r\n?/g,'\n')).digest('base64')+"'")
if(hashes.length!==3)throw Error('script count')
html=edit(html,"script-src 'self' 'unsafe-inline'","script-src "+hashes.join(' '))
const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1]+"; frame-ancestors 'none'; base-uri 'none'; object-src 'none'"
const branch='if(!s&&["/","/index","/index.html"].includes(o)&&a.searchParams.get("classic")!=="1")return new Response(r.method==="HEAD"?null:'+JSON.stringify(html)+',{headers:'+JSON.stringify({'Content-Type':'text/html;charset=UTF-8','Content-Security-Policy':csp,'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'})+'});'
writeFileSync(process.argv[2],branch)
writeFileSync(process.argv[3],html)
