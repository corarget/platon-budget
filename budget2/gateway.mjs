/**
 * Budget 2 isolated frontend gateway. The existing engine owns authentication,
 * authorization, revisions, prices, all data and mutations. No D1/secret/AI
 * binding is needed here. Never log bodies, URLs, credentials or responses.
 */
const map = {
  "/budget.ashx":["GET","POST"],"/hours.ashx":["GET","POST"],
  "/today-feed.ashx":["GET"],"/today-marks.ashx":["GET","POST"],
  "/life.ashx":["GET","POST"],"/api/shopping":["GET","POST"],
  "/api/shopping/price":["GET"],"/api/appearance":["GET","POST"],
  "/api/apple-pay/settings":["GET","POST"],"/api/devices/pair":["POST"],
  "/api/work-reports":["GET"],"/api/work-reports/open":["GET"],"/connect":["POST"]
};
const privateHeaders={
  "Cache-Control":"private, no-store, max-age=0", "Pragma":"no-cache",
  "Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff",
  "X-Frame-Options":"DENY","Cross-Origin-Resource-Policy":"same-origin",
  "Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  "Vary":"Cookie"
};
const staticHeaders={
  "Content-Security-Policy":"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'",
  "X-Frame-Options":"DENY","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","Cross-Origin-Resource-Policy":"same-origin",
  "Permissions-Policy":"camera=(),geolocation=(),microphone=(self)","X-Robots-Tag":"noindex, nofollow"
};
const result=(status,error)=>Response.json({error},{status,headers:privateHeaders});
const cookieName="__Host-platon";
export async function gateway(req,env){
 const u=new URL(req.url), path=u.pathname, method=req.method;
 if(path==="/healthz" && method==="GET")return Response.json({ok:true,version:"2.0",backendConfigured:!!env.BUDGET_ENGINE},{headers:privateHeaders});
 if(path==="/connect"&&u.search)return result(400,"Код принимается только в теле запроса.");
 const htmlConnect=path==="/connect"&&(method==="GET"||method==="HEAD");
 if(Object.hasOwn(map,path)&&!htmlConnect){
   if(!map[path].includes(method))return result(405,"Метод не поддерживается.");
   const site=req.headers.get("Sec-Fetch-Site"), origin=req.headers.get("Origin");
   if(site==="cross-site"||site==="same-site"||origin&&origin!==u.origin||method==="POST"&&origin!==u.origin)
     return result(403,"Нужен запрос из этого приложения.");
   const queries={"/api/work-reports":["date"],"/api/work-reports/open":["kind","date"],"/api/shopping/price":["q","fresh","quick"],"/hours.ashx":["refresh"]};
   const allowedQuery=queries[path]||[];
   if([...u.searchParams.keys()].some(k=>!allowedQuery.includes(k)||u.searchParams.getAll(k).length!==1))return result(400,"Неизвестный параметр.");
   if(path==="/hours.ashx" && u.search && u.searchParams.get("refresh")!=="1")return result(400,"Некорректный параметр обновления.");
   if(method==="POST"&&req.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase()!=="application/json")return result(415,"Нужен JSON.");
   if(!env.BUDGET_ENGINE?.fetch)return result(503,"Связь с личным бюджетом не настроена.");
   let body = req.body;
   if(method==="POST"&&path==="/hours.ashx"){
     if(Number(req.headers.get("Content-Length"))>10000)return result(413,"Слишком большой запрос.");
     // Backend otherwise treats an unrecognized action and URL as a provider change.
     const reader=req.body?.getReader();let parts=[],total=0;if(!reader)return result(400,"Нет данных часов.");
     for(;;){let x=await reader.read();if(x.done)break;total+=x.value.length;if(total>10000){await reader.cancel();return result(413,"Слишком большой запрос.");}parts.push(x.value);}
     body=await new Blob(parts).text();let v;try{v=JSON.parse(body)}catch{return result(400,"Нужен JSON.");}
     if(!["entry","edit","addType"].includes(v?.action)||v.url!==undefined)return result(403,"Смена подключения производится только в настройках основной версии.");
   }
   const heads=new Headers();
   for(const k of ["Accept","Content-Type","Origin","Sec-Fetch-Site","If-None-Match","X-Request-Id"]){const v=req.headers.get(k);if(v)heads.set(k,v);}
   const raw=(req.headers.get("Cookie")||"").split(";").map(v=>v.trim()).filter(v=>v.startsWith(cookieName+"="));
   if(raw.length===1&&/^__Host-platon=\d{10,12}\.[a-f\d]{64}$/.test(raw[0])) heads.set("Cookie",raw[0]);
   // Preserve the request's actual origin. Never forge a trusted Origin, attach
   // credentials of our own, or make an outbound request to a user-supplied URL.
   let incoming;
   try{incoming=await env.BUDGET_ENGINE.fetch(new Request(u.href,{method,headers:heads,body:method==="POST"?body:undefined,duplex:method==="POST"?"half":undefined,redirect:"manual"}));}
   catch{return result(502,"Движок бюджета недоступен. Запрос не повторялся.");}
   if(incoming.headers.has("X-Platon-Offline"))return result(503,"Данные не подтверждены соединением с сервером.");
   const out=new Headers(privateHeaders);
   if(incoming.status>=300&&incoming.status<400&&incoming.status!==304){
     const loc=incoming.headers.get("Location");let target;try{target=new URL(loc)}catch{}
     if(path!=="/api/work-reports/open"||incoming.status!==303||!target||target.origin!=="https://docs.google.com"||target.username||target.password||!/^\/document\/d\/[A-Za-z0-9_-]+\/edit$/.test(target.pathname)||target.hash||!/^\?tab=t\.[A-Za-z0-9_-]{1,125}$/.test(target.search))return result(502,"Некорректный адрес отчёта.");
     out.set("Location",target.href);return new Response(null,{status:303,headers:out});
   }
   if(incoming.status===304){const tag=incoming.headers.get("ETag");if(tag)out.set("ETag",tag);return new Response(null,{status:304,headers:out});}
   if(!/^application\/json(?:;|$)/i.test(incoming.headers.get("Content-Type")||""))return result(502,"Движок вернул неподдерживаемый ответ.");
   out.set("Content-Type","application/json; charset=utf-8");for (const k of ["ETag","Retry-After","Allow"]){const v=incoming.headers.get(k);if(v)out.set(k,v);}
   if(path==="/connect"&&incoming.ok){
      const cookie=incoming.headers.get("Set-Cookie")||"";
      if(!/^__Host-platon=\d{10,12}\.[a-f\d]{64};/i.test(cookie)||!/(?:^|;\s*)Secure(?![\w-])/i.test(cookie)||!/(?:^|;\s*)HttpOnly(?![\w-])/i.test(cookie)||!/;\s*Path=\/(?:;|$)/i.test(cookie)||!/;\s*SameSite=(?:Lax|Strict)(?:;|$)/i.test(cookie)||/;\s*Domain\s*=/i.test(cookie))return result(502,"Не удалось безопасно установить сессию.");
      out.set("Set-Cookie",cookie);
   }
   return new Response(incoming.body,{status:incoming.status,headers:out});
 }
 if(path.startsWith("/api/")||path.endsWith(".ashx")||path.startsWith("/setup/"))return result(404,"Маршрут недоступен.");
 if(method!=="GET"&&method!=="HEAD")return result(405,"Метод не поддерживается.");
 if(!env.ASSETS?.fetch)return result(503,"Интерфейс недоступен.");
 const served=await env.ASSETS.fetch(new Request(htmlConnect?u.origin+"/":u.href,{method}));
 const h=new Headers(served.headers);for(const [k,v] of Object.entries(staticHeaders))h.set(k,v);
 h.set("Cache-Control",/^\/assets\/.+-[a-zA-Z0-9_-]{8,}\.(css|js|woff2|webp)$/.test(path)?"public,max-age=31536000,immutable":"no-cache");
 return new Response(served.body,{status:served.status,headers:h});
}
export default {fetch:gateway};
