export type HourRow={date:string,start:string,end:string,category:string,requestId?:string,minutes?:number,sourceRow?:number,unfinished?:boolean};
export type HourJob={id:string,entry:HourRow,original:HourRow|null,status:'queued'|'sending'|'failed',error?:string,verify?:boolean,operationId?:string,conflict?:boolean};
const key='platon.hourOutbox';
export function restoreJobs():HourJob[]{
 try{const jobs=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(jobs))return [];
 return jobs.filter(j=>j&&typeof j.id==='string'&&j.entry?.requestId===j.id&&typeof j.entry?.start==='string'&&typeof j.entry?.date==='string'&&typeof j.entry?.end==='string'&&typeof j.entry?.category==='string'&&['queued','sending','failed'].includes(j.status)).map(j=>j.status==='sending'?{...j,status:'failed',verify:true,error:'Отправка прервалась. Сохранение не подтверждено; запись сохранена здесь для повтора.'}:j);
 }catch{return []}
}
export function persistJobs(jobs:HourJob[]):boolean{try{localStorage.setItem(key,JSON.stringify(jobs));return true}catch{return false}}
export function hourJobConfirmed(job:HourJob,result:any):boolean{
 if(job.original)return false; // Edit retries require the script's operation receipt.
 const same=(r:HourRow)=>r.date===job.entry.date&&r.start===job.entry.start&&r.end===job.entry.end&&r.category===job.entry.category;
 return Array.isArray(result?.recent)&&Array.isArray(result?.data?.entries)&&result.recent.some((r:HourRow)=>r.requestId===job.id&&same(r))&&result.data.entries.some(same);
}
export function jobPayload(job:HourJob){const {date,start,end,category,requestId}=job.entry;const entry={date,start,end,category,requestId};return job.original?{...entry,action:'edit',operationId:job.operationId,originalDate:job.original.date,originalStart:job.original.start,originalEnd:job.original.end,originalCategory:job.original.category,originalRow:job.original.sourceRow?String(job.original.sourceRow):'',note:''}:{...entry,action:'entry',note:''}}
export async function requestJSON(url:string,init:RequestInit={},timeout=20000):Promise<any>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);
 try{const response=await fetch(url,{...init,signal:controller.signal});const text=await response.text();let result;try{result=JSON.parse(text)}catch{throw Error('Сервер вернул неверный ответ. Сохранение не подтверждено.')}
 if(!response.ok||result.error)throw Object.assign(Error(result.error||'Сервер не подтвердил операцию.'),{status:response.status});return {result,response};
 }catch(e:any){if(controller.signal.aborted)throw Error('Сервер не ответил вовремя. Сохранение не подтверждено; запись оставлена для повтора.');throw e}finally{clearTimeout(timer)}
}
