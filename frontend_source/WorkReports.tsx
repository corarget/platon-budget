import {useEffect,useState} from 'react';
import {ArrowUpRight} from 'lucide-react';

const labels={morning:'Утренние приоритеты',evening:'Вечерние итоги',weekly:'Итоги недели'} as const;
type Kind=keyof typeof labels;
const compactLabels:Record<Kind,string>={morning:'Утро',evening:'Вечер',weekly:'Неделя'};
type Report={kind:Kind;date:string};
const dateLabel=(date:string)=>date.split('-').reverse().join('.');
function reportQuery(date?:string,kind?:Kind){
 const q=new URLSearchParams();
 if(date)q.set('date',date);
 if(kind)q.set('kind',kind);
 return q.size?'?'+q.toString():'';
}
export default function WorkReports({date}:{date?:string}){
 const [rows,setRows]=useState<Report[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{
  const request=new AbortController();
  setLoading(true);setError(false);setRows([]);
  fetch('/api/work-reports'+reportQuery(date),{cache:'no-store',signal:request.signal})
   .then(async r=>{
     if(!r.ok||r.headers.get('X-Platon-Offline'))throw Error('Report links unavailable');
     const data=await r.json();
     if(!Array.isArray(data.reports))throw Error('Unexpected report index');
     if(!request.signal.aborted)setRows(data.reports.filter((row:Report)=>Object.hasOwn(labels,row.kind)&&/^\d{4}-\d{2}-\d{2}$/.test(row.date)));
   })
   .catch(()=>{if(!request.signal.aborted)setError(true)})
   .finally(()=>{if(!request.signal.aborted)setLoading(false)});
  return()=>request.abort();
 },[date,reload]);
 const title=date?'Отчёты за выбранный день':'Отчёты Playfood';
 return <section className={date?'work-report-inline':'work-report-strip'} aria-label={title} aria-busy={loading}>
  {date?<h3>{title}</h3>:<h2>{title}</h2>}
  {loading?<p className="hint" role="status">Загружаю ссылки…</p>:
   error?<><p className="hint" role="status">Не удалось загрузить ссылки на отчёты.</p><button className="secondary mini" type="button" onClick={()=>setReload(n=>n+1)}>Повторить</button></>:
   rows.length===0?<p className="hint">{date?'За эту дату отчётов пока нет.':'Пока нет сохранённых отчётов.'}</p>:
   <ul className="work-report-list">{rows.map(row=><li key={row.kind}><a
    href={'/api/work-reports/open'+reportQuery(date,row.kind)} target="_blank" rel="noopener noreferrer"
     aria-label={date?undefined:labels[row.kind]+', '+dateLabel(row.date)}
    ><b>{date?labels[row.kind]:compactLabels[row.kind]}</b><span>{date?(row.kind==='weekly'?'Неделя до ':'')+dateLabel(row.date):dateLabel(row.date).slice(0,5)}</span><ArrowUpRight size={14} aria-hidden="true"/></a></li>)}</ul>}
 </section>;
}
