import { HttpError, json, readJson } from "./http.mjs";

const encoder = new TextEncoder();
const encode = bytes => btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
const digest = async token => encode(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(token))));
const now = () => new Date().toISOString();

async function ensureTable(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS share_access_v1(
    id INTEGER PRIMARY KEY CHECK(id=1),
    token_hash TEXT,
    token_cipher TEXT,
    generation INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
    updated_at TEXT NOT NULL
  ) STRICT`).run();
  await db.prepare("INSERT OR IGNORE INTO share_access_v1(id,generation,active,updated_at) VALUES(1,0,0,?)").bind(now()).run();
}

async function encryptionKey(secret) {
  const material = await crypto.subtle.digest("SHA-256", encoder.encode("platon:share-link:" + secret));
  return crypto.subtle.importKey("raw", material, "AES-GCM", false, ["encrypt","decrypt"]);
}
async function seal(value,secret) {
  const iv=crypto.getRandomValues(new Uint8Array(12)), key=await encryptionKey(secret);
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,encoder.encode(value)));
  return btoa(String.fromCharCode(...iv,...cipher));
}
async function unseal(value,secret) {
  const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0)),key=await encryptionKey(secret);
  const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes.slice(0,12)},key,bytes.slice(12));
  return new TextDecoder().decode(plain);
}

export async function redeemShareLink(db,token) {
  if(!db)return null;
  try {
    await ensureTable(db);
    const row=await db.prepare("SELECT generation FROM share_access_v1 WHERE id=1 AND active=1 AND token_hash=?").bind(await digest(token)).first();
    return row?.generation ?? null;
  } catch(error) {
    if(String(error?.message).includes("no such table"))return null;
    throw new HttpError(503,"Не удалось проверить ссылку доступа.");
  }
}

export async function shareLinkActive(db) {
  await ensureTable(db);
  const row=await db.prepare("SELECT active FROM share_access_v1 WHERE id=1").first();
  return Boolean(row?.active);
}

export async function handleShareLink(request,db,secret) {
  await ensureTable(db);
  if(request.method==="GET") {
    const row=await db.prepare("SELECT active,token_cipher FROM share_access_v1 WHERE id=1").first();
    const url=row?.active&&row.token_cipher
      ? new URL("/connect#"+await unseal(row.token_cipher,secret),request.url).toString()
      : null;
    return json({active:Boolean(row?.active),url});
  }
  if(request.method!=="POST")return json({error:"Метод не поддерживается."},405,{Allow:"GET, POST"});
  const body=await readJson(request,128);
  if(body?.action==="create") {
    const token=encode(crypto.getRandomValues(new Uint8Array(32)));
    const tokenHash=await digest(token),tokenCipher=await seal(token,secret);
    const result=await db.prepare(`UPDATE share_access_v1
      SET token_hash=?,token_cipher=?,generation=generation+1,active=1,updated_at=? WHERE id=1
      RETURNING generation`).bind(tokenHash,tokenCipher,now()).first();
    if(!result)throw new HttpError(503,"Не удалось создать ссылку доступа.");
    return json({active:true,url:new URL("/connect#"+token,request.url).toString(),generation:result.generation});
  }
  if(body?.action==="revoke") {
    await db.prepare("UPDATE share_access_v1 SET token_hash=NULL,token_cipher=NULL,generation=generation+1,active=0,updated_at=? WHERE id=1").bind(now()).run();
    return json({active:false,url:null});
  }
  throw new HttpError(400,"Неизвестное действие.");
}
