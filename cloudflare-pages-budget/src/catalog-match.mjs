const keyboardLayout = new Map(Object.entries({
  q:"й",w:"ц",e:"у",r:"к",t:"е",y:"н",u:"г",i:"ш",o:"щ",p:"з","[":"х","]":"ъ",
  a:"ф",s:"ы",d:"в",f:"а",g:"п",h:"р",j:"о",k:"л",l:"д",";":"ж","'":"э",
  z:"я",x:"ч",c:"с",v:"м",b:"и",n:"т",m:"ь",",":"б",".":"ю",
}));
const translitWords = new Map([
  ["moloko","молоко"],["tvorog","творог"],["smetana","сметана"],["yogurt","йогурт"],
  ["banan","банан"],["banany","бананы"],["yabloko","яблоко"],["yabloki","яблоки"],
  ["kartoshka","картофель"],["ogurec","огурец"],["pomidor","помидор"],
  ["safushkin","савушкин"],["savushkin","савушкин"],["savushkin","савушкин"],
  ["kinder","kinder"],["oreo","oreo"],["snickers","snickers"],
]);
function repairInput(value) {
  const text = String(value ?? "").normalize("NFKC").trim().replace(/\\s+/gu, " ");
  return text.split(" ").map(word => {
    const lower = word.toLowerCase();
    if (translitWords.has(lower)) return translitWords.get(lower);
    if (/^[a-z;'",.\[\]]+$/u.test(lower)) {
      const mapped = [...lower].map(char => keyboardLayout.get(char) ?? char).join("");
      if (/^[а-яё]+$/u.test(mapped)) return mapped;
    }
    return word;
  }).join(" ");
}
const normalize = value => value.normalize("NFKC").toLowerCase().replaceAll("ё","е").replaceAll("\u00ad","");
const fatPattern = /(?<![\p{L}\d.,])(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:%|проц(?:ента?|ентов)?\.?|пр\.?)(?!\p{L})/iu;
const sizePattern = /(?<![\p{L}\d.,])(\d+(?:[.,]\d{1,3})?)\s*(мл|л(?:итр(?:а|ов)?)?|кг|г(?:рамм(?:а|ов)?)?)(?!\p{L})/iu;
const bareLiter = /(?<![\p{L}\d])литр(?!\p{L})/iu;
const number = text => Number(text?.replace(",","."));
const aliases = new Map([
  ["молок","молоко"],["молочка","молоко"],["тварог","творог"],["яблоки","яблоко"],["бананы","банан"],
  ["картошка","картофель"],["овсянка","овсяные хлопья"],["гречка","гречневая крупа"],["манка","манная крупа"],
  ["яйцо","яйца"],["курогрудь","куриное филе"],["печеньки","печенье"],["шампики","шампиньоны"],
  ["синенькие","баклажаны"],
]);
const staple = /^(?:банан|яблок|молок|творог|картофел|яйц|огурц|томат|морков|сметан|масло|рис|макарон)$/u;
const specialtyMilk = /(?:безлактозн|обогащенн|протеинов|вкусом)/u;
const milkTypes = /(?:сгущ|растительн|кокос|овся|миндал|фундуч|фундук|соев|гречнев|рисов|птичь|сухое|молочный напиток)/u;

function brandSpelling(name) {
  return name
    .replace(/^\s*(?:бу[эе]но|bueno)(?![\p{L}\d])/iu,"Kinder Bueno")
    .replace(/^\s*(?:пинг(?:в?и|уй)|pingui)(?![\p{L}\d])/iu,"Kinder Pingui")
    .replace(/(?<![\p{L}\d])(?:киндер|kinder)(?![\p{L}\d])/giu,"Kinder")
    .replace(/Kinder[\s-]+(?:(?:чоко|шоко|choco)[\s-]+)?(?:фр[еэ]ш|фл[еэ]ш|fresh)(?![\p{L}\d])/giu,"Kinder Choco Fresh")
    .replace(/Kinder[\s-]+(?:бу[эе]но|bueno)(?![\p{L}\d])/giu,"Kinder Bueno")
    .replace(/Kinder[\s-]+(?:пинг(?:в?и|вин|уй)|pingui)(?![\p{L}\d])/giu,"Kinder Pingui")
    .replace(/Kinder[\s-]+(?:молочный[\s-]+ломтик|milk[\s-]+slice)(?![\p{L}\d])/giu,"Kinder Молочный ломтик")
    .replace(/Kinder[\s-]+(?:кантри|country)(?![\p{L}\d])/giu,"Kinder Country")
    .replace(/Kinder[\s-]+(?:джой|joy)(?![\p{L}\d])/giu,"Kinder Joy")
    .replace(/Kinder[\s-]+(?:[сc]юрприз|surprise)(?![\p{L}\d])/giu,"Kinder Сюрприз")
    .replace(/(?<![\p{L}\d])(?:фл[еэ]ш|flash)(?![\p{L}\d])/giu,"Flash")
    .replace(/Flash[\s-]+(?:ап|up)(?![\p{L}\d])/giu,"Flash Up")
    .replace(/(?<![\p{L}\d])(?:мег(?:а)?[\s-]*чипс(?:ы)?|mega[\s-]*chips)(?![\p{L}\d])/giu,"Mega Chips")
    .replace(/(?<![\p{L}\d])(?:сникерс|snickers)(?![\p{L}\d])/giu,"Snickers")
    .replace(/(?<![\p{L}\d])(?:нутелла|nutella)(?![\p{L}\d])/giu,"Nutella")
    .replace(/(?<![\p{L}\d])(?:орео|oreo)(?![\p{L}\d])/giu,"Oreo")
    .replace(/(?<![\p{L}\d])(?:теос|teos)(?![\p{L}\d])/giu,"Teos")
    .replace(/(?<![\p{L}\d])савушкин(?![\p{L}\d])/giu,"Савушкин");
}

export function productDisplayName(raw) {
  let name = brandSpelling(raw.trim().replace(/\s+/g," "));
  name = name.replace(/^Flash(?:\s+Up(?:\s+Energy)?)?\s+(?:ягодн(?:ый\s+микс|ый|ые(?:\s+ягоды)?)|berry(?:\s+mix)?|ягоды)(?!\p{L})/iu,
    "Flash Up Energy, Ягодный микс");
  name = name.replace(/^(?:греч(?:еский)?\.?[\s-]+йогурт|йогурт[\s-]+греч(?:еский)?\.?)(?!\p{L})/iu,"Греческий йогурт");
  name = name.replace(/^\p{L}+/u, word => {
    const key = normalize(word);
    return ["яблоки","бананы","яйцо"].includes(key) ? word : aliases.get(key) ?? word;
  });
  const liter = !sizePattern.test(name) && bareLiter.test(name);
  if (liter) name = name.replace(bareLiter," ").trim().replace(/[\s,]+$/u,"") + ", 1 л";
  name = name.replace(fatPattern, (_, digits) => digits.replace(".",",") + "%").replace(/\s+/g," ");
  return name.replace(/^\p{L}/u, letter => letter.toUpperCase());
}

function parts(value) {
  const text=normalize(value);
  return text.match(/[\p{L}\d]+/gu) ?? [];
}
function baseWord(word) {
  if (/^помидор/u.test(word)) return "томат";
  if (/^огур(?:ец|ц)/u.test(word)) return "огурц";
  const family = /^(?:творог|молок|яблок|банан|яйц|йогурт|томат|баклажан|шампиньон|сгущенк|ягод)/u.exec(word);
  if (family) return family[0];
  if (/^(?:курин|цыплен|бройлер)/u.test(word)) return "курица";
  if (word.length >= 6) return word.replace(/(?:ые|ие|ая|яя|ый|ий|ое|ее|ого|ему|ой|ей|ом|ым|им|ых|их|ую|юю|ами|ях|ка|ки)$/u,"");
  return word;
}

const cyrillicToLatin = {
  а:"a", б:"b", в:"v", г:"g", д:"d", е:"e", ж:"zh", з:"z", и:"i", й:"y",
  к:"k", л:"l", м:"m", н:"n", о:"o", п:"p", р:"r", с:"s", т:"t", у:"u",
  ф:"f", х:"kh", ц:"ts", ч:"ch", ш:"sh", щ:"shch", ъ:"", ы:"y", ь:"", э:"e", ю:"yu", я:"ya",
};
const latinSpelling = word => word.replace(/[а-я]/gu, letter => cyrillicToLatin[letter]);

function singleTypo(a, b) {
  if (Math.min(a.length,b.length) < 4 || Math.max(a.length,b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return singleTypo(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

function sameProductWord(query, candidate, fuzzy = false) {
  if (query === candidate) return true;
  if (query.length < 3) return false;
  if (baseWord(query) === baseWord(candidate)) return true;
  const crossScript = /^[a-z]+$/u.test(query) && /^[а-я]+$/u.test(candidate)
    || /^[а-я]+$/u.test(query) && /^[a-z]+$/u.test(candidate);
  if (crossScript && latinSpelling(query) === latinSpelling(candidate)) return true;
  if (!fuzzy || !/^\p{L}+$/u.test(query) || !/^\p{L}+$/u.test(candidate)) return false;
  return crossScript ? singleTypo(latinSpelling(query), latinSpelling(candidate))
    : singleTypo(query, candidate);
}

export function readFat(label, props=[]) {
  const fromProperty = props.find(property=>/жирност/i.test(property.propertyName ?? ""))?.propertyValue?.[0];
  const propertyValue = fromProperty == null ? NaN : number(String(fromProperty));
  const value = Number.isFinite(propertyValue) ? propertyValue : number(normalize(label).match(fatPattern)?.[1]);
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
}
export function parseProductRequest(raw) {
  const clean=normalize(brandSpelling(repairInput(raw))).trim();
  const fat=clean.match(fatPattern);
  const size=clean.match(sizePattern);
  const liter=!size && bareLiter.test(clean);
  let pack = liter ? {unit:"l",milli:1000} : null;
  if (size) {
    const unit=size[2];
    pack={unit:unit.startsWith("л")||unit==="мл"?"l":"kg",milli:Math.round(number(size[1])*(unit.startsWith("л")||unit==="кг"?1000:1))};
  }
  let tokens=parts(clean.replace(fatPattern," ").replace(sizePattern," ").replace(bareLiter," ")
    .replace(/\b(?:berry\s+mix|berry|berries)\b/u,"ягодный"));
  if (tokens.join(" ").includes("mega chips")) tokens=tokens.filter(word=>word!=="чипсы");
  const yogurt=tokens.some(word=>baseWord(word)==="йогурт");
  const words=tokens.map(word=>yogurt&&word==="греч"?"греческий":aliases.get(word)??word).join(" ");
  return {term:words||clean,fat:fat?number(fat[1]):null,pack};
}

export function brandSearch(term) {
  if (/\bmega chips\b/u.test(term)) return { term:"мегачипсы", match:"mega chips" };
  if (/\bflash\b/u.test(term)) return { term:"flash", match:"flash" };
  return null;
}

export function chooseOffers(request, products, limit=12, fuzzy=false) {
  const tokens = parts(request.term);
  const search = normalize(request.term);
  const specificMilk = milkTypes.test(search);
  const primary = baseWord(tokens[0] ?? "");
  const matches=[];
  for (const [index,product] of products.entries()) {
    const name=normalize(brandSpelling(product.label)).replace(/\b(?:berry\s+mix|berry|berries)\b/u,"ягодный");
    const words=parts(name);
    if (tokens[0]==="молоко" && !specificMilk && milkTypes.test(name)) continue;
    if (staple.test(primary) && (tokens.length === 1 || primary === "молок" || primary === "творог")
      && !sameProductWord(tokens[0], words[0] ?? "", fuzzy)) continue;
    const searchable = product.brand ? [...words,...parts(product.brand)] : words;
    if (!tokens.every(token=>searchable.some(word=>sameProductWord(token,word,fuzzy)))) continue;
    const differences=[];
    let eligible=true;
    let penalty=primary === "молок" && !specialtyMilk.test(search) && specialtyMilk.test(name) ? 4 : 0;
    if (fuzzy) penalty+=tokens.filter(token=>!searchable.some(word=>sameProductWord(token,word))).length*7;
    if (request.fat!==null && product.fat!==request.fat) {
      if (product.fat==null) {eligible=false;penalty+=80;differences.push("жирность не указана");}
      else {
        const distance=Math.abs(product.fat-request.fat);
        eligible &&= distance<=1;
        penalty+=10+distance*9;
        differences.push(String(product.fat).replace(".",",")+"% вместо "+String(request.fat).replace(".",",")+"%");
      }
    }
    if (request.pack && product.basis==="pack") {
      if (product.pack?.unit!==request.pack.unit) {
        eligible=false;penalty+=80;differences.push("объём или вес упаковки не указан");
      } else if (product.pack.milli!==request.pack.milli) {
        const distance=Math.abs(product.pack.milli-request.pack.milli)/request.pack.milli;
        eligible &&=distance<=0.2;
        penalty+=15+distance*30;
        const size=pack=>String(pack.milli/1000).replace(".",",")+" "+(pack.unit==="l"?"л":"кг");
        differences.push(size(product.pack)+" вместо "+size(request.pack));
      }
    }
    matches.push({product:{...product,eligible,difference:differences.join(", ")},rank:penalty+index/1000});
  }
  return matches.sort((a,b)=>
    Number(b.product.eligible)-Number(a.product.eligible)
    || Number(Boolean(a.product.snapshot))-Number(Boolean(b.product.snapshot))
    || a.rank-b.rank
  ).slice(0,limit).map(match=>match.product);
}
