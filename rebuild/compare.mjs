// Build a standalone comparison file outside Git. No service endpoints or cookies.
import { readFileSync, writeFileSync } from 'node:fs';
import {resolve} from 'node:path';
const variants = [['diary','Дневник'],['console','Пульт'],['rhythm','Ритм']];
if (!process.argv[2]) throw Error('Specify an output HTML path');
const sources = variants.map(([key])=>readFileSync(new URL('./concepts/'+key+'.html',import.meta.url),'utf8'));
const html = `<!doctype html>
<html lang="ru"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; frame-src about: 'self' data:; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; connect-src 'none'; form-action 'none'">
<title>Platon Budget · Выбор концепции</title>
<style>
*{box-sizing:border-box}body{margin:0;display:grid;grid-template-rows:auto minmax(0,1fr);height:100vh;height:100dvh;background:#dedfdf;color:#eff0ef;font:14px 'Segoe UI',system-ui,sans-serif}
header,nav,aside{display:flex;align-items:center;gap:4px}header{justify-content:space-between;gap:8px;padding:6px 16px;background:#1a1b1c;box-shadow:0 1px 0 #ffffff26;z-index:2}
b{font-size:13px;font-weight:500;letter-spacing:.01em;color:#d4d7da}button{border:none;background:none;cursor:pointer;border-radius:6px;font:inherit;color:#c5c6c8;min-height:36px;padding:0 14px;font-weight:500}button:hover{background:#333537;color:#fafafa}button[aria-pressed=true]{color:#191b1e;background:#eee}button:focus-visible{outline:2px solid #feaf55}aside button{display:grid;place-items:center;padding:0 10px}svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}main{overflow:hidden;position:relative}iframe{position:absolute;inset:0;border:0;height:100%;width:100%;margin:auto;background:#edece9}
main.phone iframe{width:min(390px,100%);height:min(844px,100%);box-shadow:0 10px 40px #10121721}
@media(max-width:720px){header{padding:4px 8px;gap:0}b,#phone{display:none}button{padding:0 10px;font-size:13px;min-height:40px}nav{gap:2px}aside button{padding:0 8px}}
@media(max-width:360px){button{padding:0 7px}}
</style></head>
<body><header><b>Тестовые данные</b><nav aria-label="Концепция">${variants.map(([,v],i)=>'<button data-idx="'+i+'">'+v+'</button>').join('')}</nav>
<aside><button id="phone" aria-pressed="false" title="Ширина телефона" aria-label="Ширина телефона"><svg viewBox="0 0 24 24"><rect x="5.5" y="2" width="13" height="20" rx="3"/><path d="M11 19h2"/></svg></button>
<button id="reset" title="Сбросить тестовые записи этой концепции" aria-label="Сбросить тестовые записи этой концепции"><svg viewBox="0 0 24 24"><path d="M3 11a9 9 0 1 1 2.4 7M3 4v7h7"/></svg></button></aside></header>
<main></main><script>
const sources=${JSON.stringify(sources).replaceAll('<','\\u003c')};
const host=document.querySelector('main'), buttons=[...document.querySelectorAll('nav button')],frames=[];
let active=0;
function select(i){
 active=i;
 if(!frames[i]){
  let f=document.createElement('iframe');
  f.setAttribute('sandbox','allow-scripts allow-modals allow-forms allow-downloads');
  f.title=buttons[i].textContent+' · Тестовые данные';
  f.srcdoc=sources[i];frames[i]=f;host.append(f);
 }
 frames.forEach((f,j)=>f.hidden=i!==j);
 buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
}
buttons.forEach((b,i)=>b.onclick=()=>select(i));
document.querySelector('#phone').onclick=e=>e.currentTarget.setAttribute('aria-pressed',host.classList.toggle('phone'));
document.querySelector('#reset').onclick=()=>{frames[active].remove();delete frames[active];select(active)};
select(0);
</script></body></html>`;
writeFileSync(resolve(process.argv[2]),html,{flag:'wx'});
