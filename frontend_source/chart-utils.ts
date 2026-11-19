export function categoryColor(name:string):string{
 const key=name.trim().toLowerCase();
 const palette=['#f5a9cb','#c69cdb','#d8b7e7','#f3c3bd','#b59ad3','#d992ba','#d3acbd','#f0d3e5','#e6a2a3','#bda4dd','#cdabc8','#dbbdcf'];
 const known:Record<string,number>={'notion and docs':0,'customer support':1,'billing & invoicing':2,'knowledge database':3,'communication':4,'education':5,'o//order fee calculation':6,"andrei's tasks":7,'продукты':0,'гулянки':1,'вб':2,'под':4,'транспорт':5,'кафе':3,'развлечения':6,'другое':7,'жильё':8,'здоровье':9,'одежда':10,'телефон':3,'сигареты':5,'таблетки':6,'проездной':7,'жижа':8,'испары':9,'зал':10};
 if(known[key]!==undefined)return palette[known[key]];
 let hash=2166136261;for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619);
 return palette[(hash>>>0)%palette.length];
}
export function taskTypes(data?:{allowedTypes?:string[],months:{categories:{name:string}[]}[]} | null):string[]{
 return [...new Set([...(data?.allowedTypes||[]),...(data?.months||[]).flatMap(m=>m.categories.map(c=>c.name))].map(s=>s.trim()).filter(s=>s&&s!=='Без типа'))];
}

export function rankTaskTypes(types:string[],entries:{category:string}[],months:{categories:{name:string,minutes:number}[]}[]):string[]{
 const scores=new Map<string,number>();
 if(entries.length)for(const row of entries)scores.set(row.category,(scores.get(row.category)||0)+1);
 else for(const month of months)for(const c of month.categories)scores.set(c.name,(scores.get(c.name)||0)+c.minutes);
 return [...types].sort((a,b)=>(scores.get(b)||0)-(scores.get(a)||0)||a.localeCompare(b));
}
