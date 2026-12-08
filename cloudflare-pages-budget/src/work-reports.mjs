import { json } from "./http.mjs";

// Report bodies and access controls stay entirely in Google Docs.
const docs=Object.freeze({
  morning:"15aveeq9g0cblhjDHlWfBC3DP51N0GMPt2Iv618ImSKo",
  evening:"1YYNDgVAwl2j9e775iBsUetapBDdxFdKcffxPDhpIH4U",
  weekly:"1A8SrciEQ7R5wwAKydBg_cLuEKqRdZME5LHBeAFb93wk",
});
const sql="SELECT report_date, tab_id FROM work_report_tabs WHERE kind = ?";
const tail=" ORDER BY report_date DESC LIMIT 1";
const privateHeaders={"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"};
function isDate(value){
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith("0000"))return false;
  const time=new Date(value+"T00:00:00Z");
  return Number.isFinite(+time)&&time.toISOString().slice(0,10)===value;
}
async function matchReport(db,kind,date){
  const stmt=!date?db.prepare(sql+tail).bind(kind):
    kind==="weekly"?db.prepare(sql+" AND report_date BETWEEN ? AND date(?, '+4 days') AND date(report_date, '-4 days') <= ?"+tail).bind(kind,date,date,date):
    db.prepare(sql+" AND report_date = ?"+tail).bind(kind,date);
  const row=await stmt.first();
  if(!row||!isDate(row.report_date)||!/^t\.[A-Za-z0-9_-]{1,125}$/.test(row.tab_id))return null;
  return {kind,date:row.report_date,tabId:row.tab_id};
}
export async function handleWorkReports(request,db){
  if(request.method!=="GET")return json({error:"Метод не поддерживается."},405,{Allow:"GET",...privateHeaders});
  const url=new URL(request.url),date=url.searchParams.get("date");
  if(date!==null&&!isDate(date))return json({error:"Некорректная дата."},400,privateHeaders);
  if(url.pathname==="/api/work-reports/open"){
    const kind=url.searchParams.get("kind");
    if(!Object.hasOwn(docs,kind))return json({error:"Неизвестный тип отчёта."},400,privateHeaders);
    const row=await matchReport(db,kind,date);
    if(!row)return json({error:"Отчёт ещё не сохранён."},404,privateHeaders);
    const target=new URL("https://docs.google.com/document/d/"+docs[kind]+"/edit");
    target.searchParams.set("tab",row.tabId);
    return new Response(null,{status:303,headers:{...privateHeaders,Location:target.href}});
  }
  const matches=await Promise.all(Object.keys(docs).map(kind=>matchReport(db,kind,date)));
  return json({reports:matches.filter(Boolean).map(({kind,date})=>({kind,date}))},200,privateHeaders);
}
