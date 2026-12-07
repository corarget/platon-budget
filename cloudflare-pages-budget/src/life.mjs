import {HttpError,json,readJson} from "./http.mjs";

const MAX_LIFE_BYTES=500_000;
const dateFormat=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Minsk"});
const isObject=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const validDate=value=>{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith("0000"))return false;
 const parsed=new Date(value+"T00:00:00Z");
 return Number.isFinite(parsed.valueOf())&&parsed.toISOString().slice(0,10)===value;
};
const validText=(value,max)=>typeof value==="string"&&value.length<=max;
const addDays=(value,days)=>{const date=new Date(value+"T12:00:00Z");date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10)};

export function emptyLifeState(now=new Date()){
 const date=dateFormat.format(now);
 return {
  schemaVersion:1,
  areas:[
   ["time","Свобода времени",7],["physical","Физическое состояние",8],
   ["psychological","Психологическое состояние",3],["finances","Финансы",3],
   ["career","Карьера",4],["relationships","Отношения",6],
   ["discipline","Дисциплина",4],["satisfaction","Удовлетворённость жизнью",3]
  ].map(([id,name,baseline])=>({id,name,score:null,baseline,baselineDate:"2026-11-29",note:"",updatedAt:null})),
  direction:{antiVision:"",vision:"",identity:"",yearGoal:"",constraints:[]},
  campaign:{
   title:"AI-агент поддержки Playfood",
   outcome:"Рабочая демоверсия: определяет серьёзность обращения, решает — ответить самостоятельно или эскалировать, объясняет своё решение.",
   startDate:date,endDate:addDays(date,30),
   nextStep:"Выбрать один тип обращения для первого сценария",progress:0
  },
  daily:{
   [date]:{
    quests:[
     {id:"main",kind:"main",title:"Выбрать один сценарий для демо агента",done:false},
     {id:"operations",kind:"operations",title:"Закрыть одну давно висящую задачу",done:false},
     {id:"personal",kind:"personal",title:"Выделить 20 минут на личный план",done:false}
    ],
    checkins:{avoidance:"",result:"",waste:""},review:""
   }
  }
 };
}

export function validateLifeState(value){
 if(!isObject(value)||value.schemaVersion!==1||!Array.isArray(value.areas)||!isObject(value.direction)||!isObject(value.campaign)||!isObject(value.daily)){
  return "Некорректная структура личного прогресса";
 }
 const areaIds=new Set();
 if(value.areas.length>30)return "Слишком много сфер жизни";
 for(const area of value.areas){
  if(!isObject(area)||typeof area.id!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(area.id)||areaIds.has(area.id)
   ||!validText(area.name,60)||!area.name.trim()||!(area.score===null||(Number.isInteger(area.score)&&area.score>=0&&area.score<=10))
   ||!Number.isInteger(area.baseline)||area.baseline<0||area.baseline>10||!validDate(area.baselineDate)
   ||!validText(area.note,500)||!(area.updatedAt===null||validDate(area.updatedAt))){
   return "Проверь названия и оценки сфер жизни";
  }
  areaIds.add(area.id);
 }
 const direction=value.direction;
 if(!validText(direction.antiVision,2000)||!validText(direction.vision,2000)||!validText(direction.identity,800)
   ||!validText(direction.yearGoal,1200)||!Array.isArray(direction.constraints)||direction.constraints.length>12
   ||direction.constraints.some(item=>!validText(item,180))){
  return "Проверь видение, цель и личные ограничения";
 }
 const campaign=value.campaign;
 if(!validText(campaign.title,120)||!campaign.title.trim()||!validText(campaign.outcome,1200)
   ||!validDate(campaign.startDate)||!validDate(campaign.endDate)||campaign.startDate>campaign.endDate
   ||!validText(campaign.nextStep,300)||!Number.isInteger(campaign.progress)||campaign.progress<0||campaign.progress>100){
  return "Проверь главную кампанию и её сроки";
 }
 const days=Object.entries(value.daily);
 if(days.length>500)return "Слишком много записей ежедневного прогресса";
 for(const [date,day] of days){
  if(!validDate(date)||!isObject(day)||!Array.isArray(day.quests)||day.quests.length>5||!isObject(day.checkins)){
   return "Проверь ежедневные квесты";
  }
  const ids=new Set();
  for(const quest of day.quests){
   if(!isObject(quest)||typeof quest.id!=="string"||!quest.id||quest.id.length>40||ids.has(quest.id)
     ||!["main","operations","personal","extra"].includes(quest.kind)||!validText(quest.title,180)||typeof quest.done!=="boolean"){
    return "Проверь названия и статусы квестов";
   }
   ids.add(quest.id);
  }
  for(const field of ["avoidance","result","waste"]){
   if(!validText(day.checkins[field]??"",2000))return "Проверь записи ежедневной сверки";
  }
  if(!validText(day.review??"",2000))return "Проверь итог дня";
 }
 return null;
}

async function ensureTable(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS life_state ("+
  "id INTEGER PRIMARY KEY CHECK (id = 1),"+
  "revision INTEGER NOT NULL,"+
  "data TEXT NOT NULL CHECK (json_valid(data))"+
 " ) STRICT").run();
}

export async function handleLife(request,db){
 await ensureTable(db);
 if(request.method==="GET"){
  const current=await db.prepare("SELECT revision, data FROM life_state WHERE id = 1").first();
  return current?json({revision:current.revision,data:JSON.parse(current.data)}):json({revision:0,data:emptyLifeState()});
 }
 if(request.method!=="POST")return json({error:"Метод не поддерживается."},405,{Allow:"GET, POST"});
 const update=await readJson(request,MAX_LIFE_BYTES);
 if(!isObject(update)||!Number.isSafeInteger(update.revision)||update.revision<0)return json({error:"Некорректная ревизия личного прогресса."},400);
 const error=validateLifeState(update.data);
 if(error)throw new HttpError(400,error);
 const payload=JSON.stringify(update.data);
 if(new TextEncoder().encode(payload).byteLength>MAX_LIFE_BYTES)throw new HttpError(413,"Слишком большой объём личных данных.");
 const result=await db.prepare("INSERT INTO life_state (id, revision, data) VALUES (1, 1, ?) "+
  "ON CONFLICT(id) DO UPDATE SET revision = life_state.revision + 1, data = excluded.data "+
  "WHERE life_state.revision = ?").bind(payload,update.revision).run();
 if(result.meta.changes!==1)throw new HttpError(409,"Личный прогресс изменён на другом устройстве. Загрузи актуальные данные перед сохранением.");
 return json({revision:update.revision+1});
}
