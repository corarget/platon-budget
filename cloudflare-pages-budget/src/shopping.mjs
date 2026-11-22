import { HttpError, json, readJson, readText } from "./http.mjs";
import { brandSearch, chooseOffers, parseProductRequest, productDisplayName, readFat } from "./catalog-match.mjs";
import { cataloguePlan } from "./catalog-ai.mjs";
import { readCatalogueCache, storeCatalogueCache } from "./catalog-cache.mjs";
import { snapshotOffers, snapshotTime } from "./catalog-snapshot.generated.mjs";
import { catalogOrigins, catalogProductUrl, marketCategories, parseGreenSearch, parseMarketCategory, productDetails } from "./market-sources.mjs";
import { minskSnapshot } from "./minsk-snapshot.generated.mjs";

const units = new Set(["pack", "kg", "l"]);
const savedOffers = [...snapshotOffers, ...minskSnapshot];
const offerKey = ({source, id}) => source + ":" + id;
const savedByKey = new Map(savedOffers.map(offer => [offerKey(offer), offer]));
const savedPrices = savedOffers.map(product => ({ ...product, checkedAt:product.checkedAt ?? snapshotTime, snapshot:true }));
function detailsFor(offer) {
  const saved = savedByKey.get(offerKey(offer));
  return {
    ...productDetails(saved?.manufacturer, saved?.brand),
    ...productDetails(offer.manufacturer, offer.brand),
  };
}
const maxItems = 300;
const isItemId = id => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id);
const blank = value => typeof value !== "string" || !value.trim();
const allowedAmount = n => Number.isInteger(n) && n > 0 && n <= 1_000_000;
const noName = new HttpError(400, "Укажи название продукта.");
const priceNumber = value => typeof value === "number" || typeof value === "string" ? Number(String(value).replace(",", ".")) : NaN;

function packSize(name, properties) {
  for (const property of properties ?? []) {
    const name = property.propertyName?.toLowerCase() ?? "";
    const size = /^объ[её]м,\s*(л|мл)$|^(?:вес|масса)(?: нетто)?,\s*(кг|г)$/.exec(name);
    const value = priceNumber(property.propertyValue?.[0]);
    if (size && Number.isFinite(value) && value > 0) {
      return scalePackage(value, size[1] || size[2]);
    }
  }
  const match = /(?:^|,\s*|\s)(\d+(?:[.,]\d+)?)\s*(кг|г|л|мл)\s*$/iu.exec(name);
  return match ? scalePackage(priceNumber(match[1]), match[2].toLowerCase()) : null;
}

function scalePackage(value, unit) {
  return { unit: unit === "л" || unit === "мл" ? "l" : "kg", milli: Math.round(value * (unit === "кг" || unit === "л" ? 1000 : 1)) };
}

export function parseCatalog(html) {
  const script = /<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!script) throw new Error("Search data missing");
  const page = JSON.parse(script[1]).props?.pageProps;
  const products = page?.listing?.products;
  if (!Array.isArray(products)) {
    if (Array.isArray(page?.search?.productIds) && page.search.productIds.length === 0) return [];
    throw new Error("Listing missing");
  }
  return catalogProducts(products);
}

export function catalogProducts(products) {
  const options = [];
  const added = new Set();
  for (const product of products) {
    if (!product || product.isGift || product.restInformation?.isAvailable === false) continue;
    const { productId: id, productName: name, quantityInfo, soldByWeight, price } = product;
    if (!Number.isSafeInteger(id) || id <= 0 || blank(name) || added.has(id)) continue;

    const measure = String(quantityInfo?.measure ?? "").toLowerCase().trim().replace(/\.$/, "");
    const basis = measure === "кг" ? "kg" : measure === "л" ? "l" : measure === "шт" || measure === "уп" ? "pack" : null;
    if (!basis || (soldByWeight && basis === "pack")) continue;
    const priceCents = Math.round((priceNumber(price?.discountedPrice) || priceNumber(price?.basePrice)) * 100);
    if (!allowedAmount(priceCents)) continue;
    const pack = basis === "pack" ? packSize(name, product.previewProperties) : null;
    const measuredPack = pack && allowedAmount(pack.milli) ? pack : null;
    const legal = product.legalInfo;
    options.push({ source: "edostavka", id, label: name.replaceAll("\u00ad", "").slice(0, 250), priceCents, basis, pack: measuredPack, fat: readFat(name, product.previewProperties), url:catalogProductUrl("edostavka", id),
      ...productDetails(legal?.manufacturerName, legal?.trademarkName || legal?.title) });
    added.add(id);
    if (options.length >= 60) break;
  }
  return options;
}

async function fetchCatalog({ source, url, search }, signal) {
  const response = await fetch(url, {
    headers: { Accept: "text/html,application/xhtml+xml" },
    redirect: "manual",
    signal,
  });
  if (!response.ok || !response.headers.get("Content-Type")?.includes("text/html")) {
    await response.body?.cancel();
    throw new Error("Search unavailable");
  }
  const html = await readText(response, 3_500_000);
  const products = source === "edostavka" ? parseCatalog(html)
    : search ? parseGreenSearch(html, search) : parseMarketCategory(source, html);
  const checkedAt = new Date().toISOString();
  return products.map(product => ({ ...product, checkedAt }));
}

function searchTargets(wanted) {
  const target = new URL("/search", catalogOrigins.edostavka);
  target.searchParams.set("query", wanted.term);
  const greenSearch = new URL("/search/", catalogOrigins.green);
  greenSearch.searchParams.set("search", wanted.term);
  let markets = marketCategories(wanted.term);
  if (!markets.length) {
    const match = chooseOffers(wanted, savedOffers, 1).find(product => product.eligible);
    if (match) markets = marketCategories(parseProductRequest(match.label).term);
  }
  return [{ source:"edostavka", url:target }, { source:"green", url:greenSearch, search:wanted.term }, ...markets];
}

function rankedProducts(wanted, candidates, alternate) {
  const seen = new Set();
  const counts = new Map();
  const products = [];
  const exact = chooseOffers(wanted, candidates, candidates.length);
  const fuzzy = chooseOffers(wanted, candidates, candidates.length, true);
  const alternatives = alternate.flatMap(term => chooseOffers({ ...wanted, term }, candidates, candidates.length));
  const suggestion = product => ({
    ...product, eligible: false,
    difference: ["Похожий товар", product.difference].filter(Boolean).join(" · "),
  });
  for (const product of [
    ...exact.filter(item => item.eligible), ...exact.filter(item => !item.eligible),
    ...fuzzy.map(suggestion), ...alternatives.map(suggestion),
  ]) {
    const key = offerKey(product);
    const count = counts.get(product.source) ?? 0;
    if (seen.has(key) || count >= 6) continue;
    seen.add(key);
    counts.set(product.source, count + 1);
    products.push(product);
  }
  return products;
}

export async function searchCatalogs(url, ai, db, ctx) {
  const query = url.searchParams.get("q")?.trim();
  if (blank(query) || query.length > 100) throw noName;
  const wanted = parseProductRequest(query);
  const brand = brandSearch(wanted.term);
  const related = brand && brand.match !== wanted.term ? [brand.match] : [];
  const key = JSON.stringify(wanted);
  const cached = url.searchParams.has("fresh") ? null : await readCatalogueCache(db, key);
  if (cached) return json(cached);
  if (url.searchParams.has("quick")) {
    return json({ products:rankedProducts(wanted, savedPrices, related), query:wanted.term, unavailable:false });
  }

  const live = new Map();
  const fetched = new Set();
  const deadline = AbortSignal.timeout(4000);
  let unavailable = true;

  async function fetchTargets(targets) {
    const pending = [];
    for (const target of targets) {
      if (deadline.aborted || fetched.has(target.url.href)) continue;
      fetched.add(target.url.href);
      pending.push(fetchCatalog(target, deadline).then(products => {
        unavailable = false;
        for (const product of products) {
          const key = offerKey(product);
          if (!live.has(key)) live.set(key, {...product, ...detailsFor(product)});
        }
      }));
    }
    await Promise.allSettled(pending);
  }

  const initial = [
    ...searchTargets(wanted),
    ...(brand && brand.term !== wanted.term ? searchTargets({ ...wanted, term:brand.term }) : []),
  ];
  const primary = fetchTargets(initial);
  let alternate = [];
  if (ai && db && !chooseOffers(wanted, savedPrices, 1)[0]?.eligible) {
    await Promise.race([primary, new Promise(resolve => setTimeout(resolve, 160))]);
    if (!chooseOffers(wanted, [...live.values()], 1)[0]?.eligible) {
      const plan = await cataloguePlan(ai, db, wanted.term);
      alternate = plan.names.filter(term => term !== wanted.term);
      await fetchTargets([
        ...alternate.flatMap(term => searchTargets({...wanted,term})),
        ...marketCategories(plan.category),
      ]);
    }
  }
  await primary;
  const fallback = savedPrices.filter(product => !live.has(offerKey(product)));
  const products = rankedProducts(wanted, [...live.values(), ...fallback], [...alternate,...related]);
  const result = { products, query:wanted.term, unavailable };
  const stored = storeCatalogueCache(db, key, result);
  if (ctx) ctx.waitUntil(stored);
  else await stored;
  return json(result);
}

function quantity(input, allowAutomatic = false) {
  const autoUnit = allowAutomatic && input.unit === "auto";
  const unit = autoUnit ? "pack" : input.unit;
  if (!units.has(unit) || !allowedAmount(input.qty) || (!autoUnit && unit === "pack" && input.qty % 1000)) {
    throw new HttpError(400, "Проверь количество. Для упаковок или штук нужно целое число.");
  }
  return { qty: input.qty, unit, autoUnit };
}

function quote(input, checkedAt) {
  if (input === null) return null;
  if (!input || !allowedAmount(input.priceCents) || !units.has(input.basis)) {
    throw new HttpError(400, "Проверь цену за единицу.");
  }
  if (input.source === "manual") {
    return { source: "manual", priceCents: input.priceCents, basis: input.basis };
  }
  if (!Object.hasOwn(catalogOrigins, input.source) || !Number.isSafeInteger(input.id) || input.id <= 0 || blank(input.label)) {
    throw new HttpError(400, "Выбери товар из каталога.");
  }
  const pack = input.pack?.unit === "kg" || input.pack?.unit === "l" ? {
    unit: input.pack.unit, milli: input.pack.milli,
  } : null;
  const date = typeof checkedAt === "string" && Number.isFinite(Date.parse(checkedAt))
    ? new Date(Math.min(Date.parse(checkedAt), Date.now())).toISOString() : new Date().toISOString();
  const url = catalogProductUrl(input.source, input.id, input.path);
  return {
    source: input.source, id: input.id, label: input.label.trim().slice(0, 250),
    priceCents: input.priceCents, basis: input.basis,
    pack: pack && allowedAmount(pack.milli) ? pack : null, checkedAt: date,
    ...(url ? { url, path: new URL(url).pathname } : {}),
    snapshot: input.snapshot === true,
    difference: typeof input.difference === "string" ? input.difference.slice(0, 125) : "",
    ...detailsFor(input),
  };
}

function storedQuote(value) {
  if (!value) return null;
  const offer = JSON.parse(value);
  return { ...offer, ...detailsFor(offer) };
}

async function ensureTable(db) {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS shopping_list_v1 (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, qty INTEGER NOT NULL,
      unit TEXT NOT NULL, checked INTEGER NOT NULL DEFAULT 0,
      quote TEXT, created TEXT NOT NULL, auto_unit INTEGER
    ) STRICT
  `).run();
  const columns = await db.prepare("PRAGMA table_info(shopping_list_v1)").all();
  if (columns.results.some(column => column.name === "auto_unit")) return;
  try {
    await db.prepare("ALTER TABLE shopping_list_v1 ADD COLUMN auto_unit INTEGER").run();
  } catch (error) {
    if (!String(error.message).includes("duplicate column name: auto_unit")) throw error;
  }
}

export async function handleShopping(request, db) {
  await ensureTable(db);
  if (request.method === "GET") {
    const result = await db.prepare(
      "SELECT id, name, qty, unit, checked, quote, auto_unit FROM shopping_list_v1 ORDER BY created DESC, id",
    ).all();
    return json({ items: result.results.map(({ auto_unit, ...row }) => ({
      ...row,
      displayName: productDisplayName(row.name),
      checked: Boolean(row.checked),
      quote: storedQuote(row.quote),
      autoUnit: auto_unit === 1,
      legacyDefault: auto_unit == null && row.unit === "pack" && row.qty === 1000 && !row.quote,
    })) });
  }
  const input = await readJson(request, 16 * 1024);
  if (input?.action === "clear") {
    const { ids } = input;
    if (!Array.isArray(ids) || ids.length > maxItems || !ids.every(isItemId)) {
      throw new HttpError(400, "Не удалось определить позиции для очистки.");
    }
    await db.prepare("DELETE FROM shopping_list_v1 WHERE id IN (SELECT value FROM json_each(?))")
      .bind(JSON.stringify(ids)).run();
    return json({ saved: true });
  }
  if (!input || typeof input !== "object" || !isItemId(input.id)) {
    throw new HttpError(400, "Запись не найдена.");
  }
  const { id, action, name } = input;
  switch (action) {
    case "add": {
      if (blank(name) || name.trim().length > 100) throw noName;
      const amount = quantity(input, true);
      const result = await db.prepare(`
        INSERT INTO shopping_list_v1 (id, name, qty, unit, created, auto_unit)
        SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM shopping_list_v1) < ?
        ON CONFLICT(id) DO NOTHING
      `).bind(id, name.trim(), amount.qty, amount.unit, new Date().toISOString(), Number(amount.autoUnit), maxItems).run();
      if (result.meta.changes === 0) {
        const found = await db.prepare("SELECT id FROM shopping_list_v1 WHERE id = ?").bind(id).first();
        if (!found) throw new HttpError(409, "В списке уже 300 товаров.");
      }
      break;
    }
    case "edit": {
      if (blank(name) || name.trim().length > 100) throw noName;
      const amount = quantity(input, true);
      const value = quote(input.quote, input.checkedAt);
      if (amount.autoUnit && value) throw new HttpError(400, "Укажи единицу сохранённой цены.");
      await db.prepare("UPDATE shopping_list_v1 SET name = ?, qty = ?, unit = ?, quote = ?, auto_unit = ? WHERE id = ?")
        .bind(name.trim(), amount.qty, amount.unit, value ? JSON.stringify(value) : null, Number(amount.autoUnit), id).run();
      break;
    }
    case "toggle":
      if (typeof input.checked !== "boolean") throw new HttpError(400, "Не удалось отметить покупку.");
      await db.prepare("UPDATE shopping_list_v1 SET checked = ? WHERE id = ?").bind(Number(input.checked), id).run();
      break;
    case "amount": {
      const amount = quantity(input);
      await db.prepare("UPDATE shopping_list_v1 SET qty = ?, unit = ?, auto_unit = 0 WHERE id = ?").bind(amount.qty, amount.unit, id).run();
      break;
    }
    case "estimate": {
      if (blank(name) || !units.has(input.unit) || !Object.hasOwn(catalogOrigins, input.quote?.source)) {
        throw new HttpError(400, "Не удалось сохранить оценку цены.");
      }
      const value = quote(input.quote, input.checkedAt);
      const inferUnit = input.inferUnit === true;
      const unit = inferUnit ? value.basis : input.unit;
      await db.prepare(`
        UPDATE shopping_list_v1 SET quote = ?, unit = ?, auto_unit = 0
        WHERE id = ? AND name = ? AND unit = ? AND quote IS NULL AND checked = 0
          AND (? != 'pack' OR qty % 1000 = 0)
          AND (? = 0 OR auto_unit = 1 OR (auto_unit IS NULL AND unit = 'pack' AND qty = 1000))
      `).bind(JSON.stringify(value), unit, id, name, input.unit, unit, Number(inferUnit)).run();
      break;
    }
    case "price": {
      const value = quote(input.quote, input.checkedAt);
      await db.prepare("UPDATE shopping_list_v1 SET quote = ? WHERE id = ?").bind(value ? JSON.stringify(value) : null, id).run();
      break;
    }
    case "delete":
      await db.prepare("DELETE FROM shopping_list_v1 WHERE id = ?").bind(id).run();
      break;
    default:
      throw new HttpError(400, "Неизвестное действие.");
  }
  return json({ saved: true });
}
