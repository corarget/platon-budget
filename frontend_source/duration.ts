export function parseDuration(raw:string):number|null{
 const value=raw.trim(),normalized=/^\d{3,4}$/.test(value)?value.slice(0,-2)+':'+value.slice(-2):value,match=/^(\d{1,2})(?::([0-5]\d))?$/.exec(normalized);
 if(!match)return null;
 const minutes=Number(match[1])*60+Number(match[2]||0);
 return minutes>0&&minutes<1440?minutes:null;
}
export function durationEnd(start:string,minutes:number):string{
 const [h,m]=start.split(':').map(Number),end=(h*60+m+minutes)%1440;
 return String(Math.floor(end/60)).padStart(2,'0')+':'+String(end%60).padStart(2,'0');
}
export function elapsedSession(date:string,start:string,now:number):number{
 const began=Date.parse(date+'T'+start+':00+03:00');
 return Number.isFinite(began)?Math.max(0,Math.floor((now-began)/60000)):0;
}
